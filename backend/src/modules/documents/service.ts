import path from "node:path";
import { pool, withTransaction, type Queryable } from "../../db/pool.js";
import { HttpError, notFound } from "../../lib/errors.js";
import { removeFile, saveFile, storagePath } from "../../lib/storage.js";
import { enqueue, MIME } from "../../ingest/process.js";

const EXT_TO_MIME: Record<string, string> = { ".pdf": MIME.pdf, ".docx": MIME.docx, ".txt": MIME.txt, ".md": MIME.md };

/** Decide the type from the extension AND the file's bytes; never trust the browser's Content-Type. */
export function detectMime(fileName: string, data: Buffer): string {
  const ext = path.extname(fileName).toLowerCase();
  const mime = EXT_TO_MIME[ext];
  if (!mime) throw new HttpError(400, "UNSUPPORTED_TYPE", "Only PDF, DOCX, TXT and MD files are supported");
  if (data.length === 0) throw new HttpError(400, "EMPTY_FILE", "This file is empty");
  const ok =
    mime === MIME.pdf ? data.subarray(0, 5).toString("latin1") === "%PDF-" :
    mime === MIME.docx ? data[0] === 0x50 && data[1] === 0x4b :
    !data.subarray(0, 8192).includes(0);
  if (!ok) throw new HttpError(400, "INVALID_FILE", `This doesn't look like a valid ${ext.slice(1).toUpperCase()} file`);
  return mime;
}

export function cleanName(name: string): string {
  // Multer gives latin1-decoded names; restore UTF-8 and strip path components.
  const utf8 = Buffer.from(name, "latin1").toString("utf8");
  return path.basename(utf8).replace(/[\u0000-\u001f]/g, "").trim().slice(0, 200) || "Untitled";
}

interface DocRow {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
  cur_id: string | null;
  cur_version: number | null;
  cur_mime: string | null;
  cur_size: string | null;
  cur_pages: number | null;
  cur_pages_without_text: number | null;
  cur_tables: number | null;
  cur_summary: string | null;
  cur_topics: string[] | null;
  cur_injection: boolean | null;
  cur_processed_at: string | null;
  latest_id: string;
  latest_version: number;
  latest_status: string;
  latest_error: string | null;
}

const DOC_SELECT = `
  SELECT d.id, d.name, d.created_at, d.updated_at,
         c.id cur_id, c.version cur_version, c.mime cur_mime, c.size_bytes cur_size, c.pages cur_pages,
         c.pages_without_text cur_pages_without_text, c.table_count cur_tables, c.summary cur_summary,
         c.key_topics cur_topics, c.injection_warning cur_injection, c.processed_at cur_processed_at,
         l.id latest_id, l.version latest_version, l.status latest_status, l.error latest_error
  FROM documents d
  LEFT JOIN document_versions c ON c.id = d.current_version_id
  JOIN LATERAL (SELECT * FROM document_versions v WHERE v.document_id = d.id ORDER BY v.version DESC LIMIT 1) l ON true`;

function toDto(r: DocRow) {
  // status tells the UI what the user can rely on right now.
  const status =
    r.latest_status === "pending" || r.latest_status === "processing"
      ? r.cur_id ? "updating" : "processing"
      : r.latest_status === "failed"
        ? r.cur_id ? "update_failed" : "failed"
        : "ready";
  return {
    id: r.id,
    name: r.name,
    status,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    current: r.cur_id
      ? {
          id: r.cur_id,
          version: r.cur_version,
          mime: r.cur_mime,
          sizeBytes: Number(r.cur_size),
          pages: r.cur_pages,
          pagesWithoutText: r.cur_pages_without_text,
          tableCount: r.cur_tables,
          summary: r.cur_summary,
          topics: r.cur_topics ?? [],
          injectionWarning: r.cur_injection,
          processedAt: r.cur_processed_at,
        }
      : null,
    latest: { id: r.latest_id, version: r.latest_version, status: r.latest_status, error: r.latest_error },
  };
}
export type DocumentDto = ReturnType<typeof toDto>;

export async function listDocuments(userId: string) {
  const res = await pool.query<DocRow>(`${DOC_SELECT} WHERE d.user_id = $1 ORDER BY d.updated_at DESC`, [userId]);
  return res.rows.map(toDto);
}

export async function getDocument(userId: string, id: string, db: Queryable = pool) {
  const res = await db.query<DocRow>(`${DOC_SELECT} WHERE d.user_id = $1 AND d.id = $2`, [userId, id]);
  if (!res.rows[0]) throw notFound("Document");
  const versions = await db.query(
    "SELECT id, version, status, error, file_name, size_bytes, pages, created_at, processed_at FROM document_versions WHERE document_id = $1 AND user_id = $2 ORDER BY version DESC",
    [id, userId],
  );
  const doc = toDto(res.rows[0]);
  return {
    ...doc,
    versions: versions.rows.map((v) => ({
      id: v.id,
      version: v.version,
      status: v.status,
      error: v.error,
      fileName: v.file_name,
      sizeBytes: Number(v.size_bytes),
      pages: v.pages,
      createdAt: v.created_at,
      processedAt: v.processed_at,
      isCurrent: v.id === doc.current?.id,
    })),
  };
}

async function addVersion(tx: Queryable, userId: string, documentId: string, fileName: string, mime: string, data: Buffer) {
  const next = await tx.query<{ n: number }>("SELECT coalesce(max(version), 0) + 1 n FROM document_versions WHERE document_id = $1", [documentId]);
  const inserted = await tx.query<{ id: string }>(
    "INSERT INTO document_versions (document_id, user_id, version, file_name, mime, size_bytes, status) VALUES ($1,$2,$3,$4,$5,$6,'pending') RETURNING id",
    [documentId, userId, next.rows[0].n, fileName, mime, data.length],
  );
  const versionId = inserted.rows[0].id;
  const filePath = storagePath(userId, versionId, path.extname(fileName).toLowerCase());
  await tx.query("UPDATE document_versions SET file_path = $2 WHERE id = $1", [versionId, filePath]);

  // An older upload still processing is superseded: drop it and its file.
  const prev = await tx.query<{ pending_version_id: string | null }>("SELECT pending_version_id FROM documents WHERE id = $1 FOR UPDATE", [documentId]);
  const oldPending = prev.rows[0]?.pending_version_id;
  let supersededFile: string | null = null;
  if (oldPending) {
    const f = await tx.query<{ file_path: string | null }>("SELECT file_path FROM document_versions WHERE id = $1", [oldPending]);
    supersededFile = f.rows[0]?.file_path ?? null;
    await tx.query("UPDATE document_versions SET status = 'failed', error = 'Replaced by a newer upload', file_path = NULL WHERE id = $1", [oldPending]);
  }
  // From this moment the document is excluded from search until the new version is ready.
  await tx.query("UPDATE documents SET pending_version_id = $2, updated_at = now() WHERE id = $1", [documentId, versionId]);
  return { versionId, filePath, supersededFile };
}

/** The file is written only after the DB transaction commits, so a failed insert never leaves an orphan file. */
async function storeAndQueue(versionId: string, filePath: string, data: Buffer) {
  try {
    await saveFile(filePath, data);
  } catch (err) {
    await pool.query("UPDATE document_versions SET status = 'failed', error = 'Could not store the file. Please try again.' WHERE id = $1", [versionId]);
    await pool.query("UPDATE documents SET pending_version_id = NULL WHERE pending_version_id = $1", [versionId]);
    throw err;
  }
  enqueue(versionId);
}

export async function createDocument(userId: string, originalName: string, data: Buffer) {
  const name = cleanName(originalName);
  const mime = detectMime(name, data);
  const existing = await pool.query<{ id: string }>("SELECT id FROM documents WHERE user_id = $1 AND lower(name) = lower($2)", [userId, name]);
  if (existing.rows[0]) {
    throw new HttpError(409, "DUPLICATE_NAME", `You already have a document named "${name}". Upload it as a new version instead?`, { documentId: existing.rows[0].id });
  }
  const { id, versionId, filePath } = await withTransaction(async (tx) => {
    const doc = await tx.query<{ id: string }>("INSERT INTO documents (user_id, name) VALUES ($1,$2) RETURNING id", [userId, name]);
    return { id: doc.rows[0].id, ...(await addVersion(tx, userId, doc.rows[0].id, name, mime, data)) };
  });
  await storeAndQueue(versionId, filePath, data);
  return getDocument(userId, id);
}

export async function createVersion(userId: string, documentId: string, originalName: string, data: Buffer) {
  const name = cleanName(originalName);
  const mime = detectMime(name, data);
  const { versionId, filePath, supersededFile } = await withTransaction(async (tx) => {
    const doc = await tx.query("SELECT id FROM documents WHERE id = $1 AND user_id = $2", [documentId, userId]);
    if (!doc.rows[0]) throw notFound("Document");
    return addVersion(tx, userId, documentId, name, mime, data);
  });
  await removeFile(supersededFile);
  await storeAndQueue(versionId, filePath, data);
  return getDocument(userId, documentId);
}

export async function retryVersion(userId: string, documentId: string, versionId: string) {
  await withTransaction(async (tx) => {
    const v = await tx.query<{ status: string; file_path: string | null }>(
      `SELECT v.status, v.file_path FROM document_versions v JOIN documents d ON d.id = v.document_id
       WHERE v.id = $1 AND v.document_id = $2 AND d.user_id = $3 FOR UPDATE OF d`,
      [versionId, documentId, userId],
    );
    const row = v.rows[0];
    if (!row) throw notFound("Version");
    const latest = await tx.query<{ id: string }>("SELECT id FROM document_versions WHERE document_id = $1 ORDER BY version DESC LIMIT 1", [documentId]);
    if (row.status !== "failed" || !row.file_path || latest.rows[0]?.id !== versionId) {
      throw new HttpError(409, "NOT_RETRYABLE", "Only the latest failed upload can be retried");
    }
    await tx.query("UPDATE document_versions SET status = 'pending', error = NULL WHERE id = $1", [versionId]);
    await tx.query("UPDATE documents SET pending_version_id = $2 WHERE id = $1", [documentId, versionId]);
  });
  enqueue(versionId);
  return getDocument(userId, documentId);
}

export async function getOriginalFile(userId: string, documentId: string) {
  const res = await pool.query<{ file_path: string | null; mime: string; name: string }>(
    `SELECT v.file_path, v.mime, d.name FROM documents d JOIN document_versions v ON v.id = d.current_version_id
     WHERE d.id = $1 AND d.user_id = $2`,
    [documentId, userId],
  );
  const row = res.rows[0];
  if (!row?.file_path) throw notFound("Document");
  return row;
}

/**
 * Deletes a document and everything derived from it: every version's original file, all chunks and
 * embeddings, summaries, and any chat answer that drew on it (redacted, because the answer text
 * itself is derived content). Returns only after the files are gone.
 */
export async function deleteDocument(userId: string, documentId: string) {
  const files = await withTransaction(async (tx) => {
    const doc = await tx.query("SELECT id FROM documents WHERE id = $1 AND user_id = $2 FOR UPDATE", [documentId, userId]);
    if (!doc.rows[0]) throw notFound("Document");
    const f = await tx.query<{ file_path: string | null }>("SELECT file_path FROM document_versions WHERE document_id = $1", [documentId]);
    await tx.query(
      `UPDATE messages SET content = 'This answer used a document that has since been deleted, so it was removed.',
         status = 'redacted', citations = '[]', source_document_ids = '{}'
       WHERE user_id = $1 AND $2 = ANY(source_document_ids)`,
      [userId, documentId],
    );
    await tx.query("UPDATE conversations SET document_ids = array_remove(document_ids, $2) WHERE user_id = $1 AND $2 = ANY(document_ids)", [userId, documentId]);
    // ON DELETE CASCADE removes versions and chunks (with their embeddings).
    await tx.query("DELETE FROM documents WHERE id = $1 AND user_id = $2", [documentId, userId]);
    return f.rows.map((r) => r.file_path);
  });
  await Promise.all(files.map(removeFile));
}

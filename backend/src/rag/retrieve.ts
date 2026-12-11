import pgvector from "pgvector/pg";
import { config } from "../config.js";
import { pool } from "../db/pool.js";
import { ai } from "../ai/provider.js";
import { rawWords, words } from "../ai/fake.js";

export interface RetrievedChunk {
  id: string;
  documentId: string;
  documentName: string;
  versionId: string;
  version: number;
  pageStart: number | null;
  pageEnd: number | null;
  kind: "text" | "table";
  heading: string | null;
  content: string;
  similarity: number;
  termsMatched: number;
}

export interface RetrievalResult {
  chunks: RetrievedChunk[];
  /** True when nothing retrieved is strong enough to count as evidence. */
  insufficient: boolean;
  /** Documents left out because a newer version is still processing. */
  skippedUpdating: { id: string; name: string }[];
  searchedDocuments: number;
}

const RRF_K = 60;

/**
 * Hybrid retrieval over the user's own, current, fully processed document versions only.
 * Every query is scoped by user_id AND joined through documents.current_version_id, with
 * pending_version_id IS NULL, so a replaced or half-replaced document can never be returned.
 */
export async function retrieve(userId: string, query: string, documentIds: string[]): Promise<RetrievalResult> {
  const scope = await pool.query<{ id: string; name: string; updating: boolean }>(
    `SELECT d.id, d.name, (d.pending_version_id IS NOT NULL) updating
     FROM documents d WHERE d.user_id = $1 AND d.current_version_id IS NOT NULL
       AND (cardinality($2::uuid[]) = 0 OR d.id = ANY($2::uuid[]))`,
    [userId, documentIds],
  );
  const skippedUpdating = scope.rows.filter((r) => r.updating).map(({ id, name }) => ({ id, name }));
  const searchable = scope.rows.filter((r) => !r.updating).map((r) => r.id);
  if (searchable.length === 0) return { chunks: [], insufficient: true, skippedUpdating, searchedDocuments: 0 };

  const [qVec] = await ai().embed([query], "query");
  const qTerms = [...new Set(words(query))];
  // Postgres does its own stemming, so hand it the raw words, OR-ed together.
  const tsQuery = [...new Set(rawWords(query))].join(" | ");

  const base = `
    FROM chunks ch
    JOIN documents d ON d.id = ch.document_id AND ch.version_id = d.current_version_id AND d.pending_version_id IS NULL
    JOIN document_versions v ON v.id = ch.version_id
    WHERE ch.user_id = $1 AND d.user_id = $1 AND d.id = ANY($2::uuid[])`;
  const cols = `ch.id, ch.document_id, d.name document_name, ch.version_id, v.version, ch.page_start, ch.page_end, ch.kind, ch.heading, ch.content,
                1 - (ch.embedding <=> $3) similarity`;

  const client = await pool.connect();
  let vectorRows, keywordRows;
  try {
    await client.query("BEGIN");
    // Filters are applied after the HNSW scan; search wider so filtering still leaves enough candidates.
    await client.query("SET LOCAL hnsw.ef_search = 200");
    vectorRows = (await client.query(`SELECT ${cols} ${base} ORDER BY ch.embedding <=> $3 LIMIT $4`, [userId, searchable, pgvector.toSql(qVec), config.RETRIEVE_K])).rows;
    keywordRows = tsQuery
      ? (await client.query(
          `SELECT ${cols} ${base} AND ch.tsv @@ to_tsquery('english', $5)
           ORDER BY ts_rank_cd(ch.tsv, to_tsquery('english', $5)) DESC LIMIT $4`,
          [userId, searchable, pgvector.toSql(qVec), config.RETRIEVE_K, tsQuery],
        )).rows
      : [];
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }

  // Reciprocal rank fusion: robust to the two scores being on different scales.
  const fused = new Map<string, { row: (typeof vectorRows)[number]; score: number }>();
  const add = (rows: typeof vectorRows) =>
    rows.forEach((row, rank) => {
      const cur = fused.get(row.id) ?? { row, score: 0 };
      cur.score += 1 / (RRF_K + rank + 1);
      fused.set(row.id, cur);
    });
  add(vectorRows);
  add(keywordRows);

  const candidates: RetrievedChunk[] = [...fused.values()]
    .sort((a, b) => b.score - a.score)
    .map(({ row }) => {
      const chunkTerms = new Set(words(`${row.heading ?? ""} ${row.content}`));
      return {
        id: row.id,
        documentId: row.document_id,
        documentName: row.document_name,
        versionId: row.version_id,
        version: row.version,
        pageStart: row.page_start,
        pageEnd: row.page_end,
        kind: row.kind,
        heading: row.heading,
        content: row.content,
        similarity: Number(row.similarity),
        termsMatched: qTerms.filter((t) => chunkTerms.has(t)).length,
      };
    });

  // Evidence gate. A chunk counts as evidence if it is semantically close OR shares most of the
  // question's key terms (numbers, names and clause ids are often missed by embeddings alone).
  const strongTerms = Math.max(2, Math.ceil(qTerms.length * 0.5));
  const isEvidence = (c: RetrievedChunk) => c.similarity >= config.MIN_SIMILARITY || (qTerms.length > 0 && c.termsMatched >= Math.min(strongTerms, qTerms.length));
  const insufficient = !candidates.some(isEvidence);

  // Keep the context focused: drop weak, unrelated chunks that would only invite the model to guess.
  const context = candidates
    .filter((c) => isEvidence(c) || c.similarity >= config.MIN_SIMILARITY - 0.1 || c.termsMatched >= 1)
    .slice(0, config.CONTEXT_K);

  return { chunks: insufficient ? [] : context, insufficient, skippedUpdating, searchedDocuments: searchable.length };
}

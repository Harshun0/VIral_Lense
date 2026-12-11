import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { config } from "../config.js";

/**
 * Where original uploads live. Two drivers behind one interface:
 *   local    — UPLOAD_DIR/<userId>/<versionId><ext> on disk (default; dev and tests)
 *   supabase — a PRIVATE Supabase Storage bucket, key <userId>/<versionId><ext>
 *
 * Either way files are never public: the only way out is the authenticated,
 * ownership-checked GET /api/documents/:id/file route. The Supabase service-role
 * key stays on the server and is never sent to the browser.
 *
 * The value stored in document_versions.file_path is whatever storagePath() returns
 * (an absolute path for local, an object key for supabase).
 */
interface Driver {
  key(userId: string, versionId: string, ext: string): string;
  save(key: string, data: Buffer): Promise<void>;
  read(key: string): Promise<Buffer>;
  remove(key: string): Promise<void>;
  removeUser(userId: string): Promise<void>;
}

function localDriver(): Driver {
  const root = path.resolve(config.UPLOAD_DIR);
  return {
    key: (userId, versionId, ext) => path.join(root, userId, `${versionId}${ext}`),
    async save(key, data) {
      await mkdir(path.dirname(key), { recursive: true });
      await writeFile(key, data, { mode: 0o600 });
    },
    read: (key) => readFile(key),
    // A missing file counts as already deleted.
    remove: (key) => rm(key, { force: true }),
    removeUser: (userId) => rm(path.join(root, userId), { recursive: true, force: true }),
  };
}

const CONTENT_TYPES: Record<string, string> = {
  ".pdf": "application/pdf",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".txt": "text/plain",
  ".md": "text/markdown",
};

export function supabaseDriver(opts: { url: string; serviceKey: string; bucket: string; fetchImpl?: typeof fetch }): Driver {
  const base = `${opts.url.replace(/\/+$/, "")}/storage/v1`;
  const f = opts.fetchImpl ?? fetch;
  const headers = { Authorization: `Bearer ${opts.serviceKey}`, apikey: opts.serviceKey };
  const objectUrl = (key: string) => `${base}/object/${opts.bucket}/${key.split("/").map(encodeURIComponent).join("/")}`;

  async function fail(res: Response, what: string): Promise<never> {
    const body = await res.text().catch(() => "");
    throw new Error(`Supabase Storage ${what} failed (${res.status}): ${body.slice(0, 200)}`);
  }

  async function removeKeys(keys: string[]) {
    for (let i = 0; i < keys.length; i += 500) {
      const res = await f(`${base}/object/${opts.bucket}`, {
        method: "DELETE",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ prefixes: keys.slice(i, i + 500) }),
      });
      // Deleting keys that don't exist is not an error.
      if (!res.ok && res.status !== 404) await fail(res, "delete");
    }
  }

  return {
    key: (userId, versionId, ext) => `${userId}/${versionId}${ext}`,
    async save(key, data) {
      const res = await f(objectUrl(key), {
        method: "POST",
        headers: { ...headers, "Content-Type": CONTENT_TYPES[path.extname(key)] ?? "application/octet-stream", "x-upsert": "true" },
        body: new Uint8Array(data),
      });
      if (!res.ok) await fail(res, "upload");
    },
    async read(key) {
      const res = await f(objectUrl(key), { headers });
      if (!res.ok) await fail(res, "download");
      return Buffer.from(await res.arrayBuffer());
    },
    remove: (key) => removeKeys([key]),
    async removeUser(userId) {
      // Storage has no folders: list every object under the user's prefix, then delete them.
      for (;;) {
        const res = await f(`${base}/object/list/${opts.bucket}`, {
          method: "POST",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify({ prefix: userId, limit: 1000, offset: 0 }),
        });
        if (!res.ok) await fail(res, "list");
        const items = (await res.json()) as { name: string }[];
        if (!items.length) return;
        await removeKeys(items.map((it) => `${userId}/${it.name}`));
        if (items.length < 1000) return;
      }
    },
  };
}

/** Creates the private bucket if it doesn't exist yet. Called once at startup. */
export async function ensureSupabaseBucket(opts: { url: string; serviceKey: string; bucket: string; fetchImpl?: typeof fetch }) {
  const f = opts.fetchImpl ?? fetch;
  const res = await f(`${opts.url.replace(/\/+$/, "")}/storage/v1/bucket`, {
    method: "POST",
    headers: { Authorization: `Bearer ${opts.serviceKey}`, apikey: opts.serviceKey, "Content-Type": "application/json" },
    body: JSON.stringify({ id: opts.bucket, name: opts.bucket, public: false, file_size_limit: config.MAX_UPLOAD_MB * 1024 * 1024 }),
  });
  if (res.ok) return;
  const body = await res.text().catch(() => "");
  // "already exists" comes back as 400 or 409 depending on the Storage version.
  if (/already exists|Duplicate/i.test(body)) return;
  throw new Error(`Could not create Supabase Storage bucket "${opts.bucket}" (${res.status}): ${body.slice(0, 200)}`);
}

export const supabaseOptions = () => ({ url: config.SUPABASE_URL!, serviceKey: config.SUPABASE_SERVICE_ROLE_KEY!, bucket: config.SUPABASE_BUCKET });

const driver: Driver = config.STORAGE_DRIVER === "supabase" ? supabaseDriver(supabaseOptions()) : localDriver();

export const storagePath = (userId: string, versionId: string, ext: string) => driver.key(userId, versionId, ext);
export const saveFile = (key: string, data: Buffer) => driver.save(key, data);
export const readStoredFile = (key: string) => driver.read(key);

/** Deletion must actually succeed; a missing file counts as already deleted. */
export async function removeFile(key: string | null | undefined): Promise<void> {
  if (!key) return;
  await driver.remove(key);
}

export const removeUserDir = (userId: string) => driver.removeUser(userId);

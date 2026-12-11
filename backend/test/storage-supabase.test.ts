import { createServer, type IncomingMessage, type Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ensureSupabaseBucket, supabaseDriver } from "../src/lib/storage.js";

/**
 * A minimal stand-in for the Supabase Storage REST API (the endpoints supabase-js uses),
 * so the driver can be tested offline. It also checks every request carries the service key.
 */
const KEY = "service-role-test-key";
const objects = new Map<string, { body: Buffer; type: string }>();
const buckets = new Set<string>();
let unauthorized = 0;
let server: Server;
let url = "";

const read = (req: IncomingMessage) =>
  new Promise<Buffer>((resolve) => {
    const parts: Buffer[] = [];
    req.on("data", (c: Buffer) => parts.push(c));
    req.on("end", () => resolve(Buffer.concat(parts)));
  });

beforeAll(async () => {
  server = createServer(async (req, res) => {
    if (req.headers.authorization !== `Bearer ${KEY}` || req.headers.apikey !== KEY) {
      unauthorized++;
      res.writeHead(401).end();
      return;
    }
    const u = new URL(req.url!, "http://x");
    const body = await read(req);
    const json = (status: number, data: unknown) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(data));

    if (req.method === "POST" && u.pathname === "/storage/v1/bucket") {
      const { id, public: isPublic } = JSON.parse(body.toString());
      if (isPublic) return json(400, { message: "test expects a private bucket" });
      if (buckets.has(id)) return json(400, { statusCode: "409", error: "Duplicate", message: "The resource already exists" });
      buckets.add(id);
      return json(200, { name: id });
    }
    const list = /^\/storage\/v1\/object\/list\/([^/]+)$/.exec(u.pathname);
    if (req.method === "POST" && list) {
      const { prefix, limit } = JSON.parse(body.toString());
      const names = [...objects.keys()]
        .filter((k) => k.startsWith(`${list[1]}/${prefix}/`))
        .map((k) => k.slice(`${list[1]}/${prefix}/`.length))
        .slice(0, limit);
      return json(200, names.map((name) => ({ name })));
    }
    const bulk = /^\/storage\/v1\/object\/([^/]+)$/.exec(u.pathname);
    if (req.method === "DELETE" && bulk) {
      const { prefixes } = JSON.parse(body.toString()) as { prefixes: string[] };
      const deleted = prefixes.filter((p) => objects.delete(`${bulk[1]}/${p}`));
      return json(200, deleted.map((name) => ({ name })));
    }
    const obj = /^\/storage\/v1\/object\/([^/]+)\/(.+)$/.exec(u.pathname);
    if (obj) {
      const key = `${obj[1]}/${decodeURIComponent(obj[2])}`;
      if (req.method === "POST") {
        objects.set(key, { body, type: String(req.headers["content-type"]) });
        return json(200, { Key: key });
      }
      if (req.method === "GET") {
        const o = objects.get(key);
        if (!o) return json(400, { statusCode: "404", error: "not_found", message: "Object not found" });
        return res.writeHead(200, { "Content-Type": o.type }).end(o.body);
      }
    }
    json(404, { message: "unknown route" });
  });
  await new Promise<void>((r) => server.listen(0, r));
  const addr = server.address();
  url = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}/`;
});

afterAll(() => new Promise<void>((r) => server.close(() => r())));

describe("supabase storage driver", () => {
  const opts = () => ({ url, serviceKey: KEY, bucket: "documents" });

  it("creates the private bucket once and tolerates it already existing", async () => {
    await ensureSupabaseBucket(opts());
    await ensureSupabaseBucket(opts());
    expect([...buckets]).toEqual(["documents"]);
  });

  it("saves, reads back and deletes a file, keyed by user and version", async () => {
    const d = supabaseDriver(opts());
    const key = d.key("user-a", "ver-1", ".pdf");
    expect(key).toBe("user-a/ver-1.pdf");
    const data = Buffer.from("%PDF-1.4 hello");
    await d.save(key, data);
    expect(objects.get("documents/user-a/ver-1.pdf")?.type).toBe("application/pdf");
    expect((await d.read(key)).equals(data)).toBe(true);
    await d.remove(key);
    expect(objects.has("documents/user-a/ver-1.pdf")).toBe(false);
    await d.remove(key); // deleting again is not an error
    await expect(d.read(key)).rejects.toThrow(/download failed/);
  });

  it("removes every file of one user, and only that user", async () => {
    const d = supabaseDriver(opts());
    for (const k of ["user-a/1.pdf", "user-a/2.txt", "user-b/3.pdf"]) await d.save(k, Buffer.from("x"));
    await d.removeUser("user-a");
    expect([...objects.keys()].sort()).toEqual(["documents/user-b/3.pdf"]);
  });

  it("never makes a request without the service key", () => {
    expect(unauthorized).toBe(0);
  });
});

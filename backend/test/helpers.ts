import { readFile, readdir, rm } from "node:fs/promises";
import path from "node:path";
import request from "supertest";
import { createApp } from "../src/app.js";
import { migrate } from "../src/db/migrate.js";
import { pool } from "../src/db/pool.js";
import { whenIdle } from "../src/ingest/process.js";

export const app = createApp();
export const fixture = (name: string) => readFile(path.join(import.meta.dirname, "fixtures", name));

export async function resetDb() {
  await migrate();
  await pool.query("TRUNCATE users CASCADE");
  await rm(path.resolve("./.test-uploads"), { recursive: true, force: true });
}

export async function signup(email = `u${Math.random().toString(36).slice(2)}@test.dev`) {
  const agent = request.agent(app);
  const res = await agent.post("/api/auth/signup").send({ email, password: "password123" });
  if (res.status !== 201) throw new Error(`signup failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { agent, user: res.body.user as { id: string; email: string } };
}

export async function upload(agent: request.Agent, file: string, url = "/api/documents") {
  const res = await agent.post(url).attach("file", await fixture(file), file);
  await whenIdle();
  return res;
}

/** Parses an SSE response body into its events. */
export function parseSse(text: string) {
  return text
    .split("\n\n")
    .filter(Boolean)
    .map((block) => {
      const event = /^event: (.*)$/m.exec(block)?.[1];
      const data = /^data: (.*)$/m.exec(block)?.[1];
      return { event, data: data ? JSON.parse(data) : null };
    });
}

export async function ask(agent: request.Agent, question: string, documentIds: string[] = []) {
  const convo = await agent.post("/api/conversations").send({ documentIds });
  const res = await agent.post(`/api/conversations/${convo.body.conversation.id}/messages`).send({ content: question }).buffer(true).parse((r, cb) => {
    let data = "";
    r.on("data", (c: Buffer) => (data += c.toString()));
    r.on("end", () => cb(null, data));
  });
  const events = parseSse(res.body as string);
  const done = events.find((e) => e.event === "done")?.data.message;
  return { conversationId: convo.body.conversation.id as string, events, message: done };
}

export async function filesOnDisk(): Promise<string[]> {
  const root = path.resolve("./.test-uploads");
  try {
    const users = await readdir(root);
    const all = await Promise.all(users.map(async (u) => (await readdir(path.join(root, u))).map((f) => path.join(u, f))));
    return all.flat();
  } catch {
    return [];
  }
}

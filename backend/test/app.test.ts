import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { pool } from "../src/db/pool.js";
import { app, ask, filesOnDisk, fixture, resetDb, signup, upload } from "./helpers.js";

beforeEach(resetDb);
afterAll(() => pool.end());

describe("auth", () => {
  it("signs up, reads the session, logs out", async () => {
    const { agent, user } = await signup("a@test.dev");
    expect((await agent.get("/api/auth/me")).body.user.email).toBe(user.email);
    await agent.post("/api/auth/logout");
    expect((await agent.get("/api/auth/me")).status).toBe(401);
  });

  it("rejects duplicate email and wrong password with the same login message", async () => {
    await signup("dup@test.dev");
    expect((await request(app).post("/api/auth/signup").send({ email: "dup@test.dev", password: "password123" })).status).toBe(409);
    const wrong = await request(app).post("/api/auth/login").send({ email: "dup@test.dev", password: "nope-nope-nope" });
    const unknown = await request(app).post("/api/auth/login").send({ email: "ghost@test.dev", password: "nope-nope-nope" });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error.message).toBe(unknown.body.error.message);
  });

  it("blocks protected routes without a session", async () => {
    expect((await request(app).get("/api/documents")).status).toBe(401);
  });
});

describe("ingestion", () => {
  it("processes a PDF with a table into page-numbered chunks, summary and table count", async () => {
    const { agent } = await signup();
    const res = await upload(agent, "leave-policy-v1.pdf");
    expect(res.status).toBe(201);
    const doc = (await agent.get(`/api/documents/${res.body.document.id}`)).body.document;
    expect(doc.status).toBe("ready");
    expect(doc.current.pages).toBe(3);
    expect(doc.current.tableCount).toBe(1);
    expect(doc.current.summary).toBeTruthy();
    const table = await pool.query("SELECT content, page_start FROM chunks WHERE kind = 'table'");
    expect(table.rows[0].page_start).toBe(2);
    expect(table.rows[0].content).toContain("| New employee (first year) | 12 days |");
    // running header/footer stripped
    const all = await pool.query("SELECT string_agg(content, ' ') t FROM chunks");
    expect(all.rows[0].t).not.toContain("Confidential");
  });

  it("handles DOCX tables and TXT", async () => {
    const { agent } = await signup();
    expect((await upload(agent, "travel-guide.docx")).status).toBe(201);
    expect((await upload(agent, "notes.txt")).status).toBe(201);
    const docs = (await agent.get("/api/documents")).body.documents;
    expect(docs.map((d: { status: string }) => d.status)).toEqual(["ready", "ready"]);
  });

  it("rejects unsupported and spoofed files", async () => {
    const { agent } = await signup();
    const exe = await agent.post("/api/documents").attach("file", Buffer.from("MZ..."), "virus.exe");
    expect(exe.body.error.code).toBe("UNSUPPORTED_TYPE");
    const fakePdf = await agent.post("/api/documents").attach("file", Buffer.from("hello world"), "fake.pdf");
    expect(fakePdf.body.error.code).toBe("INVALID_FILE");
  });

  it("flags text that tries to instruct the AI", async () => {
    const { agent } = await signup();
    const res = await upload(agent, "vendor-note.pdf");
    const doc = (await agent.get(`/api/documents/${res.body.document.id}`)).body.document;
    expect(doc.current.injectionWarning).toBe(true);
  });
});

describe("answers", () => {
  it("answers from the table with a citation pointing to the right page", async () => {
    const { agent } = await signup();
    await upload(agent, "leave-policy-v1.pdf");
    const { message } = await ask(agent, "How many sick leave days does a manager get?");
    expect(message.status).toBe("answered");
    expect(message.content).toMatch(/\[1\]/);
    expect(message.citations[0].documentName).toBe("leave-policy-v1.pdf");
    expect(message.citations[0].pageStart).toBe(2);
  });

  it("says it can't find the answer instead of guessing", async () => {
    const { agent } = await signup();
    await upload(agent, "leave-policy-v1.pdf");
    const { message } = await ask(agent, "What is the company's stock price on NASDAQ?");
    expect(message.status).toBe("not_found");
    expect(message.citations).toEqual([]);
  });
});

describe("privacy", () => {
  it("never lets one user see, search, download or delete another user's documents", async () => {
    const alice = await signup("alice@test.dev");
    const bob = await signup("bob@test.dev");
    const up = await upload(alice.agent, "leave-policy-v1.pdf");
    const id = up.body.document.id;

    expect((await bob.agent.get("/api/documents")).body.documents).toEqual([]);
    expect((await bob.agent.get(`/api/documents/${id}`)).status).toBe(404);
    expect((await bob.agent.get(`/api/documents/${id}/file`)).status).toBe(404);
    expect((await bob.agent.delete(`/api/documents/${id}`)).status).toBe(404);
    expect((await bob.agent.post(`/api/documents/${id}/versions`).attach("file", Buffer.from("x"), "x.txt")).status).toBe(404);
    // scoping a conversation to someone else's document is refused
    expect((await bob.agent.post("/api/conversations").send({ documentIds: [id] })).status).toBe(404);
    // and searching all of bob's (zero) documents finds nothing of alice's
    const { message } = await ask(bob.agent, "How many sick leave days does a manager get?");
    expect(message.status).toBe("not_found");
    expect(JSON.stringify(message)).not.toContain("12 days");

    const aliceConvo = (await ask(alice.agent, "sick leave for managers")).conversationId;
    expect((await bob.agent.get(`/api/conversations/${aliceConvo}/messages`)).status).toBe(404);
    expect((await alice.agent.get(`/api/documents/${id}/file`)).status).toBe(200);
  });
});

describe("versions", () => {
  it("answers only from the newest version and removes the old version's chunks and file", async () => {
    const { agent } = await signup();
    const v1 = await upload(agent, "leave-policy-v1.pdf");
    const id = v1.body.document.id;

    // Same name again is caught, so the user can choose to make it a new version.
    const dup = await agent.post("/api/documents").attach("file", await fixture("leave-policy-v1.pdf"), "Leave-Policy-V1.pdf");
    expect(dup.status).toBe(409);
    expect(dup.body.error.documentId).toBe(id);

    const filesBefore = await filesOnDisk();
    await upload(agent, "leave-policy-v2.pdf", `/api/documents/${id}/versions`);
    const doc = (await agent.get(`/api/documents/${id}`)).body.document;
    expect(doc.current.version).toBe(2);
    expect(doc.versions.map((v: { version: number; isCurrent: boolean }) => [v.version, v.isCurrent])).toEqual([[2, true], [1, false]]);

    const versionsWithChunks = await pool.query("SELECT DISTINCT version_id FROM chunks");
    expect(versionsWithChunks.rows).toEqual([{ version_id: doc.current.id }]);
    const filesAfter = await filesOnDisk();
    expect(filesAfter).toHaveLength(1);
    expect(filesBefore).not.toEqual(filesAfter);

    const { message } = await ask(agent, "How many annual paid leave days does a new employee get in the first year?");
    expect(message.status).toBe("answered");
    expect(message.citations[0].version).toBe(2);
    expect(JSON.stringify(message.citations)).toContain("18 days");
    expect(message.citations.every((c: { version: number }) => c.version === 2)).toBe(true);
    expect(message.citations[0].snippet).toContain("| New employee (first year) | 18 days |");
  });

  it("excludes a document from search while its new version is processing", async () => {
    const { agent } = await signup();
    const v1 = await upload(agent, "leave-policy-v1.pdf");
    const id = v1.body.document.id;
    // Simulate "v2 uploaded, not processed yet"
    const v2 = await pool.query(
      "INSERT INTO document_versions (document_id, user_id, version, file_name, mime, size_bytes, status) SELECT id, user_id, 2, 'x.pdf', 'application/pdf', 1, 'processing' FROM documents WHERE id = $1 RETURNING id",
      [id],
    );
    await pool.query("UPDATE documents SET pending_version_id = $2 WHERE id = $1", [id, v2.rows[0].id]);
    const { message, events } = await ask(agent, "How many sick leave days does a manager get?");
    expect(message.status).toBe("not_found");
    expect(events.find((e) => e.event === "meta")?.data.skippedUpdating[0].id).toBe(id);
  });
});

describe("deletion", () => {
  it("removes the file, chunks, versions and redacts answers that used the document", async () => {
    const { agent } = await signup();
    const up = await upload(agent, "leave-policy-v1.pdf");
    const id = up.body.document.id;
    const { conversationId } = await ask(agent, "How many sick leave days does a manager get?");

    expect(await filesOnDisk()).toHaveLength(1);
    expect((await agent.delete(`/api/documents/${id}`)).status).toBe(204);

    expect(await filesOnDisk()).toHaveLength(0);
    for (const table of ["documents", "document_versions", "chunks"]) {
      expect((await pool.query(`SELECT count(*)::int n FROM ${table}`)).rows[0].n).toBe(0);
    }
    const msgs = (await agent.get(`/api/conversations/${conversationId}/messages`)).body.messages;
    const answer = msgs.find((m: { role: string }) => m.role === "assistant");
    expect(answer.status).toBe("redacted");
    expect(answer.citations).toEqual([]);
    expect(JSON.stringify(msgs)).not.toContain("12 days");
  });

  it("deleting the account removes everything", async () => {
    const { agent } = await signup();
    await upload(agent, "notes.txt");
    expect((await agent.delete("/api/account")).status).toBe(204);
    expect((await pool.query("SELECT count(*)::int n FROM users")).rows[0].n).toBe(0);
    expect(await filesOnDisk()).toHaveLength(0);
  });
});

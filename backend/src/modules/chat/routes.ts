import { Router, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { config } from "../../config.js";
import { pool } from "../../db/pool.js";
import { ai } from "../../ai/provider.js";
import { notFound, HttpError } from "../../lib/errors.js";
import { requireAuth } from "../auth/auth.js";
import { retrieve } from "../../rag/retrieve.js";
import { buildPrompt, finalizeAnswer, NOT_FOUND_TEXT, SYSTEM_PROMPT } from "../../rag/answer.js";

const Id = z.string().uuid("Invalid id");
const DocIds = z.array(z.string().uuid()).max(100).default([]);

async function assertOwnedDocuments(userId: string, ids: string[]) {
  if (!ids.length) return;
  const res = await pool.query<{ n: number }>("SELECT count(*)::int n FROM documents WHERE user_id = $1 AND id = ANY($2::uuid[])", [userId, ids]);
  if (res.rows[0].n !== new Set(ids).size) throw notFound("Document");
}

async function ownedConversation(userId: string, id: string) {
  const res = await pool.query("SELECT id, title, document_ids, created_at, updated_at FROM conversations WHERE id = $1 AND user_id = $2", [id, userId]);
  if (!res.rows[0]) throw notFound("Conversation");
  return res.rows[0] as { id: string; title: string; document_ids: string[]; created_at: string; updated_at: string };
}

const convoDto = (c: { id: string; title: string; document_ids: string[]; created_at: string; updated_at: string }) => ({
  id: c.id,
  title: c.title,
  documentIds: c.document_ids,
  createdAt: c.created_at,
  updatedAt: c.updated_at,
});

const messageDto = (m: Record<string, unknown>) => ({
  id: m.id,
  role: m.role,
  content: m.content,
  status: m.status,
  citations: m.citations,
  createdAt: m.created_at,
});

export const chatRouter = Router();
chatRouter.use(requireAuth);

chatRouter.get("/", async (req, res) => {
  const r = await pool.query("SELECT id, title, document_ids, created_at, updated_at FROM conversations WHERE user_id = $1 ORDER BY updated_at DESC", [req.userId]);
  res.json({ conversations: r.rows.map(convoDto) });
});

chatRouter.post("/", async (req, res) => {
  const { documentIds } = z.object({ documentIds: DocIds }).parse(req.body ?? {});
  await assertOwnedDocuments(req.userId!, documentIds);
  const r = await pool.query("INSERT INTO conversations (user_id, document_ids) VALUES ($1, $2) RETURNING id, title, document_ids, created_at, updated_at", [req.userId, documentIds]);
  res.status(201).json({ conversation: convoDto(r.rows[0]) });
});

chatRouter.get("/:id", async (req, res) => {
  const c = await ownedConversation(req.userId!, Id.parse(req.params.id));
  res.json({ conversation: convoDto(c) });
});

chatRouter.patch("/:id", async (req, res) => {
  const id = Id.parse(req.params.id);
  await ownedConversation(req.userId!, id);
  const body = z.object({ title: z.string().trim().min(1).max(120).optional(), documentIds: DocIds.optional() }).parse(req.body ?? {});
  if (body.documentIds) await assertOwnedDocuments(req.userId!, body.documentIds);
  const r = await pool.query(
    `UPDATE conversations SET title = coalesce($3, title), document_ids = coalesce($4, document_ids), updated_at = now()
     WHERE id = $1 AND user_id = $2 RETURNING id, title, document_ids, created_at, updated_at`,
    [id, req.userId, body.title ?? null, body.documentIds ?? null],
  );
  res.json({ conversation: convoDto(r.rows[0]) });
});

chatRouter.delete("/:id", async (req, res) => {
  const r = await pool.query("DELETE FROM conversations WHERE id = $1 AND user_id = $2", [Id.parse(req.params.id), req.userId]);
  if (!r.rowCount) throw notFound("Conversation");
  res.status(204).end();
});

chatRouter.get("/:id/messages", async (req, res) => {
  const c = await ownedConversation(req.userId!, Id.parse(req.params.id));
  const r = await pool.query("SELECT id, role, content, status, citations, created_at FROM messages WHERE conversation_id = $1 AND user_id = $2 ORDER BY created_at, role DESC", [c.id, req.userId]);
  res.json({ messages: r.rows.map(messageDto) });
});

const chatLimiter = rateLimit({ windowMs: 60 * 1000, limit: config.NODE_ENV === "test" ? 1000 : 20, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => req.userId ?? "anon" });

function sse(res: Response, event: string, data: unknown) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

/**
 * Ask a question. Responds with Server-Sent Events:
 *   meta    {searchedDocuments, skippedUpdating}
 *   token   {text}              streamed draft (may include markers that get removed)
 *   done    {message}           the validated, final answer — the client must replace the draft with this
 *   error   {message}
 */
chatRouter.post("/:id/messages", chatLimiter, async (req, res) => {
  const convo = await ownedConversation(req.userId!, Id.parse(req.params.id));
  const { content } = z.object({ content: z.string().trim().min(1, "Type a question").max(2000) }).parse(req.body ?? {});
  const userId = req.userId!;

  const prior = await pool.query<{ role: string; content: string; status: string }>(
    "SELECT role, content, status FROM messages WHERE conversation_id = $1 ORDER BY created_at DESC LIMIT 6",
    [convo.id],
  );
  const history = prior.rows.reverse().filter((m) => m.status !== "redacted");

  const userMsg = await pool.query("INSERT INTO messages (conversation_id, user_id, role, content) VALUES ($1,$2,'user',$3) RETURNING id, role, content, status, citations, created_at", [convo.id, userId, content]);
  if (convo.title === "New chat") {
    await pool.query("UPDATE conversations SET title = $2 WHERE id = $1", [convo.id, content.length > 60 ? `${content.slice(0, 57)}…` : content]);
  }
  await pool.query("UPDATE conversations SET updated_at = now() WHERE id = $1", [convo.id]);

  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  sse(res, "user", { message: messageDto(userMsg.rows[0]) });

  let aborted = false;
  req.on("close", () => (aborted = true));

  try {
    // Short follow-ups ("and for managers?") are searched together with the previous question.
    const lastQuestion = [...history].reverse().find((m) => m.role === "user")?.content;
    const searchQuery = lastQuestion && content.split(/\s+/).length < 8 ? `${lastQuestion}\n${content}` : content;
    const retrieval = await retrieve(userId, searchQuery, convo.document_ids);
    sse(res, "meta", { searchedDocuments: retrieval.searchedDocuments, skippedUpdating: retrieval.skippedUpdating });

    let final;
    if (retrieval.searchedDocuments === 0) {
      final = {
        status: "not_found" as const,
        content: retrieval.skippedUpdating.length
          ? "Your selected documents are being updated to a new version. Ask again once processing finishes, so the answer comes from the latest version."
          : "You don't have any processed documents to search yet. Upload a document and wait until it's ready.",
        citations: [],
      };
    } else if (retrieval.insufficient) {
      final = { status: "not_found" as const, content: NOT_FOUND_TEXT, citations: [] };
    } else {
      let raw = "";
      let streamed = false;
      for await (const part of ai().generateStream({ system: SYSTEM_PROMPT, prompt: buildPrompt(content, retrieval.chunks, history) })) {
        if (aborted) break;
        raw += part;
        // Hold back the start until we know it isn't the NOT_FOUND sentinel.
        if (!streamed && raw.trim().length >= 10 && !"NOT_FOUND".startsWith(raw.trim().slice(0, 9))) {
          streamed = true;
          sse(res, "token", { text: raw });
        } else if (streamed) {
          sse(res, "token", { text: part });
        }
      }
      final = finalizeAnswer(raw, retrieval.chunks);
    }

    const sourceDocs = [...new Set(retrieval.chunks.map((c) => c.documentId))];
    const saved = await pool.query(
      "INSERT INTO messages (conversation_id, user_id, role, content, status, citations, source_document_ids) VALUES ($1,$2,'assistant',$3,$4,$5,$6) RETURNING id, role, content, status, citations, created_at",
      [convo.id, userId, final.content, final.status, JSON.stringify(final.citations), sourceDocs],
    );
    sse(res, "done", { message: messageDto(saved.rows[0]) });
  } catch (err) {
    console.error("chat failed:", err instanceof Error ? err.message : err);
    const msg = err instanceof HttpError ? err.message : "Something went wrong while answering. Please try again.";
    await pool.query("INSERT INTO messages (conversation_id, user_id, role, content, status) VALUES ($1,$2,'assistant',$3,'error')", [convo.id, userId, msg]);
    sse(res, "error", { message: msg });
  }
  res.end();
});

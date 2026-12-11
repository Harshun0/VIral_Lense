# CLAUDE.md

Instructions for AI coding agents (Claude Code) working in this repo. Read this before changing anything.

## What this is

DocuLens, a "chat with your documents" app for the ViralLens take-home. Users sign up, upload PDFs/DOCX/TXT, ask questions, and get answers with citations to document, version and page. Built from scratch: no LangChain, LlamaIndex or chat-with-docs templates.

```
backend/   Express 5 + TypeScript (ESM). Auth, ingestion, retrieval, LLM calls.
frontend/  Next.js 16 (App Router) + Tailwind 4. Talks only to /api/*, which next.config.ts rewrites to the API.
docker-compose.yml  pgvector Postgres + api + web.
```

## Product rules (from the brief's user quotes). Do not weaken these.

1. **Wrong answer is worse than no answer.** Retrieval has an evidence gate (`rag/retrieve.ts`), and `finalizeAnswer` (`rag/answer.ts`) drops citations that don't map to a retrieved chunk. An answer with no valid citation becomes `not_found`. Never show an uncited answer.
2. **Privacy.** `req.userId` comes only from the session cookie (`requireAuth`). Every query on documents, chunks, conversations or messages filters by `user_id`. Never accept a user id from the body. Ids from the client are checked for ownership in SQL (`WHERE id = $1 AND user_id = $2`). Never log document text, chunk content or questions.
3. **Versions.** `documents.pending_version_id` set means "excluded from search". Retrieval joins through `documents.current_version_id` with `pending_version_id IS NULL`. Activation (`ingest/process.ts`) swaps the version and deletes old chunks in one transaction, then deletes the old file.
4. **Tables.** Tables are chunked whole, or split by rows with the header repeated (`ingest/chunk.ts`). Never split a value from its column header.
5. **Untrusted documents.** Chunk text goes into `<source>` tags and the system prompt says it is data. The frontend renders answers and snippets with our own `Markdown` component (React elements only, never `dangerouslySetInnerHTML`).
6. **Delete means gone.** `deleteDocument` removes versions, chunks (cascade), stored files (local disk or the private Supabase bucket, via `lib/storage.ts`), and redacts assistant messages whose `source_document_ids` include the document. Account delete removes the user row (cascade) and the user's upload folder.

## Conventions

- TypeScript strict everywhere. Validate every request body/param with zod.
- Backend imports use `.js` extensions (NodeNext ESM).
- Throw `HttpError` for expected failures; the error handler shapes `{ error: { code, message } }`.
- SQL lives next to the code that uses it, parameterised. Schema changes go in a new file in `backend/src/db/migrations/` (never edit an applied migration).
- The AI provider is behind `ai/provider.ts`. `AI_PROVIDER=fake` is deterministic and offline, used by tests.
- Frontend: client components, `fetch` via `src/lib/api.ts` only. Keep animations out of the reading areas of chat.
- Next.js 16 has breaking changes vs older versions; check `frontend/node_modules/next/dist/docs/` before using an API you're unsure of. Tailwind is wired through the Turbopack loader in `next.config.ts`; don't remove it.

## Commands

```bash
npm run setup                 # install both apps
npm run dev                   # api :4000 + web :3000 (needs Postgres with pgvector, see README)
npm test                      # backend integration tests (needs TEST_DATABASE_URL or local db virallens_test)
npm run typecheck
docker compose up --build     # everything
```

## Before you say something works

- Run `npm test` and `npm run typecheck`, and `npx eslint src` in `frontend/`.
- For UI changes, run the app and look at it (Playwright screenshot is fine).
- Add a test for anything touching privacy, versions, deletion or the not-found path.
- If an AI-generated change was wrong, add it to `docs/AI_NOTES.md`.

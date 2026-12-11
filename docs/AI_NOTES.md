# AI setup and where the AI was wrong

## Setup

- **Tool:** Claude Code (Claude Opus) for both apps, with `CLAUDE.md` as the standing instructions.
- **How it was used:** the brief was turned into the product rules in `CLAUDE.md` first. Then the backend was built module by module, with integration tests written against a real Postgres + pgvector before any UI. The frontend came after the API contract was fixed, and was checked with Playwright screenshots at desktop and mobile sizes.
- **Main prompts:** the brief itself, then one prompt per phase: schema and auth, ingestion, retrieval and answers, tests, frontend, docs. Each one ended with "run the tests / build and show me what actually works".

## The main one: a green build with no styling

The Next.js 16 scaffold wires Tailwind through a Turbopack loader rule in `next.config.ts`. When adding the API proxy, the AI rewrote `next.config.ts` from memory of older Next.js versions (where Tailwind runs through PostCSS) and dropped that rule.

`next build` still finished and listed every route, so it looked fine. What gave it away was a single warning in the build output, `Parsing CSS source code failed` at `@theme {`. That meant Tailwind never ran, and the deployed app would have shipped unstyled.

**How it was caught:** reading the full build output instead of only checking the exit code, then confirming it by grepping the built CSS for a known utility class (`bg-accent`). It wasn't there before the fix and was there after.

**Fix:** restored the loader rule and added a note in `CLAUDE.md` not to remove it, and to check the bundled Next docs before using APIs from memory.

## Other mistakes caught along the way

| What the AI did | How it was caught | Fix |
| --- | --- | --- |
| Registered pgvector types in an async `pool.on("connect")` hook. That races the pool's first query (pg printed "client.query() when the client is already executing a query"). | Read the server log on first start. | Removed it: vectors are only written via `toSql` and compared in SQL, never read back. |
| The document drawer's `load` callback depended on an inline `onClose` prop, so every parent re-render (the list polls every 1.5s while processing) would refetch, an endless request loop. | Code review before running it. | Kept `onClose` in a ref so `load` only depends on `id`. |
| A versioning test asserted the answer must not contain "12 days" (the v1 value). The test failed, but v2's table legitimately has "12 days" for manager sick leave. | Looked at the failing snippet instead of "fixing" the code to pass. | Assert on what matters: every citation is version 2, and the snippet has the v2 row. |
| Used `UPDATE ... RETURNING (SELECT file_path ...)` to read the old value while nulling it. It works because of snapshot rules, but almost nobody reading it would know that. | Review. | Plain `SELECT` then `UPDATE` in the same transaction. |
| `setMessages` called inside a `setDraft` updater. React may run updaters twice in dev, which would duplicate the answer. | Review. | Keep stream metadata in a ref and do two separate updates. |

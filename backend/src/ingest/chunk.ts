import type { Block, Chunk } from "./types.js";

/** Rough token estimate (≈4 chars per token for English) — good enough for sizing chunks. */
export const tokens = (s: string) => Math.ceil(s.length / 4);

export function tableToMarkdown(rows: string[][]): string {
  const width = Math.max(...rows.map((r) => r.length));
  const pad = (r: string[]) => [...r, ...new Array(width - r.length).fill("")].map((c) => c.replace(/\|/g, "/"));
  const [header, ...body] = rows.map(pad);
  return [`| ${header.join(" | ")} |`, `| ${header.map(() => "---").join(" | ")} |`, ...body.map((r) => `| ${r.join(" | ")} |`)].join("\n");
}

function splitSentences(text: string): string[] {
  const parts = text.split(/(?<=[.!?;:])\s+(?=[A-Z0-9("'•])/);
  // Very long "sentences" (lists, run-on extraction) get hard-split by words.
  return parts.flatMap((p) => {
    if (tokens(p) <= 200) return [p];
    const ws = p.split(" ");
    const out: string[] = [];
    for (let i = 0; i < ws.length; i += 150) out.push(ws.slice(i, i + 150).join(" "));
    return out;
  });
}

/**
 * Turns parsed blocks into retrieval chunks.
 * - Text: packed sentence by sentence up to `maxTokens`, with `overlapTokens` carried over, never across headings.
 * - Tables: kept whole; a table that is too big is split by rows and every part repeats the header row,
 *   so a value is never separated from its column label.
 */
export function chunkBlocks(blocks: Block[], maxTokens: number, overlapTokens: number): Chunk[] {
  const chunks: Chunk[] = [];
  let heading: string | null = null;
  let buf: { text: string; page: number | null }[] = [];

  const push = (kind: Chunk["kind"], content: string, pages: (number | null)[]) => {
    const ps = pages.filter((p): p is number => p !== null);
    chunks.push({
      ord: chunks.length,
      kind,
      heading,
      content,
      pageStart: ps.length ? Math.min(...ps) : null,
      pageEnd: ps.length ? Math.max(...ps) : null,
    });
  };

  const flushText = (keepOverlap: boolean) => {
    if (!buf.length) return;
    push("text", buf.map((b) => b.text).join(" "), buf.map((b) => b.page));
    if (!keepOverlap) {
      buf = [];
      return;
    }
    const carry: typeof buf = [];
    let t = 0;
    for (let i = buf.length - 1; i >= 0 && t + tokens(buf[i].text) <= overlapTokens; i--) {
      carry.unshift(buf[i]);
      t += tokens(buf[i].text);
    }
    buf = carry;
  };
  const bufTokens = () => buf.reduce((s, b) => s + tokens(b.text) + 1, 0);

  for (const block of blocks) {
    if (block.kind === "heading") {
      flushText(false);
      heading = block.text.slice(0, 200);
      continue;
    }
    if (block.kind === "table") {
      flushText(false);
      if (!block.rows.length) continue;
      const [header, ...rows] = block.rows;
      const md = tableToMarkdown(block.rows);
      if (tokens(md) <= maxTokens * 1.5 || rows.length <= 1) {
        push("table", md, [block.page]);
      } else {
        let part: string[][] = [];
        for (const row of rows) {
          if (part.length && tokens(tableToMarkdown([header, ...part, row])) > maxTokens) {
            push("table", tableToMarkdown([header, ...part]), [block.page]);
            part = [];
          }
          part.push(row);
        }
        if (part.length) push("table", tableToMarkdown([header, ...part]), [block.page]);
      }
      continue;
    }
    for (const sentence of splitSentences(block.text)) {
      if (buf.length && bufTokens() + tokens(sentence) > maxTokens) flushText(true);
      buf.push({ text: sentence, page: block.page });
    }
  }
  flushText(false);
  return chunks.filter((c) => c.content.trim().length > 0);
}

import mammoth from "mammoth";
import type { Block, ParsedDocument } from "./types.js";

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };
const decode = (s: string) => s.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m) => ENTITIES[m] ?? m);
const stripTags = (s: string) => decode(s.replace(/<br\s*\/?>/g, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

/** DOCX -> HTML via mammoth (keeps real tables and headings), then into blocks. DOCX has no fixed pages. */
export async function parseDocx(buffer: Buffer): Promise<ParsedDocument> {
  const { value: html } = await mammoth.convertToHtml({ buffer });
  const blocks: Block[] = [];
  const re = /<table>([\s\S]*?)<\/table>|<(h[1-6]|p|li)[^>]*>([\s\S]*?)<\/\2>/g;
  for (const m of html.matchAll(re)) {
    if (m[1] !== undefined) {
      const rows = [...m[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((r) =>
        [...r[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((c) => stripTags(c[1])),
      );
      if (rows.length) blocks.push({ kind: "table", page: null, rows });
      continue;
    }
    const text = stripTags(m[3]);
    if (!text) continue;
    blocks.push({ kind: m[2].startsWith("h") ? "heading" : "text", page: null, text: m[2] === "li" ? `• ${text}` : text });
  }
  return { pages: null, pagesWithoutText: 0, blocks };
}

/** Plain text / Markdown: paragraphs split on blank lines, markdown headings and pipe tables recognised. */
export function parseText(text: string): ParsedDocument {
  const blocks: Block[] = [];
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ kind: "text", page: null, text: para.join(" ").replace(/\s+/g, " ").trim() });
    para = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (/^\|.*\|$/.test(line)) {
      flush();
      const rows: string[][] = [];
      while (i < lines.length && /^\|.*\|$/.test(lines[i].trim())) {
        const row = lines[i].trim().slice(1, -1).split("|").map((c) => c.trim());
        if (!row.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(row);
        i++;
      }
      i--;
      blocks.push({ kind: "table", page: null, rows });
    } else if (/^#{1,6}\s/.test(line)) {
      flush();
      blocks.push({ kind: "heading", page: null, text: line.replace(/^#+\s*/, "") });
    } else if (!line) {
      flush();
    } else {
      para.push(line);
    }
  }
  flush();
  return { pages: null, pagesWithoutText: 0, blocks };
}

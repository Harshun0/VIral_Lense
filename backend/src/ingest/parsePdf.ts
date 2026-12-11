import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { Block, ParsedDocument } from "./types.js";

interface Item {
  str: string;
  x: number;
  y: number;
  w: number;
  size: number;
}
interface Cell {
  text: string;
  x: number;
}
interface Line {
  y: number;
  size: number;
  cells: Cell[];
}

/** Group text items into visual lines, and split each line into cells wherever there is a wide horizontal gap. */
function toLines(items: Item[]): Line[] {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: { y: number; items: Item[] }[] = [];
  for (const it of sorted) {
    const tol = Math.max(2, it.size * 0.4);
    const line = lines.find((l) => Math.abs(l.y - it.y) <= tol);
    if (line) line.items.push(it);
    else lines.push({ y: it.y, items: [it] });
  }
  lines.sort((a, b) => b.y - a.y);

  return lines.map(({ y, items: lineItems }) => {
    lineItems.sort((a, b) => a.x - b.x);
    const size = Math.max(...lineItems.map((i) => i.size));
    const cells: Cell[] = [];
    let cur: Cell | null = null;
    let curEnd = 0;
    for (const it of lineItems) {
      const gap = it.x - curEnd;
      if (!cur || gap > size * 1.6) {
        cur = { text: it.str, x: it.x };
        cells.push(cur);
      } else {
        cur.text += (gap > size * 0.15 && !cur.text.endsWith(" ") && !it.str.startsWith(" ") ? " " : "") + it.str;
      }
      curEnd = it.x + it.w;
    }
    return { y, size, cells: cells.map((c) => ({ ...c, text: c.text.replace(/\s+/g, " ").trim() })).filter((c) => c.text) };
  }).filter((l) => l.cells.length > 0);
}

/** Map cells of a table region onto shared column anchors so values stay under their headers. */
function alignTable(lines: Line[]): string[][] {
  const xs = lines.flatMap((l) => l.cells.map((c) => c.x)).sort((a, b) => a - b);
  const anchors: number[] = [];
  for (const x of xs) {
    if (!anchors.length || x - anchors[anchors.length - 1] > 12) anchors.push(x);
  }
  return lines.map((l) => {
    const row = new Array<string>(anchors.length).fill("");
    for (const c of l.cells) {
      let best = 0;
      for (let i = 1; i < anchors.length; i++) if (Math.abs(anchors[i] - c.x) < Math.abs(anchors[best] - c.x)) best = i;
      row[best] = row[best] ? `${row[best]} ${c.text}` : c.text;
    }
    return row;
  });
}

const lineText = (l: Line) => l.cells.map((c) => c.text).join(" ");
const normalizeRepeat = (s: string) => s.toLowerCase().replace(/\d+/g, "#").replace(/\s+/g, " ").trim();

export async function parsePdf(data: Uint8Array): Promise<ParsedDocument> {
  const task = getDocument({ data, useSystemFonts: true });
  const pdf = await task.promise;
  const numPages = pdf.numPages;
  const pageLines: Line[][] = [];
  let pagesWithoutText = 0;

  for (let p = 1; p <= numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const items: Item[] = [];
    for (const raw of content.items) {
      if (!("str" in raw) || !raw.str.trim()) continue;
      const [a, b, , , x, y] = raw.transform as number[];
      items.push({ str: raw.str, x, y, w: raw.width, size: Math.hypot(a, b) || raw.height || 10 });
    }
    if (items.length === 0) pagesWithoutText++;
    pageLines.push(toLines(items));
    page.cleanup();
  }
  await task.destroy();

  // Running headers/footers: first/last two lines that repeat on at least half the pages.
  const repeated = new Set<string>();
  if (pageLines.length >= 3) {
    const counts = new Map<string, number>();
    for (const lines of pageLines) {
      const edge = new Set([...lines.slice(0, 2), ...lines.slice(-2)].map((l) => normalizeRepeat(lineText(l))));
      for (const t of edge) counts.set(t, (counts.get(t) ?? 0) + 1);
    }
    for (const [t, n] of counts) if (t && n >= Math.ceil(pageLines.length / 2)) repeated.add(t);
  }

  const sizes = pageLines.flat().map((l) => l.size).sort((a, b) => a - b);
  const bodySize = sizes[Math.floor(sizes.length / 2)] ?? 10;

  const blocks: Block[] = [];
  pageLines.forEach((rawLines, idx) => {
    const page = idx + 1;
    const lines = rawLines.filter((l, i) => {
      const edge = i < 2 || i >= rawLines.length - 2;
      return !(edge && repeated.has(normalizeRepeat(lineText(l))));
    });

    let i = 0;
    let para: string[] = [];
    let prevY: number | null = null;
    const flush = () => {
      if (para.length) blocks.push({ kind: "text", page, text: para.join(" ").replace(/\s+/g, " ").trim() });
      para = [];
    };

    while (i < lines.length) {
      // A table is 2+ consecutive lines that each split into 2+ cells.
      let j = i;
      // Short cells distinguish a table from two-column prose, whose "cells" are long text runs.
      const tableLike = (l: Line) => l.cells.length >= 2 && l.cells.every((c) => c.text.length <= 80);
      while (j < lines.length && tableLike(lines[j])) j++;
      if (j - i >= 2) {
        flush();
        blocks.push({ kind: "table", page, rows: alignTable(lines.slice(i, j)) });
        i = j;
        prevY = null;
        continue;
      }

      const l = lines[i];
      const text = lineText(l);
      const isHeading = l.size >= bodySize * 1.2 && text.length < 120;
      if (isHeading) {
        flush();
        blocks.push({ kind: "heading", page, text });
      } else {
        // A large vertical gap starts a new paragraph.
        if (prevY !== null && prevY - l.y > l.size * 1.9) flush();
        para.push(text);
      }
      prevY = l.y;
      i++;
    }
    flush();
  });

  return { pages: numPages, pagesWithoutText, blocks };
}

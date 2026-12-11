"use client";

import { Fragment, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Minimal markdown renderer for answers and source snippets: paragraphs, bullet/numbered lists,
 * pipe tables, **bold**, `code`, and [n] citation chips. It builds React elements only (never
 * innerHTML), so HTML or scripts inside a document can't execute in the page.
 */
export function Markdown({ text, onCite, activeCite, className }: { text: string; onCite?: (n: number) => void; activeCite?: number | null; className?: string }) {
  const lines = text.replace(/\r/g, "").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  const inline = (s: string, key: string) => renderInline(s, key, onCite, activeCite);

  while (i < lines.length) {
    const line = lines[i];
    if (/^\s*\|.*\|\s*$/.test(line)) {
      const rows: string[][] = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) {
        const cells = lines[i].trim().slice(1, -1).split("|").map((c) => c.trim());
        if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(cells);
        i++;
      }
      const [head, ...body] = rows;
      blocks.push(
        <div key={`t${i}`} className="md-table my-2 overflow-x-auto">
          <table>
            {head && <thead><tr>{head.map((c, j) => <th key={j}>{inline(c, `h${i}-${j}`)}</th>)}</tr></thead>}
            <tbody>{body.map((r, ri) => <tr key={ri}>{r.map((c, j) => <td key={j}>{inline(c, `c${i}-${ri}-${j}`)}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
      continue;
    }
    if (/^\s*([-*•]|\d+[.)])\s+/.test(line)) {
      const ordered = /^\s*\d+[.)]/.test(line);
      const items: string[] = [];
      while (i < lines.length && /^\s*([-*•]|\d+[.)])\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*([-*•]|\d+[.)])\s+/, ""));
        i++;
      }
      const List = ordered ? "ol" : "ul";
      blocks.push(
        <List key={`l${i}`} className={cn("my-2 space-y-1 pl-5", ordered ? "list-decimal" : "list-disc", "marker:text-zinc-600")}>
          {items.map((it, j) => <li key={j}>{inline(it, `li${i}-${j}`)}</li>)}
        </List>,
      );
      continue;
    }
    if (/^#{1,6}\s/.test(line)) {
      blocks.push(<p key={`h${i}`} className="mt-3 font-semibold text-white">{inline(line.replace(/^#+\s*/, ""), `hh${i}`)}</p>);
      i++;
      continue;
    }
    if (!line.trim()) {
      i++;
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^\s*(\||[-*•]\s|\d+[.)]\s|#{1,6}\s)/.test(lines[i])) {
      para.push(lines[i]);
      i++;
    }
    blocks.push(<p key={`p${i}`} className="my-1.5">{inline(para.join(" "), `p${i}`)}</p>);
  }
  return <div className={cn("leading-relaxed [&>*:first-child]:mt-0", className)}>{blocks}</div>;
}

function renderInline(s: string, key: string, onCite?: (n: number) => void, active?: number | null): ReactNode {
  const parts = s.split(/(\*\*[^*]+\*\*|`[^`]+`|\[\d+\])/g);
  return parts.map((p, j) => {
    const k = `${key}-${j}`;
    if (/^\*\*[^*]+\*\*$/.test(p)) return <strong key={k} className="font-semibold text-white">{p.slice(2, -2)}</strong>;
    if (/^`[^`]+`$/.test(p)) return <code key={k} className="rounded bg-white/10 px-1 py-0.5 font-mono text-[0.85em]">{p.slice(1, -1)}</code>;
    const m = /^\[(\d+)\]$/.exec(p);
    if (m && onCite) {
      const n = Number(m[1]);
      return (
        <button
          key={k}
          onClick={() => onCite(n)}
          className={cn(
            "mx-0.5 inline-flex h-[18px] min-w-[18px] -translate-y-px items-center justify-center rounded-md px-1 align-middle font-mono text-[10px] font-medium ring-1 transition",
            active === n ? "bg-violet text-white ring-violet shadow-[0_0_14px_rgba(124,92,255,0.8)]" : "bg-violet/15 text-violet-200 ring-violet/35 hover:bg-violet/30",
          )}
          aria-label={`Source ${n}`}
        >
          {n}
        </button>
      );
    }
    return <Fragment key={k}>{p}</Fragment>;
  });
}

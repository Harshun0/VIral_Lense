"use client";

import { motion } from "motion/react";
import { ExternalLink, FileSearch, History, Table2, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { api } from "@/lib/api";
import type { Citation } from "@/lib/types";
import { Badge } from "@/components/ui";
import { Markdown } from "./Markdown";
import { useDocuments } from "./documents-store";
import { cn, fileKind, pageLabel } from "@/lib/utils";

export function SourcesPanel({ citations, active, onSelect, onClose }: { citations: Citation[]; active: number | null; onSelect: (n: number) => void; onClose?: () => void }) {
  const refs = useRef<Map<number, HTMLDivElement>>(new Map());
  const { documents } = useDocuments();

  useEffect(() => {
    if (active) refs.current.get(active)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [active]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-white/5 px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold text-white">Sources</h2>
          <p className="text-xs text-zinc-500">{citations.length ? `${citations.length} passage${citations.length > 1 ? "s" : ""} behind this answer` : "Click a citation to see its source"}</p>
        </div>
        {onClose && (
          <button onClick={onClose} className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/5 hover:text-white" aria-label="Close sources">
            <X className="size-4" />
          </button>
        )}
      </div>
      <div className="scrollbar-thin flex-1 space-y-3 overflow-y-auto p-4">
        {citations.length === 0 && (
          <div className="flex flex-col items-center px-4 py-16 text-center text-sm text-zinc-500">
            <FileSearch className="mb-3 size-8 text-zinc-700" />
            Answers show their sources here: the document, version, page and the exact passage.
          </div>
        )}
        {citations.map((c) => {
          const doc = documents.find((d) => d.id === c.documentId);
          const stillCurrent = doc?.current?.id === c.versionId;
          const page = pageLabel(c.pageStart, c.pageEnd);
          return (
            <motion.div
              key={c.n}
              ref={(el) => {
                if (el) refs.current.set(c.n, el);
              }}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: c.n * 0.04 }}
              onClick={() => onSelect(c.n)}
              className={cn(
                "cursor-pointer rounded-2xl border p-4 transition",
                active === c.n ? "border-violet/50 bg-violet/[0.07] shadow-[0_0_30px_-12px_rgba(124,92,255,0.9)]" : "border-white/8 bg-white/[0.02] hover:border-white/15",
              )}
            >
              <div className="flex items-start gap-2.5">
                <span className={cn("grid size-6 shrink-0 place-items-center rounded-md font-mono text-[11px]", active === c.n ? "bg-violet text-white" : "bg-white/10 text-zinc-300")}>{c.n}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white">{c.documentName}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500">
                    <Badge tone="violet">v{c.version}</Badge>
                    {page && <Badge>{page}</Badge>}
                    {c.kind === "table" && <Badge tone="cyan"><Table2 className="size-3" /> Table</Badge>}
                    {doc && !stillCurrent && <Badge tone="amber"><History className="size-3" /> Replaced since</Badge>}
                  </div>
                  {c.heading && <p className="mt-1.5 truncate text-xs text-zinc-400">§ {c.heading}</p>}
                </div>
              </div>
              <div className="mt-3 max-h-64 overflow-y-auto rounded-xl border border-white/5 bg-black/25 p-3 text-xs text-zinc-300 scrollbar-thin">
                <Markdown text={c.snippet} />
              </div>
              {stillCurrent && fileKind(c.documentName) === "pdf" && (
                <a href={api.fileUrl(c.documentId, c.pageStart)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-violet-300 hover:text-violet-200">
                  <ExternalLink className="size-3.5" /> Open {page ?? "document"}
                </a>
              )}
              {stillCurrent && fileKind(c.documentName) !== "pdf" && (
                <a href={api.fileUrl(c.documentId)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-violet-300 hover:text-violet-200">
                  <ExternalLink className="size-3.5" /> Open original
                </a>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

"use client";

import { motion } from "motion/react";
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
      <div className="flex items-center justify-between border-b-[1.5px] border-ink px-5 py-3">
        <div>
          <p className="label">[Sources]</p>
          <p className="label !text-[10px] opacity-70">{citations.length ? `${String(citations.length).padStart(2, "0")} passage${citations.length > 1 ? "s" : ""} behind this answer` : "Click a citation to see its source"}</p>
        </div>
        {onClose && <button onClick={onClose} className="label hover:underline" aria-label="Close sources">Close ✕</button>}
      </div>
      <div className="scrollbar-thin flex-1 overflow-y-auto px-5">
        {citations.length === 0 && <p className="py-10 text-sm leading-relaxed">Answers show their sources here: the document, version, page and the exact passage.</p>}
        {citations.map((c) => {
          const doc = documents.find((d) => d.id === c.documentId);
          const stillCurrent = doc?.current?.id === c.versionId;
          const page = pageLabel(c.pageStart, c.pageEnd);
          const isActive = active === c.n;
          return (
            <motion.div
              key={c.n}
              ref={(el) => {
                if (el) refs.current.set(c.n, el);
              }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: c.n * 0.05 }}
              onClick={() => onSelect(c.n)}
              className={cn("-mx-5 cursor-pointer border-b border-ink px-5 py-5 transition-colors", isActive ? "bg-ink text-paper" : "hover:bg-paper-2")}
            >
              <div className="flex items-baseline gap-3">
                <span className="label !text-[11px]">{"//"} {String(c.n).padStart(2, "0")}</span>
                <p className="min-w-0 flex-1 break-all text-sm font-bold uppercase">{c.documentName}</p>
              </div>
              <div className="mt-2 flex flex-wrap gap-1 pl-11">
                <Badge className={cn(isActive && "border-paper")}>v{c.version}</Badge>
                {page && <Badge className={cn(isActive && "border-paper")}>{page}</Badge>}
                {c.kind === "table" && <Badge className={cn(isActive && "border-paper")}>Table</Badge>}
                {doc && !stillCurrent && <Badge tone="dashed">Replaced since</Badge>}
              </div>
              {c.heading && <p className="label mt-2 pl-11 !text-[10px] opacity-80">§ {c.heading}</p>}
              <div className={cn("scrollbar-thin mt-3 max-h-64 overflow-y-auto border-l-2 pl-3 text-xs leading-relaxed", isActive ? "border-paper [&_.md-table_td]:border-paper/40 [&_.md-table_th]:border-paper" : "border-ink")}>
                <Markdown text={c.snippet} />
              </div>
              {stillCurrent && (
                <a href={api.fileUrl(c.documentId, fileKind(c.documentName) === "pdf" ? c.pageStart : null)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="label mt-3 inline-block pl-11 !text-[11px] underline underline-offset-4 hover:no-underline">
                  {fileKind(c.documentName) === "pdf" ? `Open ${page ?? "document"} ↗` : "Open original ↗"}
                </a>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

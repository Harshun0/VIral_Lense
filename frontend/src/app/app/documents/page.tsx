"use client";

import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useDocuments } from "@/components/app/documents-store";
import { UploadZone } from "@/components/app/UploadZone";
import { DocumentDrawer } from "@/components/app/DocumentDrawer";
import { FileIcon, StatusBadge, statusNote } from "@/components/app/doc-bits";
import { Badge, Button, EmptyState, inputClass, Loading } from "@/components/ui";
import { cn, timeAgo } from "@/lib/utils";
import type { DocumentSummary } from "@/lib/types";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "ready", label: "Ready" },
  { key: "busy", label: "Processing" },
  { key: "failed", label: "Needs attention" },
] as const;

function matches(d: DocumentSummary, f: (typeof FILTERS)[number]["key"]) {
  if (f === "all") return true;
  if (f === "ready") return d.status === "ready";
  if (f === "busy") return d.status === "processing" || d.status === "updating";
  return d.status === "failed" || d.status === "update_failed";
}

export default function DocumentsPage() {
  const { documents, loading, error, refresh } = useDocuments();
  const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");
  const [view, setView] = useState<"list" | "grid">("list");

  const shown = useMemo(() => documents.filter((d) => matches(d, filter) && d.name.toLowerCase().includes(q.toLowerCase())), [documents, filter, q]);
  const ready = documents.filter((d) => d.current).length;
  const pages = documents.reduce((s, d) => s + (d.current?.pages ?? 0), 0);

  return (
    <div className="scrollbar-thin h-full overflow-y-auto">
      <div className="px-5 py-8 sm:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="label">[Workspace]</p>
            <h1 className="display mt-1 text-5xl sm:text-6xl">Documents</h1>
          </div>
          <div className="label flex gap-6 !text-[11px]">
            <span>{String(documents.length).padStart(2, "0")} files</span>
            <span>{String(ready).padStart(2, "0")} searchable</span>
            <span>{pages} pages</span>
          </div>
        </div>

        <div className="mt-8">
          <UploadZone compact={documents.length > 0} />
        </div>

        <div className="mt-10 flex flex-wrap items-end gap-x-6 gap-y-3 border-b-[1.5px] border-ink pb-3">
          <input className={cn(inputClass, "h-9 min-w-[180px] flex-1 border-b-0 text-sm")} placeholder="Search documents…" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="flex flex-wrap gap-1">
            {FILTERS.map((f) => (
              <button key={f.key} onClick={() => setFilter(f.key)} className={cn("label border border-ink px-2.5 py-1 !text-[11px]", filter === f.key ? "bg-ink text-paper" : "hover:bg-paper-2")}>
                {f.label}
              </button>
            ))}
          </div>
          <div className="hidden gap-1 sm:flex">
            {(["list", "grid"] as const).map((v) => (
              <button key={v} onClick={() => setView(v)} className={cn("label border border-ink px-2.5 py-1 !text-[11px]", view === v ? "bg-ink text-paper" : "hover:bg-paper-2")}>
                {v}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4">
          {loading ? (
            <Loading className="py-10" text="Loading documents" />
          ) : error ? (
            <div className="flex items-center gap-4 bg-ink p-4 text-sm text-paper">
              [!] {error} <Button size="sm" className="border-paper text-paper" onClick={refresh}>Retry</Button>
            </div>
          ) : documents.length === 0 ? (
            <EmptyState title="Nothing here yet" text="Upload a contract, policy or report above. You can ask questions about it a few seconds later." />
          ) : shown.length === 0 ? (
            <p className="label py-10">No documents match.</p>
          ) : view === "list" ? (
            <div>
              <div className="label hidden grid-cols-[48px_1fr_110px_90px_160px_110px] gap-4 border-b border-ink py-2 !text-[10px] opacity-70 lg:grid">
                <span>Type</span><span>Name</span><span>Version</span><span>Pages</span><span>Status</span><span>Updated</span>
              </div>
              {shown.map((d, i) => (
                <motion.button
                  key={d.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: Math.min(i * 0.03, 0.3) }}
                  onClick={() => setOpen(d.id)}
                  className="group grid w-full grid-cols-[40px_1fr] items-center gap-x-4 gap-y-2 border-b border-ink py-3 text-left transition-colors hover:bg-ink hover:text-paper lg:grid-cols-[48px_1fr_110px_90px_160px_110px]"
                >
                  <FileIcon name={d.name} className="group-hover:border-paper" />
                  <div className="min-w-0">
                    <p className="truncate font-bold">{d.name}</p>
                    <p className="truncate text-xs opacity-80">{statusNote(d) ?? d.current?.summary ?? ""}</p>
                  </div>
                  <span className="label col-start-2 !text-[11px] lg:col-start-auto">{"//"} v{d.current?.version ?? d.latest.version}{d.current && d.current.tableCount > 0 ? ` — ${d.current.tableCount} tbl` : ""}</span>
                  <span className="label hidden !text-[11px] lg:block">{d.current?.pages ?? "—"}</span>
                  <span className="col-start-2 flex flex-wrap gap-1 lg:col-start-auto">
                    <StatusBadge doc={d} />
                    {d.current?.injectionWarning && <Badge tone="solid">Check source</Badge>}
                  </span>
                  <span className="label hidden !text-[11px] lg:block">{timeAgo(d.updatedAt)}</span>
                </motion.button>
              ))}
            </div>
          ) : (
            <div className="grid gap-4 pt-2 sm:grid-cols-2 xl:grid-cols-3">
              {shown.map((d) => (
                <button key={d.id} onClick={() => setOpen(d.id)} className="group flex flex-col border-[1.5px] border-ink p-5 text-left transition-colors hover:bg-ink hover:text-paper">
                  <div className="flex items-start justify-between gap-3">
                    <FileIcon name={d.name} className="group-hover:border-paper" />
                    <span className="label !text-[11px]">{"//"} v{d.current?.version ?? d.latest.version}</span>
                  </div>
                  <p className="display mt-5 line-clamp-2 break-all text-xl">{d.name.replace(/\.[^.]+$/, "")}</p>
                  <p className="mt-2 line-clamp-2 min-h-[2.5rem] text-xs opacity-80">{statusNote(d) ?? d.current?.summary ?? ""}</p>
                  <div className="mt-4 flex flex-wrap gap-1">
                    <StatusBadge doc={d} />
                    {d.current?.injectionWarning && <Badge tone="solid">Check source</Badge>}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <DocumentDrawer id={open} onClose={() => setOpen(null)} />
    </div>
  );
}

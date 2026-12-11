"use client";

import { motion } from "motion/react";
import { FolderOpen, LayoutGrid, List, Search, ShieldAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { useDocuments } from "@/components/app/documents-store";
import { UploadZone } from "@/components/app/UploadZone";
import { DocumentDrawer } from "@/components/app/DocumentDrawer";
import { FileIcon, StatusBadge, statusNote } from "@/components/app/doc-bits";
import { Badge, Button, EmptyState, inputClass, Skeleton } from "@/components/ui";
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
  const [view, setView] = useState<"grid" | "list">("grid");

  const shown = useMemo(() => documents.filter((d) => matches(d, filter) && d.name.toLowerCase().includes(q.toLowerCase())), [documents, filter, q]);
  const ready = documents.filter((d) => d.current).length;
  const pages = documents.reduce((s, d) => s + (d.current?.pages ?? 0), 0);

  return (
    <div className="scrollbar-thin h-full overflow-y-auto">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">Documents</h1>
            <p className="mt-1 text-sm text-zinc-500">
              {documents.length} document{documents.length === 1 ? "" : "s"} · {ready} searchable{pages ? ` · ${pages} pages` : ""}
            </p>
          </div>
        </div>

        <div className="mt-6">
          <UploadZone compact={documents.length > 0} />
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-500" />
            <input className={cn(inputClass, "h-10 pl-9")} placeholder="Search documents" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="flex rounded-xl border border-white/10 bg-white/[0.02] p-1">
            {FILTERS.map((f) => (
              <button key={f.key} onClick={() => setFilter(f.key)} className={cn("relative rounded-lg px-3 py-1.5 text-xs transition", filter === f.key ? "text-white" : "text-zinc-500 hover:text-zinc-200")}>
                {filter === f.key && <motion.span layoutId="filter" className="absolute inset-0 rounded-lg bg-white/[0.08]" />}
                <span className="relative">{f.label}</span>
              </button>
            ))}
          </div>
          <div className="hidden rounded-xl border border-white/10 bg-white/[0.02] p-1 sm:flex">
            {(["grid", "list"] as const).map((v) => (
              <button key={v} onClick={() => setView(v)} aria-label={`${v} view`} className={cn("rounded-lg p-1.5", view === v ? "bg-white/[0.08] text-white" : "text-zinc-500")}>
                {v === "grid" ? <LayoutGrid className="size-4" /> : <List className="size-4" />}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5">
          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-40 rounded-2xl" />)}</div>
          ) : error ? (
            <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-6 text-center text-sm text-red-200">
              {error} <Button size="sm" variant="outline" className="ml-3" onClick={refresh}>Retry</Button>
            </div>
          ) : documents.length === 0 ? (
            <EmptyState icon={<FolderOpen className="size-6" />} title="No documents yet" text="Upload a contract, policy or report above. You'll be able to ask questions about it in a few seconds." />
          ) : shown.length === 0 ? (
            <p className="py-12 text-center text-sm text-zinc-500">No documents match.</p>
          ) : (
            <motion.div layout className={cn(view === "grid" ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3" : "space-y-2")}>
              {shown.map((d, i) => (
                <motion.button
                  layout
                  key={d.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i * 0.03, 0.3) }}
                  onClick={() => setOpen(d.id)}
                  className={cn(
                    "glass group relative w-full overflow-hidden rounded-2xl text-left transition duration-200 hover:-translate-y-0.5 hover:border-white/20",
                    view === "grid" ? "p-5" : "flex items-center gap-4 px-4 py-3",
                  )}
                >
                  {(d.status === "processing" || d.status === "updating") && (
                    <div className="absolute inset-x-0 top-0 h-0.5 bg-[linear-gradient(90deg,transparent,#22d3ee,#7c5cff,transparent)] bg-[length:200%_100%] animate-shimmer" />
                  )}
                  <div className={cn("flex items-start gap-3", view === "list" && "min-w-0 flex-1 items-center")}>
                    <FileIcon name={d.name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-white">{d.name}</p>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {d.current ? `v${d.current.version}` : `v${d.latest.version}`}
                        {d.current?.pages ? ` · ${d.current.pages} pages` : ""} · {timeAgo(d.updatedAt)}
                      </p>
                    </div>
                  </div>
                  {view === "grid" && (
                    <>
                      <p className="mt-4 line-clamp-2 min-h-[2.5rem] text-xs leading-relaxed text-zinc-400">{statusNote(d) ?? d.current?.summary ?? ""}</p>
                      <div className="mt-4 flex flex-wrap items-center gap-1.5">
                        <StatusBadge doc={d} />
                        {d.current && d.current.tableCount > 0 && <Badge>{d.current.tableCount} table{d.current.tableCount > 1 ? "s" : ""}</Badge>}
                        {d.current?.injectionWarning && <Badge tone="amber"><ShieldAlert className="size-3" /> Check source</Badge>}
                      </div>
                    </>
                  )}
                  {view === "list" && <StatusBadge doc={d} />}
                </motion.button>
              ))}
            </motion.div>
          )}
        </div>
      </div>
      <DocumentDrawer id={open} onClose={() => setOpen(null)} />
    </div>
  );
}

"use client";

import { AlertTriangle, CheckCircle2, FileText, FileType2, Loader2, RefreshCw, XCircle } from "lucide-react";
import type { DocumentSummary } from "@/lib/types";
import { Badge } from "@/components/ui";
import { cn, fileKind } from "@/lib/utils";

export function FileIcon({ name, className }: { name: string; className?: string }) {
  const kind = fileKind(name);
  const color = kind === "pdf" ? "text-rose-300 bg-rose-500/10 ring-rose-500/20" : kind === "docx" ? "text-sky-300 bg-sky-500/10 ring-sky-500/20" : "text-zinc-300 bg-white/5 ring-white/10";
  const Icon = kind === "docx" ? FileType2 : FileText;
  return (
    <span className={cn("relative grid size-10 shrink-0 place-items-center rounded-xl ring-1", color, className)}>
      <Icon className="size-5" />
      <span className="absolute -bottom-1.5 rounded bg-ink-950 px-1 font-mono text-[8px] uppercase tracking-wide ring-1 ring-white/10">{kind}</span>
    </span>
  );
}

export function StatusBadge({ doc }: { doc: DocumentSummary }) {
  switch (doc.status) {
    case "ready":
      return <Badge tone="green"><CheckCircle2 className="size-3" /> Ready</Badge>;
    case "processing":
      return <Badge tone="cyan"><Loader2 className="size-3 animate-spin" /> Processing</Badge>;
    case "updating":
      return <Badge tone="amber"><RefreshCw className="size-3 animate-spin" /> Updating to v{doc.latest.version}</Badge>;
    case "update_failed":
      return <Badge tone="amber"><AlertTriangle className="size-3" /> v{doc.latest.version} failed</Badge>;
    case "failed":
      return <Badge tone="red"><XCircle className="size-3" /> Failed</Badge>;
  }
}

/** One-line explanation of what the user can rely on right now. */
export function statusNote(doc: DocumentSummary): string | null {
  if (doc.status === "processing") return "Reading pages, tables and text…";
  if (doc.status === "updating") return `Not searchable until v${doc.latest.version} is ready, so no answer comes from the old version.`;
  if (doc.status === "update_failed") return `${doc.latest.error ?? "The new version failed."} Answers still use v${doc.current?.version}.`;
  if (doc.status === "failed") return doc.latest.error ?? "Processing failed.";
  return null;
}

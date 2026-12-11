"use client";

import type { DocumentSummary } from "@/lib/types";
import { Badge } from "@/components/ui";
import { cn, fileKind } from "@/lib/utils";

export function FileIcon({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn("grid h-10 w-9 shrink-0 place-items-center border-[1.5px] border-ink font-mono text-[9px] font-bold uppercase", className)}>
      {fileKind(name)}
    </span>
  );
}

export function StatusBadge({ doc }: { doc: DocumentSummary }) {
  switch (doc.status) {
    case "ready":
      return <Badge tone="olive">● Ready</Badge>;
    case "processing":
      return <Badge tone="dashed">Reading <span className="animate-caret">▮</span></Badge>;
    case "updating":
      return <Badge tone="dashed">Updating to v{doc.latest.version} <span className="animate-caret">▮</span></Badge>;
    case "update_failed":
      return <Badge>v{doc.latest.version} failed</Badge>;
    case "failed":
      return <Badge tone="solid">Failed</Badge>;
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

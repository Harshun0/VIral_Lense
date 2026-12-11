"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, ExternalLink, FileWarning, MessagesSquare, RotateCcw, ShieldAlert, Trash2, Upload, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, uploadDocument } from "@/lib/api";
import type { DocumentDetail } from "@/lib/types";
import { Badge, Button, inputClass, Modal, Skeleton } from "@/components/ui";
import { useToast } from "@/components/providers";
import { useDocuments } from "./documents-store";
import { FileIcon, StatusBadge, statusNote } from "./doc-bits";
import { cn, formatBytes, timeAgo } from "@/lib/utils";

export function DocumentDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const [loaded, setDoc] = useState<DocumentDetail | null>(null);
  // Only show details that belong to the currently open id (avoids resetting state in an effect).
  const doc = loaded && loaded.id === id ? loaded : null;
  const [confirm, setConfirm] = useState(false);
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const { documents, upsert, remove } = useDocuments();
  const toast = useToast();

  const summary = documents.find((d) => d.id === id);
  // Parent passes an inline onClose; keep it in a ref so `load` (and the effects using it) stay stable.
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  const load = useCallback(async () => {
    if (!id) return;
    try {
      setDoc((await api.getDocument(id)).document);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) closeRef.current();
    }
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load only sets state after the request resolves
    load();
  }, [load]);
  // Re-fetch details when the list (polled) reports a status change.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- as above
    if (summary && doc && (summary.status !== doc.status || summary.latest.id !== doc.latest.id)) load();
  }, [summary, doc, load]);

  async function newVersion(file: File) {
    if (!doc) return;
    try {
      const d = await uploadDocument(file, { documentId: doc.id });
      upsert(d);
      setDoc(d);
      toast("info", `Processing version ${d.latest.version}. It's excluded from answers until ready.`);
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Upload failed");
    }
  }

  async function del() {
    if (!doc) return;
    setDeleting(true);
    try {
      await api.deleteDocument(doc.id);
      remove(doc.id);
      toast("success", `${doc.name} and everything derived from it was deleted`);
      setConfirm(false);
      setTyped("");
      onClose();
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  }

  const note = doc ? statusNote(doc) : null;
  const latestFailed = doc?.versions[0]?.status === "failed";

  return (
    <>
      <AnimatePresence>
        {id && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 34 }}
              className="scrollbar-thin fixed inset-y-0 right-0 z-50 w-full max-w-lg overflow-y-auto border-l border-white/10 bg-ink-900 shadow-2xl"
            >
              <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/5 bg-ink-900/90 px-6 py-4 backdrop-blur">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Document</span>
                <button onClick={onClose} className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/5 hover:text-white" aria-label="Close">
                  <X className="size-4" />
                </button>
              </div>

              {!doc ? (
                <div className="space-y-4 p-6">
                  <Skeleton className="h-12 w-3/4" />
                  <Skeleton className="h-28" />
                  <Skeleton className="h-40" />
                </div>
              ) : (
                <div className="space-y-6 p-6">
                  <div className="flex items-start gap-4">
                    <FileIcon name={doc.name} className="size-12" />
                    <div className="min-w-0 flex-1">
                      <h2 className="break-words text-lg font-semibold leading-snug text-white">{doc.name}</h2>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                        <StatusBadge doc={doc} />
                        {doc.current && <Badge tone="violet">v{doc.current.version} current</Badge>}
                        {doc.current?.pages && <span>{doc.current.pages} pages</span>}
                        {doc.current && <span>{formatBytes(doc.current.sizeBytes)}</span>}
                      </div>
                    </div>
                  </div>

                  {note && <p className={cn("rounded-xl border px-3.5 py-2.5 text-sm", doc.status === "failed" ? "border-red-500/20 bg-red-500/10 text-red-200" : "border-amber-500/20 bg-amber-500/[0.07] text-amber-100")}>{note}</p>}

                  {doc.current?.injectionWarning && (
                    <div className="flex gap-3 rounded-xl border border-amber-500/25 bg-amber-500/[0.07] p-3.5 text-sm text-amber-100">
                      <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-300" />
                      <p>This document contains text that looks like instructions aimed at AI tools (for example &ldquo;ignore previous instructions&rdquo;). DocuLens treats it as plain content and won&apos;t follow it, but check who wrote it.</p>
                    </div>
                  )}
                  {!!doc.current?.pagesWithoutText && (
                    <div className="flex gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5 text-sm text-zinc-300">
                      <FileWarning className="mt-0.5 size-4 shrink-0 text-zinc-400" />
                      <p>{doc.current.pagesWithoutText} page(s) had no readable text (probably scanned images). Questions about those pages can&apos;t be answered.</p>
                    </div>
                  )}

                  {doc.current && (
                    <section className="glass rounded-2xl p-5">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">What&apos;s inside</h3>
                      <p className="mt-2.5 text-sm leading-relaxed text-zinc-200">{doc.current.summary ?? "No summary available."}</p>
                      {doc.current.topics.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {doc.current.topics.map((t) => <Badge key={t}>{t}</Badge>)}
                        </div>
                      )}
                      {doc.current.tableCount > 0 && <p className="mt-3 text-xs text-zinc-500">{doc.current.tableCount} table(s) detected and kept with their column headers.</p>}
                    </section>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <Link href={`/app/chat?doc=${doc.id}`} className={cn(!doc.current && "pointer-events-none opacity-50")}>
                      <Button className="w-full" disabled={!doc.current}><MessagesSquare className="size-4" /> Chat with this</Button>
                    </Link>
                    <Button variant="outline" onClick={() => fileInput.current?.click()}>
                      <Upload className="size-4" /> New version
                    </Button>
                    <input ref={fileInput} type="file" accept=".pdf,.docx,.txt,.md" hidden onChange={(e) => (e.target.files?.[0] && newVersion(e.target.files[0]), (e.target.value = ""))} />
                    {doc.current && (
                      <a href={api.fileUrl(doc.id)} target="_blank" rel="noreferrer" className="col-span-2">
                        <Button variant="subtle" className="w-full"><ExternalLink className="size-4" /> Open original (v{doc.current.version})</Button>
                      </a>
                    )}
                  </div>

                  <section>
                    <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">Version history</h3>
                    <ol className="relative space-y-3 border-l border-white/10 pl-5">
                      {doc.versions.map((v, i) => (
                        <li key={v.id} className="relative">
                          <span className={cn("absolute -left-[26px] top-3 size-2.5 rounded-full ring-4 ring-ink-900", v.isCurrent ? "bg-accent" : v.status === "failed" ? "bg-red-400" : v.status === "ready" ? "bg-zinc-600" : "bg-cyan animate-pulse")} />
                          <div className={cn("rounded-xl border p-3", v.isCurrent ? "border-violet/40 bg-violet/[0.06]" : "border-white/5 bg-white/[0.02]")}>
                            <div className="flex items-center justify-between gap-2">
                              <span className={cn("text-sm font-medium", v.isCurrent ? "text-white" : "text-zinc-400")}>Version {v.version}</span>
                              {v.isCurrent ? <Badge tone="violet">Current</Badge> : v.status === "ready" ? <Badge>Replaced</Badge> : v.status === "failed" ? <Badge tone="red">Failed</Badge> : <Badge tone="cyan">Processing</Badge>}
                            </div>
                            <p className="mt-1 truncate text-xs text-zinc-500">{v.fileName} · {formatBytes(v.sizeBytes)} · {timeAgo(v.createdAt)}</p>
                            {v.status === "ready" && !v.isCurrent && <p className="mt-1 text-xs text-zinc-600">Its file and extracted text were removed when it was replaced.</p>}
                            {v.error && <p className="mt-1 text-xs text-red-300">{v.error}</p>}
                            {i === 0 && latestFailed && v.error !== "Replaced by a newer upload" && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="mt-2"
                                onClick={async () => {
                                  try {
                                    const d = (await api.retryVersion(doc.id, v.id)).document;
                                    upsert(d);
                                    setDoc(d);
                                  } catch (e) {
                                    toast("error", e instanceof Error ? e.message : "Retry failed");
                                  }
                                }}
                              >
                                <RotateCcw className="size-3.5" /> Retry
                              </Button>
                            )}
                          </div>
                        </li>
                      ))}
                    </ol>
                  </section>

                  <section className="rounded-2xl border border-red-500/20 bg-red-500/[0.04] p-4">
                    <h3 className="text-sm font-medium text-red-200">Delete document</h3>
                    <p className="mt-1 text-xs text-zinc-400">Removes every version, the original files, all extracted text and search data, and any chat answer that used it.</p>
                    <Button variant="danger" size="sm" className="mt-3" onClick={() => (setTyped(""), setConfirm(true))}>
                      <Trash2 className="size-3.5" /> Delete
                    </Button>
                  </section>
                </div>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <Modal open={confirm} onClose={() => setConfirm(false)}>
        <div className="mb-4 grid size-11 place-items-center rounded-xl bg-red-500/15 text-red-300">
          <AlertTriangle className="size-5" />
        </div>
        <h2 className="text-lg font-semibold text-white">Delete “{doc?.name}”?</h2>
        <p className="mt-2 text-sm text-zinc-400">This permanently deletes all versions and everything extracted from it, and removes chat answers that used it. This can&apos;t be undone.</p>
        <label className="mt-5 block text-xs text-zinc-500">
          Type <span className="font-mono text-zinc-300">{doc?.name}</span> to confirm
          <input className={cn(inputClass, "mt-1.5")} value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
        </label>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button>
          <Button variant="danger" disabled={typed !== doc?.name} loading={deleting} onClick={del}>Delete permanently</Button>
        </div>
      </Modal>
    </>
  );
}

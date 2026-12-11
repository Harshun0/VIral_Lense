"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, uploadDocument } from "@/lib/api";
import type { DocumentDetail } from "@/lib/types";
import { Badge, Button, inputClass, Loading, Modal } from "@/components/ui";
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
            <motion.div className="fixed inset-0 z-40 bg-paper/70" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.4, ease: [0.7, 0, 0.2, 1] }}
              className="scrollbar-thin fixed inset-y-0 right-0 z-50 w-full max-w-xl overflow-y-auto border-l-[1.5px] border-ink bg-paper"
            >
              <div className="sticky top-0 z-10 flex items-center justify-between border-b-[1.5px] border-ink bg-paper px-6 py-3">
                <span className="label">[Document]</span>
                <button onClick={onClose} className="label hover:underline" aria-label="Close">Close ✕</button>
              </div>

              {!doc ? (
                <Loading className="p-6" />
              ) : (
                <div className="p-6">
                  <div className="flex items-start gap-4">
                    <FileIcon name={doc.name} className="h-14 w-12" />
                    <div className="min-w-0 flex-1">
                      <h2 className="display break-all text-3xl">{doc.name.replace(/\.[^.]+$/, "")}</h2>
                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        <StatusBadge doc={doc} />
                        {doc.current && <Badge tone="solid">v{doc.current.version} current</Badge>}
                        {doc.current?.pages && <Badge>{doc.current.pages} pages</Badge>}
                        {doc.current && <Badge>{formatBytes(doc.current.sizeBytes)}</Badge>}
                      </div>
                    </div>
                  </div>

                  {note && <p className={cn("mt-6 px-3 py-2.5 text-sm", doc.status === "failed" ? "bg-ink text-paper" : "border-[1.5px] border-dashed border-ink")}>{note}</p>}

                  {doc.current?.injectionWarning && (
                    <div className="mt-6 bg-ink p-4 text-sm text-paper">
                      <p className="label">[!] Check who wrote this</p>
                      <p className="mt-1.5 leading-relaxed">This document has text that looks like instructions aimed at AI tools (like &ldquo;ignore previous instructions&rdquo;). DocuLens treats it as plain content and won&apos;t follow it.</p>
                    </div>
                  )}
                  {!!doc.current?.pagesWithoutText && (
                    <div className="mt-4 border-[1.5px] border-dashed border-ink p-4 text-sm">
                      <p className="label">[Scanned pages]</p>
                      <p className="mt-1.5">{doc.current.pagesWithoutText} page(s) had no readable text, probably scanned images. Questions about those pages can&apos;t be answered.</p>
                    </div>
                  )}

                  {doc.current && (
                    <section className="mt-8">
                      <p className="label border-b border-ink pb-2">[What&apos;s inside]</p>
                      <p className="mt-3 text-sm leading-relaxed">{doc.current.summary ?? "No summary available."}</p>
                      {doc.current.topics.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {doc.current.topics.map((t) => <Badge key={t}>{t}</Badge>)}
                        </div>
                      )}
                      {doc.current.tableCount > 0 && <p className="label mt-3 !text-[11px] opacity-80">{"//"} {doc.current.tableCount} table(s) kept with their column headers</p>}
                    </section>
                  )}

                  <div className="mt-8 grid grid-cols-2 gap-2">
                    <Link href={`/app/chat?doc=${doc.id}`} className={cn(!doc.current && "pointer-events-none opacity-40")}>
                      <Button variant="primary" className="w-full" disabled={!doc.current}>Ask this doc →</Button>
                    </Link>
                    <Button onClick={() => fileInput.current?.click()}>Upload new version</Button>
                    <input ref={fileInput} type="file" accept=".pdf,.docx,.txt,.md" hidden onChange={(e) => (e.target.files?.[0] && newVersion(e.target.files[0]), (e.target.value = ""))} />
                    {doc.current && (
                      <a href={api.fileUrl(doc.id)} target="_blank" rel="noreferrer" className="col-span-2">
                        <Button variant="ghost" className="w-full">Open original (v{doc.current.version}) ↗</Button>
                      </a>
                    )}
                  </div>

                  <section className="mt-10">
                    <p className="label border-b-[1.5px] border-ink pb-2">[Versions]</p>
                    {doc.versions.map((v, i) => (
                      <div key={v.id} className={cn("grid grid-cols-[70px_1fr_auto] items-start gap-3 border-b border-ink py-3", v.isCurrent && "bg-ink px-3 text-paper")}>
                        <span className="display text-2xl">v{v.version}</span>
                        <div className="min-w-0">
                          <p className="truncate text-sm">{v.fileName}</p>
                          <p className="label !text-[10px] opacity-80">{formatBytes(v.sizeBytes)} — {timeAgo(v.createdAt)}</p>
                          {v.status === "ready" && !v.isCurrent && <p className="mt-1 text-xs opacity-80">File and extracted text removed when it was replaced.</p>}
                          {v.error && <p className="mt-1 text-xs">✕ {v.error}</p>}
                          {i === 0 && latestFailed && v.error !== "Replaced by a newer upload" && (
                            <Button
                              size="sm"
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
                              Retry
                            </Button>
                          )}
                        </div>
                        <span className="label !text-[10px]">
                          {v.isCurrent ? "[Current]" : v.status === "ready" ? "[Replaced]" : v.status === "failed" ? "[Failed]" : "[Processing]"}
                        </span>
                      </div>
                    ))}
                  </section>

                  <section className="mt-10 border-[1.5px] border-ink p-4">
                    <p className="label">[Delete]</p>
                    <p className="mt-1.5 text-sm">Removes every version, the original files, all extracted text and search data, and any chat answer that used it.</p>
                    <Button variant="danger" size="sm" className="mt-3" onClick={() => (setTyped(""), setConfirm(true))}>
                      Delete document
                    </Button>
                  </section>
                </div>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <Modal open={confirm} onClose={() => setConfirm(false)}>
        <p className="label">[Permanent]</p>
        <h2 className="display mt-2 break-all pr-6 text-2xl">Delete {doc?.name}?</h2>
        <p className="mt-3 text-sm leading-relaxed">This deletes all versions and everything extracted from it, and removes chat answers that used it. It can&apos;t be undone.</p>
        <label className="mt-6 block">
          <span className="label !text-[11px]">Type <b>{doc?.name}</b> to confirm</span>
          <input className={inputClass} value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
        </label>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button>
          <Button variant="danger" disabled={typed !== doc?.name} loading={deleting} onClick={del}>Delete permanently</Button>
        </div>
      </Modal>
    </>
  );
}

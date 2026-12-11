"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useRef, useState } from "react";
import { ApiError, uploadDocument } from "@/lib/api";
import { Button, Modal } from "@/components/ui";
import { Asterisk } from "@/components/effects";
import { useToast } from "@/components/providers";
import { useDocuments } from "./documents-store";
import { FileIcon } from "./doc-bits";
import { cn } from "@/lib/utils";

const ACCEPT = ".pdf,.docx,.txt,.md";
const MAX_MB = 25;

interface Pending {
  key: string;
  name: string;
  pct: number;
}

export function UploadZone({ compact }: { compact?: boolean }) {
  const [drag, setDrag] = useState(false);
  const [uploads, setUploads] = useState<Pending[]>([]);
  const [dup, setDup] = useState<{ file: File; documentId: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const seq = useRef(0);
  const { upsert } = useDocuments();
  const toast = useToast();

  const send = useCallback(
    async (file: File, documentId?: string) => {
      const key = `${file.name}-${++seq.current}`;
      setUploads((u) => [...u, { key, name: file.name, pct: 0 }]);
      try {
        const doc = await uploadDocument(file, { documentId, onProgress: (pct) => setUploads((u) => u.map((x) => (x.key === key ? { ...x, pct } : x))) });
        upsert(doc);
      } catch (e) {
        if (e instanceof ApiError && e.code === "DUPLICATE_NAME") setDup({ file, documentId: String(e.data.documentId) });
        else toast("error", e instanceof Error ? `${file.name}: ${e.message}` : "Upload failed");
      } finally {
        setUploads((u) => u.filter((x) => x.key !== key));
      }
    },
    [upsert, toast],
  );

  const handleFiles = (files: FileList | null) => {
    for (const file of Array.from(files ?? [])) {
      if (!/\.(pdf|docx|txt|md)$/i.test(file.name)) {
        toast("error", `${file.name}: only PDF, DOCX, TXT and MD files are supported`);
        continue;
      }
      if (file.size > MAX_MB * 1024 * 1024) {
        toast("error", `${file.name} is larger than ${MAX_MB} MB`);
        continue;
      }
      send(file);
    }
  };

  return (
    <>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => input.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
        className={cn(
          "group flex cursor-pointer items-center gap-6 border-[1.5px] border-dashed border-ink transition-colors duration-200 outline-none focus-visible:border-solid",
          compact ? "px-6 py-5" : "flex-col px-6 py-14 text-center sm:flex-row sm:text-left",
          drag ? "border-solid bg-ink text-paper" : "hover:bg-paper-2",
        )}
      >
        <input ref={input} type="file" accept={ACCEPT} multiple hidden onChange={(e) => (handleFiles(e.target.files), (e.target.value = ""))} />
        <Asterisk spin={drag} className={cn("shrink-0 transition-transform duration-500 group-hover:rotate-45", compact ? "size-8" : "size-16")} />
        <div className="flex-1">
          <p className={cn("display", compact ? "text-xl" : "text-3xl sm:text-4xl")}>{drag ? "Drop to upload" : "[ Drop files here ]"}</p>
          <p className="label mt-1 !text-[11px] opacity-80">or click to browse — PDF / DOCX / TXT / MD — max {MAX_MB} MB</p>
        </div>
      </div>

      <AnimatePresence>
        {uploads.map((u) => (
          <motion.div key={u.key} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="mt-2 flex items-center gap-3 border border-ink px-4 py-3">
              <FileIcon name={u.name} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="truncate">{u.name}</span>
                  <span className="label ml-3 !text-[11px]">{u.pct < 100 ? `Uploading ${u.pct}%` : "Saving"} <span className="animate-caret">▮</span></span>
                </div>
                <div className="mt-2 h-1.5 border border-ink">
                  <motion.div className="h-full bg-ink" animate={{ width: `${u.pct}%` }} />
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>

      <Modal open={!!dup} onClose={() => setDup(null)}>
        <p className="label">[Already exists]</p>
        <h2 className="display mt-2 pr-6 text-2xl">{dup?.file.name}</h2>
        <p className="mt-3 text-sm leading-relaxed">
          Upload this as a <b>new version</b>? Once it&apos;s processed, answers come only from the new version and the old one is removed.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDup(null)}>Cancel</Button>
          <Button
            variant="primary"
            onClick={() => {
              if (dup) send(dup.file, dup.documentId);
              setDup(null);
            }}
          >
            Upload as new version
          </Button>
        </div>
      </Modal>
    </>
  );
}

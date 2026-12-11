"use client";

import { AnimatePresence, motion } from "motion/react";
import { CloudUpload, Loader2 } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { ApiError, uploadDocument } from "@/lib/api";
import { BorderBeam } from "@/components/effects";
import { Button, Modal } from "@/components/ui";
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
  const { upsert } = useDocuments();
  const toast = useToast();

  const send = useCallback(
    async (file: File, documentId?: string) => {
      const key = `${file.name}-${Date.now()}`;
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
          "group relative cursor-pointer overflow-hidden rounded-3xl border border-dashed text-center transition-all duration-300 outline-none focus-visible:ring-2 focus-visible:ring-violet/60",
          compact ? "px-6 py-6" : "px-6 py-12",
          drag ? "scale-[1.01] border-violet/70 bg-violet/[0.08] shadow-[0_0_60px_-15px_rgba(124,92,255,0.8)]" : "border-white/12 bg-white/[0.02] hover:border-white/25 hover:bg-white/[0.035]",
        )}
      >
        <BorderBeam size={180} duration={8} />
        <div className="dot-pattern absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
        <input ref={input} type="file" accept={ACCEPT} multiple hidden onChange={(e) => (handleFiles(e.target.files), (e.target.value = ""))} />
        <div className="relative flex flex-col items-center">
          <motion.div animate={drag ? { y: -6, scale: 1.1 } : { y: 0, scale: 1 }} className="grid size-14 place-items-center rounded-2xl bg-accent shadow-[0_10px_40px_-10px_rgba(124,92,255,0.9)]">
            <CloudUpload className="size-6 text-white" />
          </motion.div>
          <p className="mt-4 font-medium text-white">{drag ? "Drop to upload" : "Drop PDFs, Word or text files here"}</p>
          <p className="mt-1 text-xs text-zinc-500">or click to browse · PDF, DOCX, TXT, MD · up to {MAX_MB} MB</p>
        </div>
      </div>

      <AnimatePresence>
        {uploads.map((u) => (
          <motion.div key={u.key} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="glass mt-3 flex items-center gap-3 rounded-2xl px-4 py-3">
              <FileIcon name={u.name} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="truncate text-white">{u.name}</span>
                  <span className="ml-3 flex items-center gap-1.5 text-xs text-zinc-400">
                    <Loader2 className="size-3 animate-spin" /> {u.pct < 100 ? `Uploading ${u.pct}%` : "Saving…"}
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/5">
                  <motion.div className="h-full bg-accent" animate={{ width: `${u.pct}%` }} />
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>

      <Modal open={!!dup} onClose={() => setDup(null)}>
        <h2 className="pr-6 text-lg font-semibold text-white">You already have “{dup?.file.name}”</h2>
        <p className="mt-2 text-sm text-zinc-400">
          Upload this as a <b className="text-zinc-200">new version</b>? Once it&apos;s processed, answers will only come from the new version and the old one is removed.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDup(null)}>Cancel</Button>
          <Button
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

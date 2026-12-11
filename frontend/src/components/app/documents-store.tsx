"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import type { DocumentSummary } from "@/lib/types";
import { useToast } from "@/components/providers";

interface DocsState {
  documents: DocumentSummary[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  upsert: (d: DocumentSummary) => void;
  remove: (id: string) => void;
}
const Ctx = createContext<DocsState | null>(null);

const busy = (d: DocumentSummary) => d.status === "processing" || d.status === "updating";

export function DocumentsProvider({ children }: { children: ReactNode }) {
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const prev = useRef<Map<string, DocumentSummary["status"]>>(new Map());
  const toast = useToast();

  const refresh = useCallback(async () => {
    try {
      const { documents } = await api.listDocuments();
      // Tell the user when background processing finishes or fails.
      for (const d of documents) {
        const before = prev.current.get(d.id);
        if (before && busy({ status: before } as DocumentSummary) && !busy(d)) {
          if (d.status === "ready") toast("success", `${d.name} is ready${d.current && d.current.version > 1 ? ` (version ${d.current.version})` : ""}`);
          else toast("error", `${d.name}: ${d.latest.error ?? "processing failed"}`);
        }
      }
      prev.current = new Map(documents.map((d) => [d.id, d.status]));
      setDocuments(documents);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load documents");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- refresh only sets state after the request resolves
    refresh();
  }, [refresh]);

  const anyBusy = documents.some(busy);
  useEffect(() => {
    if (!anyBusy) return;
    const t = setInterval(refresh, 1500);
    return () => clearInterval(t);
  }, [anyBusy, refresh]);

  const upsert = useCallback((d: DocumentSummary) => {
    prev.current.set(d.id, d.status);
    setDocuments((list) => [d, ...list.filter((x) => x.id !== d.id)]);
  }, []);
  const remove = useCallback((id: string) => setDocuments((list) => list.filter((x) => x.id !== id)), []);

  const value = useMemo(() => ({ documents, loading, error, refresh, upsert, remove }), [documents, loading, error, refresh, upsert, remove]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDocuments() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useDocuments outside provider");
  return c;
}

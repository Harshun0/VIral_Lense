export interface User {
  id: string;
  email: string;
  createdAt: string;
}

export type DocumentStatus = "processing" | "ready" | "failed" | "updating" | "update_failed";

export interface DocumentSummary {
  id: string;
  name: string;
  status: DocumentStatus;
  createdAt: string;
  updatedAt: string;
  current: {
    id: string;
    version: number;
    mime: string;
    sizeBytes: number;
    pages: number | null;
    pagesWithoutText: number;
    tableCount: number;
    summary: string | null;
    topics: string[];
    injectionWarning: boolean;
    processedAt: string;
  } | null;
  latest: { id: string; version: number; status: string; error: string | null };
}

export interface DocumentVersion {
  id: string;
  version: number;
  status: "pending" | "processing" | "ready" | "failed";
  error: string | null;
  fileName: string;
  sizeBytes: number;
  pages: number | null;
  createdAt: string;
  processedAt: string | null;
  isCurrent: boolean;
}

export interface DocumentDetail extends DocumentSummary {
  versions: DocumentVersion[];
}

export interface Conversation {
  id: string;
  title: string;
  documentIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Citation {
  n: number;
  chunkId: string;
  documentId: string;
  documentName: string;
  versionId: string;
  version: number;
  pageStart: number | null;
  pageEnd: number | null;
  heading: string | null;
  kind: "text" | "table";
  snippet: string;
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  status: "answered" | "not_found" | "error" | "redacted";
  citations: Citation[];
  createdAt: string;
}

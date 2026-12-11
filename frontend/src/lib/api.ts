import type { Conversation, DocumentDetail, DocumentSummary, Message, User } from "./types";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public data: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isForm = init.body instanceof FormData;
  const res = await fetch(`/api${path}`, {
    ...init,
    credentials: "include",
    headers: isForm || !init.body ? init.headers : { "Content-Type": "application/json", ...init.headers },
  });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = body?.error;
    // No JSON error body means the request never reached the API (the dev proxy answers 500 when the backend is down).
    if (!e) throw new ApiError(res.status, "UNREACHABLE", res.status >= 500 ? "Can't reach the server. Is the backend running?" : "Something went wrong");
    throw new ApiError(res.status, e.code ?? "ERROR", e.message ?? "Something went wrong", e);
  }
  return body as T;
}

const json = (body: unknown) => JSON.stringify(body);

export const api = {
  me: () => request<{ user: User }>("/auth/me"),
  signup: (email: string, password: string) => request<{ user: User }>("/auth/signup", { method: "POST", body: json({ email, password }) }),
  login: (email: string, password: string) => request<{ user: User }>("/auth/login", { method: "POST", body: json({ email, password }) }),
  logout: () => request<void>("/auth/logout", { method: "POST" }),
  deleteAccount: () => request<void>("/account", { method: "DELETE" }),

  listDocuments: () => request<{ documents: DocumentSummary[] }>("/documents"),
  getDocument: (id: string) => request<{ document: DocumentDetail }>(`/documents/${id}`),
  deleteDocument: (id: string) => request<void>(`/documents/${id}`, { method: "DELETE" }),
  retryVersion: (id: string, versionId: string) => request<{ document: DocumentDetail }>(`/documents/${id}/versions/${versionId}/retry`, { method: "POST" }),
  fileUrl: (id: string, page?: number | null) => `/api/documents/${id}/file${page ? `#page=${page}` : ""}`,

  listConversations: () => request<{ conversations: Conversation[] }>("/conversations"),
  createConversation: (documentIds: string[] = []) => request<{ conversation: Conversation }>("/conversations", { method: "POST", body: json({ documentIds }) }),
  getConversation: (id: string) => request<{ conversation: Conversation }>(`/conversations/${id}`),
  updateConversation: (id: string, patch: { title?: string; documentIds?: string[] }) =>
    request<{ conversation: Conversation }>(`/conversations/${id}`, { method: "PATCH", body: json(patch) }),
  deleteConversation: (id: string) => request<void>(`/conversations/${id}`, { method: "DELETE" }),
  listMessages: (id: string) => request<{ messages: Message[] }>(`/conversations/${id}/messages`),
};

/** Upload with real progress (fetch has no upload progress events). */
export function uploadDocument(file: File, opts: { documentId?: string; onProgress?: (pct: number) => void } = {}): Promise<DocumentDetail> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", opts.documentId ? `/api/documents/${opts.documentId}/versions` : "/api/documents");
    xhr.withCredentials = true;
    xhr.upload.onprogress = (e) => e.lengthComputable && opts.onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let body: { document?: DocumentDetail; error?: { code?: string; message?: string } } = {};
      try {
        body = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status >= 200 && xhr.status < 300 && body.document) resolve(body.document);
      else reject(new ApiError(xhr.status, body.error?.code ?? "UPLOAD_ERROR", body.error?.message ?? "Upload failed", (body.error ?? {}) as Record<string, unknown>));
    };
    xhr.onerror = () => reject(new ApiError(0, "NETWORK", "Network error. Check your connection and try again."));
    const form = new FormData();
    form.append("file", file);
    xhr.send(form);
  });
}

export interface AskHandlers {
  onUser?: (m: Message) => void;
  onMeta?: (meta: { searchedDocuments: number; skippedUpdating: { id: string; name: string }[] }) => void;
  onToken?: (text: string) => void;
  onDone?: (m: Message) => void;
  onError?: (message: string) => void;
}

/** POST a question and read the Server-Sent Events stream. */
export async function ask(conversationId: string, content: string, h: AskHandlers, signal?: AbortSignal) {
  const res = await fetch(`/api/conversations/${conversationId}/messages`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify({ content }),
    signal,
  });
  if (!res.ok || !res.body) {
    const body = await res.json().catch(() => ({}));
    h.onError?.(body?.error?.message ?? "Couldn't send your question");
    return;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let idx;
    while ((idx = buf.indexOf("\n\n")) !== -1) {
      const block = buf.slice(0, idx);
      buf = buf.slice(idx + 2);
      const event = /^event: (.*)$/m.exec(block)?.[1];
      const raw = /^data: (.*)$/m.exec(block)?.[1];
      if (!event || !raw) continue;
      const data = JSON.parse(raw);
      if (event === "user") h.onUser?.(data.message);
      else if (event === "meta") h.onMeta?.(data);
      else if (event === "token") h.onToken?.(data.text);
      else if (event === "done") h.onDone?.(data.message);
      else if (event === "error") h.onError?.(data.message);
    }
  }
}

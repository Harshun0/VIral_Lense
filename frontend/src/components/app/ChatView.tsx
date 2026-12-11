"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, ask } from "@/lib/api";
import type { Conversation, Message } from "@/lib/types";
import { Button, EmptyState, Loading } from "@/components/ui";
import { Asterisk, LetterReveal } from "@/components/effects";
import { useToast } from "@/components/providers";
import { useDocuments } from "./documents-store";
import { Markdown } from "./Markdown";
import { SourcesPanel } from "./SourcesPanel";
import { cn, timeAgo } from "@/lib/utils";


type Draft = { text: string; meta?: { skippedUpdating: { id: string; name: string }[] } };

function groupByDay(convos: Conversation[]) {
  const today = new Date().toDateString();
  const yest = new Date(Date.now() - 86400000).toDateString();
  const groups: Record<string, Conversation[]> = {};
  for (const c of convos) {
    const d = new Date(c.updatedAt).toDateString();
    const label = d === today ? "Today" : d === yest ? "Yesterday" : "Earlier";
    (groups[label] ??= []).push(c);
  }
  return Object.entries(groups);
}

export function ChatView({ conversationId: initialId, initialDocId }: { conversationId?: string; initialDocId?: string }) {
  const router = useRouter();
  const toast = useToast();
  const { documents } = useDocuments();
  const [conversationId, setConversationId] = useState<string | undefined>(initialId);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(!!initialId);
  const [scope, setScope] = useState<string[]>(initialDocId ? [initialDocId] : []);
  const [input, setInput] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [sending, setSending] = useState(false);
  const [selected, setSelected] = useState<{ messageId: string; n: number | null } | null>(null);
  const [showSources, setShowSources] = useState(false);
  const [showList, setShowList] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const metaRef = useRef<Draft["meta"]>(undefined);
  const localId = useRef(0);
  const bottom = useRef<HTMLDivElement>(null);

  const refreshConversations = useCallback(() => api.listConversations().then((r) => setConversations(r.conversations)).catch(() => {}), []);
  useEffect(() => {
     
    refreshConversations();
  }, [refreshConversations]);

  useEffect(() => {
    if (!initialId) return;
    Promise.all([api.getConversation(initialId), api.listMessages(initialId)])
      .then(([c, m]) => {
        setScope(c.conversation.documentIds);
        setMessages(m.messages);
        const lastAnswer = [...m.messages].reverse().find((x) => x.role === "assistant" && x.citations.length);
        if (lastAnswer) setSelected({ messageId: lastAnswer.id, n: null });
      })
      .catch(() => {
        toast("error", "That conversation doesn't exist");
        router.replace("/app/chat");
      })
      .finally(() => setLoadingMsgs(false));
  }, [initialId, router, toast]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, draft?.text]);

  const readyDocs = documents.filter((d) => d.current);
  const selectedMsg = messages.find((m) => m.id === selected?.messageId);
  const citations = selectedMsg?.citations ?? [];

  async function send(text: string) {
    const content = text.trim();
    if (!content || sending) return;
    setSending(true);
    setInput("");
    let id = conversationId;
    try {
      if (!id) {
        id = (await api.createConversation(scope)).conversation.id;
        setConversationId(id);
        // Update the URL without remounting, so the stream below isn't interrupted.
        window.history.replaceState(null, "", `/app/chat/${id}`);
      }
      const optimistic: Message = { id: `tmp-${++localId.current}`, role: "user", content, status: "answered", citations: [], createdAt: "" };
      setMessages((m) => [...m, optimistic]);
      setDraft({ text: "" });
      abort.current = new AbortController();
      await ask(
        id,
        content,
        {
          onUser: (m) => setMessages((list) => list.map((x) => (x.id === optimistic.id ? m : x))),
          onMeta: (meta) => {
            metaRef.current = meta;
            setDraft((d) => ({ text: d?.text ?? "", meta }));
          },
          onToken: (t) => setDraft((d) => ({ ...d, text: (d?.text ?? "") + t })),
          onDone: (m) => {
            const skipped = metaRef.current?.skippedUpdating ?? [];
            metaRef.current = undefined;
            setDraft(null);
            setMessages((list) => [...list, skipped.length ? ({ ...m, skipped } as Message) : m]);
            if (m.citations.length) {
              setSelected({ messageId: m.id, n: null });
              if (window.matchMedia("(min-width: 1280px)").matches) setShowSources(true);
            }
          },
          onError: (msg) => {
            setDraft(null);
            setMessages((list) => [...list, { id: `err-${++localId.current}`, role: "assistant", content: msg, status: "error", citations: [], createdAt: "" }]);
          },
        },
        abort.current.signal,
      );
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast("error", e instanceof Error ? e.message : "Couldn't send");
      setDraft(null);
    } finally {
      setSending(false);
      refreshConversations();
    }
  }

  async function changeScope(ids: string[]) {
    setScope(ids);
    if (conversationId) await api.updateConversation(conversationId, { documentIds: ids }).catch(() => toast("error", "Couldn't update the document selection"));
  }

  async function removeConversation(id: string) {
    await api.deleteConversation(id);
    setConversations((c) => c.filter((x) => x.id !== id));
    if (id === conversationId) router.push("/app/chat");
  }

  const suggestions = useMemo(() => {
    const target = scope.length ? readyDocs.filter((d) => scope.includes(d.id)) : readyDocs;
    const first = target[0];
    const base = ["What are the key dates and deadlines?", "Summarise the most important obligations.", "Are there any penalties or fees mentioned?"];
    if (!first) return base;
    const topic = first.current?.topics[0];
    return [`What is ${first.name} about?`, topic ? `What does it say about ${topic}?` : base[0], ...base.slice(1)].slice(0, 4);
  }, [readyDocs, scope]);


  return (
    <div className="flex h-full">
      {/* Conversation list */}
      <aside className={cn("absolute inset-y-0 left-0 z-30 w-72 shrink-0 flex-col border-r-[1.5px] border-ink bg-paper lg:static lg:flex", showList ? "flex" : "hidden")}>
        <div className="border-b-[1.5px] border-ink p-3">
          <Link href="/app/chat" onClick={() => setShowList(false)}>
            <Button variant="primary" className="w-full">+ New chat</Button>
          </Link>
        </div>
        <div className="scrollbar-thin flex-1 overflow-y-auto">
          {conversations.length === 0 && <p className="label p-4 !text-[11px] opacity-70">Your chats show up here.</p>}
          {groupByDay(conversations).map(([label, items]) => (
            <div key={label}>
              <p className="label border-b border-ink px-4 pb-1.5 pt-4 !text-[10px] opacity-70">[{label}]</p>
              {items.map((c) => (
                <div key={c.id} className={cn("group flex items-center border-b border-ink/30", c.id === conversationId ? "bg-ink text-paper" : "hover:bg-paper-2")}>
                  <Link href={`/app/chat/${c.id}`} onClick={() => setShowList(false)} className="min-w-0 flex-1 truncate px-4 py-2.5 text-[13px]">
                    {c.title}
                  </Link>
                  <button onClick={() => removeConversation(c.id)} className="label mr-2 px-1 !text-[11px] opacity-0 transition group-hover:opacity-100 hover:underline" aria-label="Delete chat">
                    ✕
                  </button>
                </div>
              ))}
            </div>
          ))}
        </div>
      </aside>
      {showList && <div className="fixed inset-0 z-20 bg-paper/70 lg:hidden" onClick={() => setShowList(false)} />}

      {/* Conversation */}
      <section className="relative flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b-[1.5px] border-ink px-4 py-2.5">
          <button onClick={() => setShowList(true)} className="label !text-[11px] hover:underline lg:hidden">Chats</button>
          <ScopePicker scope={scope} onChange={changeScope} />
          <div className="flex-1" />
          <button onClick={() => setShowSources((v) => !v)} className={cn("label border border-ink px-2.5 py-1 !text-[11px]", showSources ? "bg-ink text-paper" : "hover:bg-paper-2")}>
            Sources{citations.length ? ` (${citations.length})` : ""}
          </button>
        </header>

        <div className="scrollbar-thin flex-1 overflow-y-auto">
          <div className="mx-auto max-w-3xl px-5 py-8">
            {loadingMsgs ? (
              <Loading text="Loading chat" />
            ) : messages.length === 0 && !draft ? (
              readyDocs.length === 0 ? (
                <EmptyState title="Nothing to search" text="Upload a document first. Once it says Ready, you can ask about it here." action={<Link href="/app/documents"><Button variant="primary">Go to documents</Button></Link>} />
              ) : (
                <div className="pt-6">
                  <Asterisk spin className="size-12" />
                  <h2 className="mt-6 text-5xl sm:text-6xl"><LetterReveal text="Ask anything" /></h2>
                  <p className="label mt-3 !text-[11px]">
                    Searching {scope.length ? `${scope.length} selected document${scope.length > 1 ? "s" : ""}` : `all ${readyDocs.length} document${readyDocs.length > 1 ? "s" : ""}`} — every answer shows its sources
                  </p>
                  <div className="mt-10 border-t-[1.5px] border-ink">
                    {suggestions.map((sug, i) => (
                      <motion.button key={sug} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 + i * 0.06 }} onClick={() => send(sug)} className="group grid w-full grid-cols-[60px_1fr_24px] items-center border-b border-ink py-3.5 text-left text-sm transition-colors hover:bg-ink hover:px-3 hover:text-paper">
                        <span className="label !text-[11px]">{"//"} 0{i + 1}</span>
                        <span>{sug}</span>
                        <span className="opacity-0 transition group-hover:opacity-100">→</span>
                      </motion.button>
                    ))}
                  </div>
                </div>
              )
            ) : (
              <div className="space-y-7">
                {messages.map((m) => (
                  <MessageItem
                    key={m.id}
                    m={m}
                    active={selected?.messageId === m.id ? selected.n : null}
                    onCite={(n) => {
                      setSelected({ messageId: m.id, n });
                      setShowSources(true);
                    }}
                  />
                ))}
                {draft && <DraftItem draft={draft} />}
              </div>
            )}
            <div ref={bottom} className="h-4" />
          </div>
        </div>

        {/* Composer */}
        <div className="border-t-[1.5px] border-ink px-4 py-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="mx-auto flex max-w-3xl items-end gap-3"
          >
            <span className="label pb-3 !text-[13px]">&gt;</span>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
              rows={1}
              maxLength={2000}
              placeholder={readyDocs.length ? "Ask a question about your documents…" : "Upload a document to start"}
              disabled={!readyDocs.length}
              className="max-h-40 min-h-[44px] flex-1 resize-none border-0 border-b-[1.5px] border-ink bg-transparent py-2.5 font-mono text-sm text-ink outline-none placeholder:text-ink/40 focus:border-b-[3px] [field-sizing:content]"
            />
            {sending ? (
              <Button type="button" onClick={() => abort.current?.abort()}>Stop ■</Button>
            ) : (
              <Button type="submit" variant="primary" disabled={!input.trim()}>Ask →</Button>
            )}
          </form>
          <p className="label mx-auto mt-2 max-w-3xl pl-6 !text-[10px] opacity-60">Enter to send — Shift+Enter new line — answers come only from your documents</p>
        </div>
      </section>

      {/* Sources */}
      <AnimatePresence>
        {showSources && (
          <>
            <motion.div className="fixed inset-0 z-30 bg-paper/70 xl:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowSources(false)} />
            <motion.aside
              initial={{ x: 40, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 40, opacity: 0 }}
              transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
              className="fixed inset-x-0 bottom-0 z-40 h-[75svh] border-t-[1.5px] border-ink bg-paper xl:static xl:z-auto xl:h-auto xl:w-[400px] xl:shrink-0 xl:border-l-[1.5px] xl:border-t-0"
            >
              <SourcesPanel citations={citations} active={selected?.n ?? null} onSelect={(n) => selected && setSelected({ ...selected, n })} onClose={() => setShowSources(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function MessageItem({ m, active, onCite }: { m: Message & { skipped?: { id: string; name: string }[] }; active: number | null; onCite: (n: number) => void }) {
  const [copied, setCopied] = useState(false);
  if (m.role === "user") {
    return (
      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap bg-ink px-4 py-2.5 text-sm text-paper">
        {m.content}
      </motion.div>
    );
  }
  if (m.status === "not_found") {
    return (
      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="max-w-[92%] border-[1.5px] border-dashed border-ink px-4 py-4">
        <p className="label">[ Not found in your documents ]</p>
        <p className="mt-2 text-sm font-bold">{m.content}</p>
        <p className="mt-1 text-xs leading-relaxed opacity-80">Nothing in the searched documents supports an answer, so DocuLens won&apos;t guess. Try other wording, or check the right documents are selected.</p>
      </motion.div>
    );
  }
  if (m.status === "redacted" || m.status === "error") {
    return (
      <div className={cn("max-w-[92%] px-4 py-3 text-sm", m.status === "error" ? "bg-ink text-paper" : "border border-ink/40 italic opacity-60")}>
        <span className="label mr-2 not-italic">{m.status === "error" ? "[!]" : "[Removed]"}</span>
        {m.content}
      </div>
    );
  }
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="group max-w-[92%]">
      <div className="border-l-[3px] border-ink pl-4 text-sm leading-relaxed">
        <Markdown text={m.content} onCite={onCite} activeCite={active} />
        {!!m.skipped?.length && <p className="label mt-2 border-t border-dashed border-ink pt-2 !text-[10px]">Not searched (new version processing): {m.skipped.map((s) => s.name).join(", ")}</p>}
      </div>
      <div className="label mt-2 flex items-center gap-4 pl-[19px] !text-[10px] opacity-60 transition group-hover:opacity-100">
        <button
          onClick={() => {
            navigator.clipboard.writeText(m.content.replace(/\[\d+\]/g, ""));
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="hover:underline"
        >
          {copied ? "Copied" : "Copy"}
        </button>
        <button onClick={() => onCite(1)} className="hover:underline">Sources ({m.citations.length})</button>
        {m.createdAt && <span>{timeAgo(m.createdAt)}</span>}
      </div>
    </motion.div>
  );
}

function DraftItem({ draft }: { draft: Draft }) {
  return (
    <div className="max-w-[92%] border-l-[3px] border-ink pl-4 text-sm leading-relaxed">
      {draft.text ? (
        <p className="whitespace-pre-wrap">
          {draft.text.replace(/\[\d+\]/g, "")}
          <span className="ml-0.5 animate-caret">▮</span>
        </p>
      ) : (
        <p className="label">Searching your documents <span className="animate-caret">▮</span></p>
      )}
    </div>
  );
}

function ScopePicker({ scope, onChange }: { scope: string[]; onChange: (ids: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const { documents } = useDocuments();
  const ready = documents.filter((d) => d.current);
  const label = scope.length === 0 ? "All documents" : scope.length === 1 ? documents.find((d) => d.id === scope[0])?.name ?? "1 document" : `${scope.length} documents`;
  return (
    <div className="relative">
      <button onClick={() => setOpen((v) => !v)} className="label flex max-w-[260px] items-center gap-1.5 border border-ink px-2.5 py-1 !text-[11px] hover:bg-paper-2">
        <span className="opacity-70">Search in:</span>
        <span className="truncate font-bold">{label}</span>
        <span>{open ? "▲" : "▼"}</span>
      </button>
      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
            <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className="absolute left-0 top-full z-40 mt-1 w-72 border-[1.5px] border-ink bg-paper">
              <button onClick={() => onChange([])} className={cn("label flex w-full items-center justify-between border-b border-ink px-3 py-2.5 text-left !text-[11px]", scope.length === 0 ? "bg-ink text-paper" : "hover:bg-paper-2")}>
                All documents {scope.length === 0 && "✓"}
              </button>
              <div className="scrollbar-thin max-h-64 overflow-y-auto">
                {ready.map((d) => {
                  const on = scope.includes(d.id);
                  return (
                    <button key={d.id} onClick={() => onChange(on ? scope.filter((x) => x !== d.id) : [...scope, d.id])} className="flex w-full items-center gap-2.5 border-b border-ink/30 px-3 py-2 text-left text-[13px] hover:bg-paper-2">
                      <span className={cn("grid size-4 shrink-0 place-items-center border border-ink text-[10px]", on && "bg-ink text-paper")}>{on && "✓"}</span>
                      <span className="truncate">{d.name}</span>
                    </button>
                  );
                })}
                {ready.length === 0 && <p className="label px-3 py-3 !text-[11px]">No ready documents.</p>}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

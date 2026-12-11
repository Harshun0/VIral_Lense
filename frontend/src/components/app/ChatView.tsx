"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUp, Check, ChevronDown, Copy, FileSearch, Info, MessageSquarePlus, PanelRight, SearchX, ShieldOff, Sparkles, Square, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, ask } from "@/lib/api";
import type { Conversation, Message } from "@/lib/types";
import { Button, EmptyState, Skeleton } from "@/components/ui";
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
      <aside className={cn("absolute inset-y-0 left-0 z-30 w-72 shrink-0 flex-col border-r border-white/5 bg-ink-900 lg:static lg:flex lg:bg-ink-900/40", showList ? "flex" : "hidden")}>
        <div className="p-3">
          <Link href="/app/chat" onClick={() => setShowList(false)}>
            <Button variant="subtle" className="w-full justify-start"><MessageSquarePlus className="size-4" /> New chat</Button>
          </Link>
        </div>
        <div className="scrollbar-thin flex-1 overflow-y-auto px-3 pb-4">
          {conversations.length === 0 && <p className="px-2 py-6 text-center text-xs text-zinc-600">Your chats will show up here.</p>}
          {groupByDay(conversations).map(([label, items]) => (
            <div key={label} className="mt-3">
              <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-600">{label}</p>
              {items.map((c) => (
                <div key={c.id} className={cn("group flex items-center rounded-lg transition", c.id === conversationId ? "bg-white/[0.07]" : "hover:bg-white/[0.04]")}>
                  <Link href={`/app/chat/${c.id}`} onClick={() => setShowList(false)} className="min-w-0 flex-1 truncate px-2.5 py-2 text-sm text-zinc-300">
                    {c.title}
                  </Link>
                  <button onClick={() => removeConversation(c.id)} className="mr-1 rounded p-1 text-zinc-600 opacity-0 transition hover:text-red-300 group-hover:opacity-100" aria-label="Delete chat">
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ))}
        </div>
      </aside>
      {showList && <div className="fixed inset-0 z-20 bg-black/50 lg:hidden" onClick={() => setShowList(false)} />}

      {/* Conversation */}
      <section className="relative flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-2 border-b border-white/5 px-4 py-3">
          <button onClick={() => setShowList(true)} className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/5 lg:hidden" aria-label="Show chats">
            <MessageSquarePlus className="size-4" />
          </button>
          <ScopePicker scope={scope} onChange={changeScope} />
          <div className="flex-1" />
          <button onClick={() => setShowSources((v) => !v)} className={cn("flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs transition", showSources ? "bg-white/[0.08] text-white" : "text-zinc-400 hover:bg-white/5")}>
            <PanelRight className="size-4" /> Sources{citations.length ? ` (${citations.length})` : ""}
          </button>
        </header>

        <div className="scrollbar-thin flex-1 overflow-y-auto">
          <div className="mx-auto max-w-3xl px-4 py-6">
            {loadingMsgs ? (
              <div className="space-y-4">
                <Skeleton className="ml-auto h-10 w-1/2" />
                <Skeleton className="h-28 w-4/5" />
              </div>
            ) : messages.length === 0 && !draft ? (
              readyDocs.length === 0 ? (
                <EmptyState icon={<FileSearch className="size-6" />} title="Nothing to search yet" text="Upload a document first. Once it shows Ready, you can ask questions about it here." action={<Link href="/app/documents"><Button>Go to documents</Button></Link>} />
              ) : (
                <div className="pt-10 text-center">
                  <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mx-auto grid size-14 place-items-center rounded-2xl bg-accent shadow-[0_10px_40px_-10px_rgba(124,92,255,0.9)]">
                    <Sparkles className="size-6 text-white" />
                  </motion.div>
                  <h2 className="mt-5 text-2xl font-semibold tracking-tight text-white">What do you want to know?</h2>
                  <p className="mt-1.5 text-sm text-zinc-500">
                    Searching {scope.length ? `${scope.length} selected document${scope.length > 1 ? "s" : ""}` : `all ${readyDocs.length} document${readyDocs.length > 1 ? "s" : ""}`}. Answers always show their sources.
                  </p>
                  <div className="mx-auto mt-8 grid max-w-2xl gap-2.5 sm:grid-cols-2">
                    {suggestions.map((s, i) => (
                      <motion.button key={s} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.06 }} onClick={() => send(s)} className="glass rounded-2xl px-4 py-3 text-left text-sm text-zinc-300 transition hover:-translate-y-0.5 hover:border-white/20 hover:text-white">
                        {s}
                      </motion.button>
                    ))}
                  </div>
                </div>
              )
            ) : (
              <div className="space-y-6">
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
        <div className="border-t border-white/5 bg-ink-950/80 px-4 pb-4 pt-3 backdrop-blur">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="glass mx-auto flex max-w-3xl items-end gap-2 rounded-2xl p-2 focus-within:border-violet/40 focus-within:shadow-[0_0_40px_-15px_rgba(124,92,255,0.8)]"
          >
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
              className="max-h-40 min-h-[40px] flex-1 resize-none bg-transparent px-2.5 py-2 text-sm text-white outline-none placeholder:text-zinc-600 [field-sizing:content]"
            />
            {sending ? (
              <Button type="button" size="sm" variant="subtle" className="size-9 !px-0" onClick={() => abort.current?.abort()} aria-label="Stop">
                <Square className="size-3.5 fill-current" />
              </Button>
            ) : (
              <Button type="submit" size="sm" className="size-9 !px-0" disabled={!input.trim()} aria-label="Send">
                <ArrowUp className="size-4" />
              </Button>
            )}
          </form>
          <p className="mx-auto mt-2 max-w-3xl text-center text-[11px] text-zinc-600">Enter to send · Shift+Enter for a new line · Answers come only from your documents</p>
        </div>
      </section>

      {/* Sources */}
      <AnimatePresence>
        {showSources && (
          <>
            <motion.div className="fixed inset-0 z-30 bg-black/50 xl:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowSources(false)} />
            <motion.aside
              initial={{ x: 40, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 40, opacity: 0 }}
              transition={{ type: "spring", stiffness: 380, damping: 36 }}
              className="fixed inset-x-0 bottom-0 z-40 h-[75svh] rounded-t-3xl border-t border-white/10 bg-ink-900 xl:static xl:z-auto xl:h-auto xl:w-[380px] xl:shrink-0 xl:rounded-none xl:border-l xl:border-t-0 xl:bg-ink-900/40"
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
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-accent px-4 py-2.5 text-sm text-white shadow-[0_8px_30px_-12px_rgba(124,92,255,0.8)]">
        {m.content}
      </motion.div>
    );
  }
  if (m.status === "not_found") {
    return (
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="max-w-[92%] rounded-2xl border border-dashed border-white/15 bg-white/[0.015] px-4 py-3.5">
        <div className="flex gap-3">
          <SearchX className="mt-0.5 size-4 shrink-0 text-zinc-400" />
          <div className="text-sm">
            <p className="font-medium text-zinc-200">{m.content}</p>
            <p className="mt-1 text-xs text-zinc-500">Nothing in the searched documents supports an answer, so DocuLens won&apos;t guess. Try different wording, or check the right documents are selected.</p>
          </div>
        </div>
      </motion.div>
    );
  }
  if (m.status === "redacted" || m.status === "error") {
    return (
      <div className={cn("flex max-w-[92%] gap-3 rounded-2xl px-4 py-3 text-sm", m.status === "error" ? "border border-red-500/20 bg-red-500/[0.06] text-red-200" : "border border-white/5 bg-white/[0.02] italic text-zinc-500")}>
        {m.status === "redacted" ? <ShieldOff className="mt-0.5 size-4 shrink-0" /> : <Info className="mt-0.5 size-4 shrink-0" />}
        {m.content}
      </div>
    );
  }
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="group max-w-[92%]">
      <div className="rounded-2xl rounded-bl-md border border-white/8 bg-white/[0.025] px-4 py-3 text-sm text-zinc-200">
        <Markdown text={m.content} onCite={onCite} activeCite={active} />
        {!!m.skipped?.length && <p className="mt-2 border-t border-white/5 pt-2 text-xs text-amber-200/80">Not searched because a new version is processing: {m.skipped.map((s) => s.name).join(", ")}</p>}
      </div>
      <div className="mt-1.5 flex items-center gap-1 pl-1 text-zinc-600 opacity-0 transition group-hover:opacity-100">
        <button
          onClick={() => {
            navigator.clipboard.writeText(m.content.replace(/\[\d+\]/g, ""));
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="rounded-md p-1 hover:bg-white/5 hover:text-zinc-300"
          aria-label="Copy answer"
        >
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        </button>
        <button onClick={() => onCite(1)} className="rounded-md px-1.5 py-1 text-[11px] hover:bg-white/5 hover:text-zinc-300">Show sources</button>
        <span className="ml-1 text-[11px]">{timeAgo(m.createdAt)}</span>
      </div>
    </motion.div>
  );
}

function DraftItem({ draft }: { draft: Draft }) {
  return (
    <div className="max-w-[92%] rounded-2xl rounded-bl-md border border-white/8 bg-white/[0.025] px-4 py-3 text-sm text-zinc-200">
      {draft.text ? (
        <p className="whitespace-pre-wrap leading-relaxed">
          {draft.text.replace(/\[\d+\]/g, "")}
          <span className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 bg-violet animate-blink" />
        </p>
      ) : (
        <div className="flex items-center gap-2 text-zinc-500">
          <span className="flex gap-1">
            {[0, 1, 2].map((i) => (
              <motion.span key={i} className="size-1.5 rounded-full bg-violet" animate={{ opacity: [0.3, 1, 0.3], y: [0, -3, 0] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }} />
            ))}
          </span>
          <span className="text-xs">Searching your documents…</span>
        </div>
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
      <button onClick={() => setOpen((v) => !v)} className="flex max-w-[240px] items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-zinc-300 hover:bg-white/[0.06]">
        <span className="text-zinc-500">Search in:</span>
        <span className="truncate font-medium text-white">{label}</span>
        <ChevronDown className="size-3.5 shrink-0" />
      </button>
      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
            <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="glass absolute left-0 top-full z-40 mt-2 w-72 rounded-xl bg-ink-850/95 p-1.5 shadow-2xl">
              <button onClick={() => onChange([])} className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm text-zinc-200 hover:bg-white/5">
                All documents {scope.length === 0 && <Check className="size-4 text-violet-300" />}
              </button>
              <div className="my-1 h-px bg-white/5" />
              <div className="scrollbar-thin max-h-64 overflow-y-auto">
                {ready.map((d) => {
                  const on = scope.includes(d.id);
                  return (
                    <button key={d.id} onClick={() => onChange(on ? scope.filter((x) => x !== d.id) : [...scope, d.id])} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-zinc-300 hover:bg-white/5">
                      <span className={cn("grid size-4 shrink-0 place-items-center rounded border", on ? "border-violet bg-violet" : "border-white/20")}>{on && <Check className="size-3 text-white" />}</span>
                      <span className="truncate">{d.name}</span>
                    </button>
                  );
                })}
                {ready.length === 0 && <p className="px-2.5 py-3 text-xs text-zinc-500">No ready documents.</p>}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

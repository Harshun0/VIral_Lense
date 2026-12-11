"use client";

import { useRouter } from "next/navigation";
import { AlertTriangle, LogOut, ShieldCheck, Trash2 } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api";
import { useAuth, useToast } from "@/components/providers";
import { Button, inputClass, Modal } from "@/components/ui";
import { cn } from "@/lib/utils";

export default function SettingsPage() {
  const { user, logout, setUser } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  if (!user) return null;

  return (
    <div className="scrollbar-thin h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl space-y-6 px-4 py-8 sm:px-8">
        <h1 className="text-2xl font-semibold tracking-tight text-white">Settings</h1>

        <section className="glass rounded-2xl p-6">
          <h2 className="text-sm font-semibold text-white">Account</h2>
          <div className="mt-4 flex items-center gap-4">
            <span className="grid size-12 place-items-center rounded-full bg-accent text-lg font-semibold uppercase text-white">{user.email[0]}</span>
            <div>
              <p className="text-sm text-white">{user.email}</p>
              <p className="text-xs text-zinc-500">Member since {new Date(user.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}</p>
            </div>
          </div>
          <Button
            variant="outline"
            className="mt-5"
            onClick={async () => {
              await logout();
              router.replace("/");
            }}
          >
            <LogOut className="size-4" /> Log out
          </Button>
        </section>

        <section className="glass rounded-2xl p-6">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white"><ShieldCheck className="size-4 text-cyan" /> Your data</h2>
          <ul className="mt-3 space-y-2 text-sm text-zinc-400">
            <li>Your documents, the text extracted from them and your chats are only accessible from your account.</li>
            <li>Deleting a document removes its files, extracted text, search data and any answers built on it.</li>
            <li>Document text is sent to the AI provider (Google Gemini) only to answer your questions and build summaries.</li>
          </ul>
        </section>

        <section className="rounded-2xl border border-red-500/25 bg-red-500/[0.04] p-6">
          <h2 className="text-sm font-semibold text-red-200">Delete account</h2>
          <p className="mt-1 text-sm text-zinc-400">Permanently deletes your account, every document and file, and all chats.</p>
          <Button variant="danger" className="mt-4" onClick={() => setConfirm(true)}><Trash2 className="size-4" /> Delete my account</Button>
        </section>
      </div>

      <Modal open={confirm} onClose={() => setConfirm(false)}>
        <div className="mb-4 grid size-11 place-items-center rounded-xl bg-red-500/15 text-red-300"><AlertTriangle className="size-5" /></div>
        <h2 className="text-lg font-semibold text-white">Delete your account?</h2>
        <p className="mt-2 text-sm text-zinc-400">Everything is removed for good. This can&apos;t be undone.</p>
        <label className="mt-5 block text-xs text-zinc-500">
          Type <span className="font-mono text-zinc-300">delete my account</span> to confirm
          <input className={cn(inputClass, "mt-1.5")} value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
        </label>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button>
          <Button
            variant="danger"
            disabled={typed !== "delete my account"}
            loading={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await api.deleteAccount();
                setUser(null);
                router.replace("/");
              } catch (e) {
                toast("error", e instanceof Error ? e.message : "Couldn't delete the account");
                setBusy(false);
              }
            }}
          >
            Delete everything
          </Button>
        </div>
      </Modal>
    </div>
  );
}

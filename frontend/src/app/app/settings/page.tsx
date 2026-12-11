"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { useAuth, useToast } from "@/components/providers";
import { Button, inputClass, Modal } from "@/components/ui";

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
      <div className="max-w-3xl px-5 py-8 sm:px-10">
        <p className="label">[Account]</p>
        <h1 className="display mt-1 text-5xl sm:text-6xl">Settings</h1>

        <section className="mt-10 border-t-[1.5px] border-ink">
          {[
            ["Email", user.email],
            ["Member since", new Date(user.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })],
          ].map(([k, v], i) => (
            <div key={k} className="grid grid-cols-[60px_160px_1fr] items-baseline gap-3 border-b border-ink py-4">
              <span className="label !text-[11px]">{"//"} 0{i + 1}</span>
              <span className="label">{k}</span>
              <span className="truncate text-sm">{v}</span>
            </div>
          ))}
        </section>
        <Button
          className="mt-6"
          onClick={async () => {
            await logout();
            router.replace("/");
          }}
        >
          Log out →
        </Button>

        <section className="mt-14">
          <p className="label border-b-[1.5px] border-ink pb-2">[Your data]</p>
          <ul className="mt-2 text-sm leading-relaxed">
            {[
              "Your documents, the text taken from them and your chats are only accessible from your account.",
              "Deleting a document removes its files, extracted text, search data and any answers built on it.",
              "Document text is sent to the AI provider (Google Gemini) only to answer your questions and write summaries.",
            ].map((t, i) => (
              <li key={i} className="grid grid-cols-[60px_1fr] gap-3 border-b border-ink/40 py-3">
                <span className="label !text-[11px]">{"//"} 0{i + 1}</span>
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-14 bg-ink p-6 text-paper">
          <p className="label">[Danger zone]</p>
          <h2 className="display mt-2 text-3xl">Delete account</h2>
          <p className="mt-2 text-sm">Permanently deletes your account, every document and file, and all chats.</p>
          <Button className="mt-5 border-paper bg-paper text-ink hover:bg-ink hover:text-paper" onClick={() => (setTyped(""), setConfirm(true))}>Delete my account</Button>
        </section>
      </div>

      <Modal open={confirm} onClose={() => setConfirm(false)}>
        <p className="label">[Permanent]</p>
        <h2 className="display mt-2 text-2xl">Delete your account?</h2>
        <p className="mt-3 text-sm">Everything is removed for good. This can&apos;t be undone.</p>
        <label className="mt-6 block">
          <span className="label !text-[11px]">Type <b>delete my account</b> to confirm</span>
          <input className={inputClass} value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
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

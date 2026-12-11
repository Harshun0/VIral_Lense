"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError } from "@/lib/api";
import { Logo } from "@/components/logo";
import { Button, Field, inputClass } from "@/components/ui";
import { Asterisk, LetterReveal, Scramble } from "@/components/effects";
import { useAuth } from "@/components/providers";
import { cn } from "@/lib/utils";

function strength(pw: string) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) s++;
  return s;
}

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const { user, setUser } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) router.replace("/app/documents");
  }, [user, router]);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!/^\S+@\S+\.\S+$/.test(email)) e.email = "Enter a valid email";
    if (password.length < 8) e.password = "At least 8 characters";
    if (mode === "signup" && confirm !== password) e.confirm = "Passwords don't match";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      const { user } = mode === "signup" ? await api.signup(email, password) : await api.login(email, password);
      setUser(user);
      router.replace("/app/documents");
    } catch (err) {
      setErrors({ form: err instanceof ApiError ? err.message : "Something went wrong. Please try again." });
    } finally {
      setLoading(false);
    }
  }

  const s = strength(password);
  return (
    <div className="grid min-h-[100svh] lg:grid-cols-2">
      <div className="flex flex-col px-6 py-6 sm:px-10">
        <Logo />
        <div className="mx-auto my-auto w-full max-w-[420px] py-12">
          <p className="label">[{mode === "signup" ? "New account" : "Welcome back"}]</p>
          <h1 className="mt-2 text-6xl sm:text-7xl"><LetterReveal text={mode === "signup" ? "Sign up" : "Log in"} /></h1>

          <form onSubmit={submit} className="mt-10 space-y-7" noValidate>
            <Field label="Email" error={errors.email}>
              <input className={inputClass} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" autoFocus />
            </Field>
            <Field label="Password" error={errors.password}>
              <div className="relative">
                <input className={cn(inputClass, "pr-16")} type={show ? "text" : "password"} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="8+ characters" />
                <button type="button" onClick={() => setShow((v) => !v)} className="label absolute right-0 top-1/2 -translate-y-1/2 !text-[11px] hover:underline">
                  {show ? "Hide" : "Show"}
                </button>
              </div>
              {mode === "signup" && password && (
                <div className="mt-2 flex items-center gap-2">
                  <div className="flex flex-1 gap-1">
                    {[0, 1, 2, 3].map((i) => <div key={i} className={cn("h-1.5 flex-1 border border-ink", i < s && "bg-ink")} />)}
                  </div>
                  <span className="label !text-[10px]">{["Weak", "Weak", "Okay", "Good", "Strong"][s]}</span>
                </div>
              )}
            </Field>
            {mode === "signup" && (
              <Field label="Confirm password" error={errors.confirm}>
                <input className={inputClass} type={show ? "text" : "password"} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
              </Field>
            )}
            {errors.form && <p className="bg-ink px-3 py-2 text-sm text-paper">[!] {errors.form}</p>}
            <Button type="submit" variant="primary" size="lg" className="w-full" loading={loading}>
              {mode === "signup" ? "Create account →" : "Log in →"}
            </Button>
          </form>

          <p className="label mt-8 !text-[11px]">
            {mode === "signup" ? "Already have an account? " : "New here? "}
            <Link href={mode === "signup" ? "/login" : "/signup"} className="underline underline-offset-4 hover:no-underline">
              {mode === "signup" ? "Log in" : "Create an account"}
            </Link>
          </p>
        </div>
      </div>

      <div className="relative hidden flex-col justify-between overflow-hidden bg-ink p-10 text-paper lg:flex">
        <div className="flex justify-between">
          <span className="label">[Private by default]</span>
          <span className="label">{"//"} 2026</span>
        </div>
        <Asterisk spin className="absolute -right-24 top-1/2 size-[30rem] -translate-y-1/2 opacity-15" />
        <div className="relative">
          <Scramble as="p" className="label max-w-sm !text-[13px]" text="Your documents, the text taken from them and your chats are visible only to you. Delete something and it's gone." duration={1400} />
          <p className="display mt-8 text-8xl leading-[0.85]">Ask.<br />Check.<br />Decide.</p>
        </div>
      </div>
    </div>
  );
}

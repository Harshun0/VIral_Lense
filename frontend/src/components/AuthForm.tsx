"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError } from "@/lib/api";
import { Logo } from "@/components/logo";
import { Button, Field, inputClass } from "@/components/ui";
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
    <div className="relative grid min-h-[100svh] place-items-center overflow-hidden px-4 py-10">
      {/* Aurora background */}
      <div aria-hidden className="absolute inset-0 overflow-hidden">
        <motion.div animate={{ x: [0, 80, -40, 0], y: [0, -40, 30, 0] }} transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }} className="absolute -left-40 top-[-10%] size-[38rem] rounded-full bg-violet/30 blur-[120px]" />
        <motion.div animate={{ x: [0, -60, 40, 0], y: [0, 50, -30, 0] }} transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }} className="absolute -right-40 bottom-[-15%] size-[34rem] rounded-full bg-cyan/20 blur-[120px]" />
        <div className="dot-pattern absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
      </div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="glass relative w-full max-w-[420px] rounded-3xl bg-ink-900/70 p-7 shadow-2xl sm:p-9">
        <Logo />
        <h1 className="mt-7 text-2xl font-semibold tracking-tight text-white">{mode === "signup" ? "Create your account" : "Welcome back"}</h1>
        <p className="mt-1 text-sm text-zinc-500">{mode === "signup" ? "Start asking your documents questions in a minute." : "Log in to your documents."}</p>

        <form onSubmit={submit} className="mt-7 space-y-4" noValidate>
          <Field label="Email" error={errors.email}>
            <input className={inputClass} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" autoFocus />
          </Field>
          <Field label="Password" error={errors.password}>
            <div className="relative">
              <input className={cn(inputClass, "pr-11")} type={show ? "text" : "password"} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" />
              <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-zinc-500 hover:text-white" aria-label={show ? "Hide password" : "Show password"}>
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            {mode === "signup" && password && (
              <div className="flex gap-1 pt-1">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className={cn("h-1 flex-1 rounded-full transition", i < s ? (s <= 1 ? "bg-red-400" : s === 2 ? "bg-amber-400" : "bg-emerald-400") : "bg-white/10")} />
                ))}
              </div>
            )}
          </Field>
          {mode === "signup" && (
            <Field label="Confirm password" error={errors.confirm}>
              <input className={inputClass} type={show ? "text" : "password"} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </Field>
          )}
          {errors.form && <p className="rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-sm text-red-200">{errors.form}</p>}
          <Button type="submit" size="lg" className="w-full" loading={loading}>
            {mode === "signup" ? "Create account" : "Log in"}
          </Button>
        </form>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-zinc-500">
          <Lock className="size-3" /> Your documents are visible only to you.
        </p>
        <p className="mt-6 text-center text-sm text-zinc-500">
          {mode === "signup" ? "Already have an account? " : "New here? "}
          <Link href={mode === "signup" ? "/login" : "/signup"} className="font-medium text-violet-300 hover:text-violet-200">
            {mode === "signup" ? "Log in" : "Create an account"}
          </Link>
        </p>
      </motion.div>
    </div>
  );
}

"use client";

import { AnimatePresence, motion } from "motion/react";
import { Loader2, X } from "lucide-react";
import { useEffect, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "ghost" | "outline" | "danger" | "subtle";

export function Button({
  variant = "primary",
  size = "md",
  loading,
  className,
  children,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg"; loading?: boolean }) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={cn(
        "relative inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-violet/60 disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" && "h-8 px-3 text-xs",
        size === "md" && "h-10 px-4 text-sm",
        size === "lg" && "h-12 px-6 text-[15px]",
        variant === "primary" && "bg-accent text-white shadow-[0_8px_30px_-8px_rgba(124,92,255,0.7)] hover:brightness-110 active:scale-[0.98]",
        variant === "outline" && "border border-white/12 bg-white/[0.03] text-white hover:bg-white/[0.07]",
        variant === "ghost" && "text-zinc-300 hover:bg-white/[0.06] hover:text-white",
        variant === "subtle" && "bg-white/[0.06] text-zinc-100 hover:bg-white/[0.1]",
        variant === "danger" && "bg-red-500/90 text-white hover:bg-red-500 active:scale-[0.98]",
        className,
      )}
    >
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

/** Magic UI-style shimmer CTA. */
export function ShimmerButton({ children, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={cn(
        "group relative inline-flex h-12 items-center justify-center gap-2 overflow-hidden rounded-xl px-6 text-[15px] font-medium text-white transition active:scale-[0.98]",
        "bg-[linear-gradient(110deg,#5b3fe0,45%,#a993ff,55%,#5b3fe0)] bg-[length:200%_100%] animate-shimmer",
        "shadow-[0_0_0_1px_rgba(255,255,255,0.12)_inset,0_12px_40px_-10px_rgba(124,92,255,0.9)]",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Badge({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "green" | "amber" | "red" | "violet" | "cyan"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset",
        tone === "neutral" && "bg-white/[0.05] text-zinc-300 ring-white/10",
        tone === "green" && "bg-emerald-500/10 text-emerald-300 ring-emerald-500/25",
        tone === "amber" && "bg-amber-500/10 text-amber-300 ring-amber-500/25",
        tone === "red" && "bg-red-500/10 text-red-300 ring-red-500/25",
        tone === "violet" && "bg-violet/15 text-violet-200 ring-violet/30",
        tone === "cyan" && "bg-cyan/10 text-cyan-200 ring-cyan/25",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("rounded-lg bg-[linear-gradient(90deg,rgba(255,255,255,0.04),rgba(255,255,255,0.09),rgba(255,255,255,0.04))] bg-[length:200%_100%] animate-shimmer", className)} />;
}

export function Modal({ open, onClose, children, className }: { open: boolean; onClose: () => void; children: ReactNode; className?: string }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 grid place-items-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            className={cn("glass relative w-full max-w-md rounded-2xl bg-ink-900/90 p-6 shadow-2xl", className)}
          >
            <button onClick={onClose} className="absolute right-4 top-4 rounded-lg p-1 text-zinc-500 hover:bg-white/5 hover:text-white" aria-label="Close">
              <X className="size-4" />
            </button>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium text-zinc-400">{label}</span>
      {children}
      {error && <span className="block text-xs text-red-300">{error}</span>}
    </label>
  );
}

export const inputClass =
  "h-11 w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 text-sm text-white placeholder:text-zinc-600 outline-none transition focus:border-violet/60 focus:bg-white/[0.05] focus:ring-4 focus:ring-violet/15";

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-white/[0.04] text-zinc-400 ring-1 ring-white/10 animate-float">{icon}</div>
      <h3 className="text-base font-semibold text-white">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-zinc-500">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

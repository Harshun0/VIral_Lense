"use client";

import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { useEffect, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Asterisk } from "./effects";

type Variant = "primary" | "outline" | "ghost" | "danger";

/** Rectangular, mono, uppercase. Outline buttons fill with ink on hover. */
export function Button({
  variant = "outline",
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
        "label relative inline-flex items-center justify-center gap-2 border-[1.5px] border-ink transition-colors duration-150 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-40",
        size === "sm" && "h-8 px-3 !text-[11px]",
        size === "md" && "h-10 px-4",
        size === "lg" && "h-12 px-6 !text-[13px]",
        variant === "primary" && "bg-ink text-paper hover:bg-paper hover:text-ink",
        variant === "outline" && "bg-transparent text-ink hover:bg-ink hover:text-paper",
        variant === "ghost" && "border-transparent text-ink hover:border-ink",
        variant === "danger" && "bg-ink text-paper hover:bg-paper hover:text-ink",
        className,
      )}
    >
      {loading && <span className="animate-caret">▮</span>}
      {children}
    </button>
  );
}

export function Badge({ children, tone = "outline", className }: { children: ReactNode; tone?: "outline" | "solid" | "olive" | "dashed"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 border px-1.5 py-px font-mono text-[10px] font-medium uppercase tracking-wider",
        // group-hover variants keep badges readable inside rows/cards that invert to red on hover.
        tone === "outline" && "border-current/60",
        tone === "solid" && "border-ink bg-ink text-paper group-hover:border-paper group-hover:bg-paper group-hover:text-ink",
        tone === "olive" && "border-olive text-olive group-hover:border-paper group-hover:text-paper",
        tone === "dashed" && "border-dashed border-current",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Loading({ text = "Loading", className }: { text?: string; className?: string }) {
  return (
    <p className={cn("label", className)}>
      {text} <span className="animate-caret">▮</span>
    </p>
  );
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
          <div className="absolute inset-0 bg-paper/85" onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 12, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
            className={cn("relative w-full max-w-md border-[1.5px] border-t-8 border-ink bg-paper p-6", className)}
          >
            <button onClick={onClose} className="absolute right-3 top-3 p-1 text-ink hover:bg-ink hover:text-paper" aria-label="Close">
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
    <label className="block">
      <span className="label block">{label}</span>
      {children}
      {error && <span className="label mt-1 block !text-[11px]">✕ {error}</span>}
    </label>
  );
}

/** Inputs are a single ink underline. */
export const inputClass =
  "h-11 w-full border-0 border-b-[1.5px] border-ink bg-transparent px-0 font-mono text-[15px] text-ink placeholder:text-ink/40 outline-none transition focus:border-b-[3px]";

export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4 border-[1.5px] border-dashed border-ink p-8 sm:flex-row sm:items-center">
      <Asterisk className="size-14 shrink-0" />
      <div className="flex-1">
        <h3 className="display text-2xl">{title}</h3>
        <p className="mt-1 max-w-md text-sm">{text}</p>
      </div>
      {action}
    </div>
  );
}

export function SectionLabel({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("label", className)}>[{children}]</p>;
}

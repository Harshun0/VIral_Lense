"use client";

import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#*/<>+=%&";

/** Text that starts as random glyphs and resolves left to right when it scrolls into view. */
export function Scramble({ text, className, duration = 900, as: Tag = "span" }: { text: string; className?: string; duration?: number; as?: "span" | "p" | "h2" | "h3" }) {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const reduce = useReducedMotion();
  const [out, setOut] = useState(text);

  useEffect(() => {
    if (!inView || reduce) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const settled = Math.floor(p * text.length);
      setOut(
        text
          .split("")
          .map((ch, i) => (i < settled || ch === " " ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]))
          .join(""),
      );
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, reduce, text, duration]);

  return (
    <Tag ref={ref as never} className={className} aria-label={text}>
      <span aria-hidden>{out}</span>
    </Tag>
  );
}

/** Heading whose letters slide up out of a mask one by one. */
export function LetterReveal({ text, className, delay = 0 }: { text: string; className?: string; delay?: number }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  let i = 0;
  return (
    <span ref={ref} className={cn("display inline-block", className)} aria-label={text}>
      {text.split(" ").map((word, w) => (
        <span key={w} className="mr-[0.25em] inline-flex overflow-hidden whitespace-nowrap last:mr-0" aria-hidden>
          {word.split("").map((ch) => {
            const d = delay + i++ * 0.03;
            return (
              <motion.span key={`${w}-${i}`} className="inline-block" initial={{ y: "105%" }} animate={inView ? { y: 0 } : undefined} transition={{ duration: 0.55, delay: d, ease: [0.2, 0.8, 0.2, 1] }}>
                {ch}
              </motion.span>
            );
          })}
        </span>
      ))}
    </span>
  );
}

export function Counter({ value, suffix = "", className }: { value: number; suffix?: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => `${Math.round(v)}${suffix}`);
  useEffect(() => {
    if (inView) animate(mv, value, { duration: 1.6, ease: "easeOut" });
  }, [inView, mv, value]);
  return <motion.span ref={ref} className={className}>{text}</motion.span>;
}

export function Marquee({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex overflow-hidden", className)}>
      <div className="flex w-max shrink-0 animate-marquee">
        {children}
        {children}
      </div>
    </div>
  );
}

/** The brand mark: a heavy six-armed asterisk. */
export function Asterisk({ className, spin }: { className?: string; spin?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" className={cn("fill-current", spin && "animate-spin-slow", className)} aria-hidden>
      <rect x="40" y="0" width="20" height="100" />
      <rect x="40" y="0" width="20" height="100" transform="rotate(60 50 50)" />
      <rect x="40" y="0" width="20" height="100" transform="rotate(-60 50 50)" />
    </svg>
  );
}

export function Clock({ className }: { className?: string }) {
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => {
    const fmt = () => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });
    const first = setTimeout(() => setNow(fmt()), 0);
    const t = setInterval(() => setNow(fmt()), 15000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);
  return <time className={className}>{now ?? "--:--"} IST</time>;
}

export function FadeIn({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.6, delay, ease: [0.2, 0.8, 0.2, 1] }} className={className}>
      {children}
    </motion.div>
  );
}

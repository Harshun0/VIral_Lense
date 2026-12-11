"use client";

import { animate, motion, useInView, useMotionValue, useTransform } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Aceternity-style spotlight: a soft, slowly drifting cone of light. */
export function Spotlight({ className }: { className?: string }) {
  return (
    <motion.div
      aria-hidden
      initial={{ opacity: 0, x: -80, y: -60 }}
      animate={{ opacity: 1, x: 0, y: 0 }}
      transition={{ duration: 1.6, ease: "easeOut" }}
      className={cn("pointer-events-none absolute -top-40 left-1/2 h-[42rem] w-[60rem] -translate-x-1/2", className)}
      style={{ background: "radial-gradient(ellipse at center, rgba(124,92,255,0.28) 0%, rgba(34,211,238,0.08) 35%, transparent 65%)", filter: "blur(10px)" }}
    />
  );
}

/** Aceternity-style background beams: gradient strokes travelling along curved paths. */
export function BackgroundBeams({ className }: { className?: string }) {
  const paths = Array.from({ length: 14 }, (_, i) => {
    const o = i * 34;
    return `M${-380 + o} ${-189 - i * 6}C${-380 + o} ${-189 - i * 6} ${-312 + o} ${216 - i * 6} ${152 + o} ${343 - i * 6}C${616 + o} ${470 - i * 6} ${684 + o} ${875 - i * 6} ${684 + o} ${875 - i * 6}`;
  });
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]", className)}>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 696 316" fill="none" preserveAspectRatio="xMidYMid slice">
        {paths.map((d, i) => (
          <path key={`b${i}`} d={d} stroke="rgba(255,255,255,0.04)" strokeWidth="0.5" />
        ))}
        {paths.map((d, i) => (
          <motion.path
            key={i}
            d={d}
            stroke={`url(#beam-${i})`}
            strokeWidth="0.8"
            strokeLinecap="round"
            initial={{ pathLength: 0.15, pathOffset: 0 }}
            animate={{ pathOffset: [0, 1] }}
            transition={{ duration: 7 + (i % 5) * 1.7, repeat: Infinity, ease: "linear", delay: i * 0.6 }}
          />
        ))}
        <defs>
          {paths.map((_, i) => (
            <linearGradient key={i} id={`beam-${i}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#22d3ee" stopOpacity="0" />
              <stop offset="0.4" stopColor="#22d3ee" />
              <stop offset="0.7" stopColor="#7c5cff" />
              <stop offset="1" stopColor="#7c5cff" stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
      </svg>
    </div>
  );
}

/** Magic UI-style border beam: a light travelling around the card edge. */
export function BorderBeam({ size = 140, duration = 7, className }: { size?: number; duration?: number; className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 rounded-[inherit] [border:1px_solid_transparent] ![mask-clip:padding-box,border-box] ![mask-composite:intersect] [mask:linear-gradient(transparent,transparent),linear-gradient(white,white)]", className)}>
      <div
        className="absolute aspect-square bg-[linear-gradient(to_left,#22d3ee,#7c5cff,transparent)] animate-border-beam"
        style={{ width: size, offsetPath: `rect(0 auto auto 0 round ${size}px)`, animationDuration: `${duration}s` }}
      />
    </div>
  );
}

/** Magic UI-style number ticker. */
export function NumberTicker({ value, suffix = "", className }: { value: number; suffix?: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const mv = useMotionValue(0);
  const rounded = useTransform(mv, (v) => `${Math.round(v).toLocaleString()}${suffix}`);
  useEffect(() => {
    if (inView) animate(mv, value, { duration: 1.8, ease: "easeOut" });
  }, [inView, mv, value]);
  return <motion.span ref={ref} className={className}>{rounded}</motion.span>;
}

export function Marquee({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("group relative flex overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]", className)}>
      <div className="flex w-max shrink-0 animate-marquee gap-4 pr-4 group-hover:[animation-play-state:paused]">
        {children}
        {children}
      </div>
    </div>
  );
}

/** Aceternity-style text generate effect: words fade in from blur. */
export function TextGenerate({ text, className, highlight = [] }: { text: string; className?: string; highlight?: string[] }) {
  return (
    <span className={className}>
      {text.split(" ").map((w, i) => (
        <motion.span
          key={i}
          initial={{ opacity: 0, filter: "blur(10px)", y: 8 }}
          animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
          transition={{ delay: 0.15 + i * 0.07, duration: 0.5 }}
          className={cn("inline-block", highlight.includes(w.replace(/[.,]/g, "")) && "text-gradient")}
        >
          {w}&nbsp;
        </motion.span>
      ))}
    </span>
  );
}

export function FadeIn({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.6, delay, ease: [0.21, 0.47, 0.32, 0.98] }} className={className}>
      {children}
    </motion.div>
  );
}

/** 3D tilt card that follows the pointer. */
export function TiltCard({ children, className }: { children: ReactNode; className?: string }) {
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  return (
    <motion.div
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 1200 }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        ry.set(((e.clientX - r.left) / r.width - 0.5) * 8);
        rx.set(-((e.clientY - r.top) / r.height - 0.5) * 8);
      }}
      onPointerLeave={() => {
        animate(rx, 0);
        animate(ry, 0);
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

"use client";

import { motion } from "motion/react";
import { FileSpreadsheet, FileText, FileType2, Sparkles } from "lucide-react";

/** Magic UI "animated beam"-style diagram: files -> retrieval core -> cited answer. */
export function HowItWorks() {
  const files = [
    { icon: FileText, label: "Contract.pdf", y: 40 },
    { icon: FileSpreadsheet, label: "Q3 Report.pdf", y: 130 },
    { icon: FileType2, label: "Policy.docx", y: 220 },
  ];
  return (
    <div className="glass relative overflow-hidden rounded-3xl p-6 sm:p-10">
      <svg viewBox="0 0 800 260" className="absolute inset-0 h-full w-full" preserveAspectRatio="none" aria-hidden>
        <defs>
          <linearGradient id="hw-beam" x1="0" x2="1">
            <stop offset="0" stopColor="#22d3ee" stopOpacity="0" />
            <stop offset="0.5" stopColor="#22d3ee" />
            <stop offset="1" stopColor="#7c5cff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {files.map((f, i) => {
          const d = `M190 ${f.y} C 300 ${f.y}, 300 130, 400 130`;
          return (
            <g key={i}>
              <path d={d} stroke="rgba(255,255,255,0.08)" strokeWidth="2" fill="none" />
              <motion.path d={d} stroke="url(#hw-beam)" strokeWidth="2.5" fill="none" strokeLinecap="round" initial={{ pathLength: 0.25, pathOffset: 0 }} animate={{ pathOffset: [0, 1] }} transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut", delay: i * 0.5 }} />
            </g>
          );
        })}
        <path d="M400 130 L610 130" stroke="rgba(255,255,255,0.08)" strokeWidth="2" />
        <motion.path d="M400 130 L610 130" stroke="url(#hw-beam)" strokeWidth="2.5" strokeLinecap="round" initial={{ pathLength: 0.3 }} animate={{ pathOffset: [0, 1] }} transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut", delay: 1.2 }} />
      </svg>

      <div className="relative grid min-h-[260px] grid-cols-[1fr_auto_1fr] items-center gap-4">
        <div className="flex flex-col gap-5">
          {files.map(({ icon: Icon, label }) => (
            <div key={label} className="flex w-fit items-center gap-2.5 rounded-xl border border-white/10 bg-ink-850 px-3 py-2 text-xs text-zinc-300 shadow-lg">
              <Icon className="size-4 text-cyan" />
              <span className="hidden sm:inline">{label}</span>
            </div>
          ))}
        </div>
        <motion.div animate={{ boxShadow: ["0 0 30px -6px rgba(124,92,255,0.6)", "0 0 60px -6px rgba(34,211,238,0.7)", "0 0 30px -6px rgba(124,92,255,0.6)"] }} transition={{ duration: 3, repeat: Infinity }} className="grid size-20 place-items-center rounded-2xl bg-accent sm:size-24">
          <Sparkles className="size-8 text-white sm:size-10" />
        </motion.div>
        <div className="justify-self-end rounded-2xl border border-white/10 bg-ink-850 p-4 text-xs leading-relaxed text-zinc-300 shadow-xl sm:max-w-[240px]">
          <p>
            Payment is due within <b className="text-white">45 days</b> of invoice
            <span className="ml-1 rounded-md bg-violet/20 px-1.5 py-0.5 font-mono text-[10px] text-violet-200">1</span>
          </p>
          <p className="mt-2 border-t border-white/5 pt-2 text-[11px] text-zinc-500">Contract.pdf · v2 · p. 12</p>
        </div>
      </div>
    </div>
  );
}

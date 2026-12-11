"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui";
import { Asterisk, Clock, Counter, FadeIn, LetterReveal, Marquee, Scramble } from "@/components/effects";
import { UseCases } from "@/components/landing/UseCases";
import { useAuth } from "@/components/providers";

const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#features", label: "Features" },
  { href: "#use-cases", label: "Use cases" },
];

function Nav() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const cta = user ? { href: "/app/documents", label: "Open app" } : { href: "/signup", label: "Get started" };
  return (
    <header className="relative z-40 flex items-center justify-between px-5 py-5 sm:px-10">
      <Logo />
      <nav className="hidden items-center gap-8 md:flex">
        {LINKS.map((l) => (
          <a key={l.href} href={l.href} className="label hover:underline hover:underline-offset-4">{l.label}</a>
        ))}
        {!user && <Link href="/login" className="label hover:underline hover:underline-offset-4">Log in</Link>}
        <Link href={cta.href}><Button size="sm">{cta.label}</Button></Link>
      </nav>
      <button className="label md:hidden" onClick={() => setOpen(true)}>Menu</button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ y: "-100%" }} animate={{ y: 0 }} exit={{ y: "-100%" }} transition={{ duration: 0.45, ease: [0.7, 0, 0.2, 1] }} className="fixed inset-0 z-50 flex flex-col bg-ink p-6 text-paper">
            <div className="flex justify-between">
              <span className="display text-lg">DocuLens</span>
              <button className="label" onClick={() => setOpen(false)}>Close</button>
            </div>
            <div className="mt-16 flex flex-col gap-3">
              {[...LINKS, ...(user ? [] : [{ href: "/login", label: "Log in" }]), cta].map((l) => (
                <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="display text-5xl">{l.label}</a>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

function ProductPreview() {
  return (
    <div className="mx-5 bg-ink text-paper sm:mx-10">
      <div className="flex items-center justify-between border-b border-paper/30 px-5 py-3">
        <span className="label">DocuLens — Leave questions</span>
        <span className="label">● Live</span>
      </div>
      <div className="grid md:grid-cols-[1fr_340px]">
        <div className="space-y-6 p-5 sm:p-8">
          <p className="ml-auto w-fit max-w-[80%] border border-paper px-4 py-2.5 text-sm">How many paid leaves do new employees get in their first year?</p>
          <div className="max-w-[90%] border-l-2 border-paper pl-4 text-sm leading-relaxed">
            New employees get <b>18 days</b> of annual paid leave in their first year
            <span className="mx-1 inline-block bg-paper px-1 text-[10px] text-ink">1</span>, plus 6 days of sick leave
            <span className="mx-1 inline-block border border-paper px-1 text-[10px]">1</span>. Unused leave can&apos;t be carried forward in year one
            <span className="mx-1 inline-block border border-paper px-1 text-[10px]">1</span>.
          </div>
          <div className="max-w-[90%] border border-dashed border-paper/70 px-4 py-3 text-sm">
            <span className="label">[ Not found in your documents ]</span>
            <p className="mt-1 opacity-80">Nothing you uploaded mentions bonus payouts.</p>
          </div>
        </div>
        <aside className="border-t border-paper/30 p-5 md:border-l md:border-t-0">
          <p className="label">[Sources]</p>
          <div className="mt-4 border-t border-paper pt-3">
            <div className="flex justify-between text-xs">
              <span className="font-bold">{"//"} 01 LEAVE-POLICY.PDF</span>
              <span>V2 — P. 2</span>
            </div>
            <table className="mt-3 w-full text-xs">
              <thead>
                <tr className="border-b border-paper text-left"><th className="py-1.5 font-bold">CATEGORY</th><th className="py-1.5 font-bold">PAID LEAVE</th></tr>
              </thead>
              <tbody>
                <tr className="bg-paper text-ink"><td className="px-1 py-1.5">New employee</td><td className="py-1.5">18 days</td></tr>
                <tr className="border-b border-paper/40"><td className="py-1.5">Permanent</td><td className="py-1.5">24 days</td></tr>
              </tbody>
            </table>
          </div>
        </aside>
      </div>
    </div>
  );
}

const FEATURES = [
  { title: "Every answer has a source", text: "Each claim links to the document, version and page it came from. No source, no answer.", tags: ["Citations", "Page numbers"] },
  { title: "Private by default", text: "Your files, the text taken from them and your chats are only ever visible to you.", tags: ["Per-user", "No sharing"] },
  { title: "Always the latest version", text: "Upload a new version and the old one stops answering, right away.", tags: ["Versions"] },
  { title: "Tables stay tables", text: "Rows and column headers are kept together, so numbers never lose their labels.", tags: ["PDF tables", "DOCX tables"] },
  { title: "Know what's inside", text: "Every upload gets a short summary and topics, and a warning if it contains text aimed at AI tools.", tags: ["Summary", "Warnings"] },
  { title: "Delete means deleted", text: "The file, everything extracted from it and answers built on it are removed.", tags: ["Files", "Search data", "Answers"] },
];

export default function Landing() {
  return (
    <div className="overflow-x-clip">
      <Nav />

      {/* Hero */}
      <section className="px-5 pt-6 sm:px-10 sm:pt-10">
        <div className="grid gap-8 lg:grid-cols-[1fr_280px] lg:items-start">
          <h1 className="text-[15.2vw] leading-[0.82] lg:text-[12.5vw]">
            <LetterReveal text="DocuLens" />
          </h1>
          <div className="flex flex-col gap-5 lg:items-end lg:pt-4 lg:text-right">
            <Asterisk spin className="hidden size-10 lg:block" />
            <Scramble as="p" className="label max-w-[280px] !text-[13px] lg:text-justify" text="Ask your documents. Get answers you can check, page by page." />
            <div className="flex items-center gap-4 lg:justify-end">
              <span className="label">● ● ●</span>
              <Clock className="label" />
            </div>
          </div>
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/signup"><Button variant="primary" size="lg">Get started →</Button></Link>
          <a href="#how"><Button size="lg">How it works</Button></a>
        </div>
      </section>

      <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }} className="mt-14">
        <ProductPreview />
      </motion.div>

      {/* About */}
      <section className="grid gap-8 px-5 py-24 sm:px-10 md:grid-cols-[1fr_2fr_1fr]">
        <p className="label">[About]</p>
        <div className="space-y-5 text-[13px] uppercase leading-relaxed tracking-wide sm:text-justify">
          <Scramble as="p" text="Built for people who make real decisions from their documents: contracts, policies, manuals and reports." />
          <Scramble as="p" text="Upload them, ask in plain language, and every answer shows the exact page it came from. If it isn't there, we say so." duration={1300} />
        </div>
        <div className="flex flex-col items-start justify-between gap-10 md:items-end">
          <p className="label">{"//"} 2026</p>
          <Asterisk spin className="size-24 md:size-32" />
        </div>
      </section>

      <Marquee className="border-y-[1.5px] border-ink py-4">
        {["Contracts", "Policies", "Manuals", "Reports", "Invoices", "Handbooks", "Agreements"].map((t) => (
          <span key={t} className="display flex items-center gap-6 pr-6 text-5xl sm:text-7xl">
            {t} <Asterisk className="size-8 sm:size-12" />
          </span>
        ))}
      </Marquee>

      {/* How it works */}
      <section id="how" className="scroll-mt-10 px-5 py-24 sm:px-10">
        <p className="label">[How it works]</p>
        <h2 className="mt-3 text-5xl sm:text-7xl md:text-8xl"><LetterReveal text="Upload. Ask. Check." /></h2>
        <div className="mt-12 border-t-[1.5px] border-ink">
          {[
            ["Upload", "PDFs with tables, Word files or plain text. We read them page by page and keep every table with its headers."],
            ["Ask", "Ask a question in plain language, across all your documents or only the ones you pick."],
            ["Check", "Every claim has a numbered source. Click it to see the exact passage, version and page, or open the page itself."],
          ].map(([t, d], i) => (
            <FadeIn key={t} delay={i * 0.08} className="grid gap-3 border-b border-ink py-7 sm:grid-cols-[120px_1fr_2fr] sm:items-baseline">
              <span className="label">{"//"} 0{i + 1}</span>
              <span className="display text-4xl">{t}</span>
              <p className="text-sm leading-relaxed">{d}</p>
            </FadeIn>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-10 px-5 pb-24 sm:px-10">
        <p className="label">[Features]</p>
        <h2 className="mt-3 text-5xl sm:text-7xl md:text-8xl"><LetterReveal text="No source, no answer" /></h2>
        <div className="mt-12 border-t-[1.5px] border-ink">
          {FEATURES.map((f, i) => (
            <div key={f.title} className="group grid gap-3 border-b border-ink px-0 py-6 transition-colors duration-200 hover:bg-ink hover:px-4 hover:text-paper sm:grid-cols-[120px_1.4fr_2fr_40px] sm:items-center">
              <span className="label">{"//"} 0{i + 1}</span>
              <span className="display text-2xl sm:text-3xl">{f.title}</span>
              <div>
                <p className="text-sm leading-relaxed">{f.text}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {f.tags.map((t) => (
                    <span key={t} className="border border-current px-1.5 text-[10px] uppercase tracking-wider">{t}</span>
                  ))}
                </div>
              </div>
              <span className="display hidden -translate-x-3 text-2xl opacity-0 transition duration-200 group-hover:translate-x-0 group-hover:opacity-100 sm:block">→</span>
            </div>
          ))}
        </div>
      </section>

      {/* Stats */}
      <section className="grid border-y-[1.5px] border-ink sm:grid-cols-3">
        {[
          { v: 100, s: "%", label: "Answers with a source, or no answer at all" },
          { v: 3, s: "", label: "File types: PDF, DOCX, TXT" },
          { v: 0, s: "", label: "Documents ever shown to another user" },
        ].map((x, i) => (
          <div key={x.label} className={`px-5 py-10 sm:px-10 ${i > 0 ? "border-t-[1.5px] border-ink sm:border-l-[1.5px] sm:border-t-0" : ""}`}>
            <Scramble as="p" className="label" text={x.label} />
            <Counter value={x.v} suffix={x.s} className="display mt-4 block text-7xl" />
          </div>
        ))}
      </section>

      {/* Use cases */}
      <section id="use-cases" className="scroll-mt-10 py-24">
        <div className="px-5 sm:px-10">
          <p className="label">[Use cases]</p>
          <h2 className="mb-12 mt-3 text-5xl sm:text-7xl md:text-8xl"><LetterReveal text="Docs you rely on" /></h2>
        </div>
        <UseCases />
      </section>

      {/* Footer */}
      <footer className="bg-ink px-5 pb-8 pt-16 text-paper sm:px-10">
        <div className="flex flex-col justify-between gap-10 md:flex-row md:items-end">
          <div>
            <h2 className="text-6xl sm:text-8xl"><LetterReveal text="Let's ask" /></h2>
            <Link href="/signup" className="label mt-6 inline-block underline underline-offset-4 hover:no-underline">Create your account →</Link>
          </div>
          <div className="grid grid-cols-2 gap-x-12 gap-y-2">
            {LINKS.map((l) => <a key={l.href} href={l.href} className="label hover:underline">{l.label}</a>)}
            <Link href="/login" className="label hover:underline">Log in</Link>
            <Link href="/signup" className="label hover:underline">Sign up</Link>
          </div>
        </div>
        <div className="mt-16 flex items-end justify-between border-t border-paper/40 pt-6">
          <span className="display text-[13vw] leading-none sm:text-[9vw]">DocuLens</span>
          <div className="label text-right !text-[11px]">
            <p>© DocuLens 2026</p>
            <p>Built for ViralLens</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

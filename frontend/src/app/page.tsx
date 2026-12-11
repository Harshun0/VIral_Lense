"use client";

import Link from "next/link";
import { motion, useScroll, useTransform } from "motion/react";
import { ArrowRight, FileCheck2, History, Layers, Lock, ScanSearch, ShieldCheck, Table2, Trash2 } from "lucide-react";
import { Logo } from "@/components/logo";
import { Button, ShimmerButton } from "@/components/ui";
import { BackgroundBeams, BorderBeam, FadeIn, Marquee, NumberTicker, Spotlight, TextGenerate, TiltCard } from "@/components/effects";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { UseCases } from "@/components/landing/UseCases";
import { useAuth } from "@/components/providers";

function Nav() {
  const { scrollY } = useScroll();
  const bg = useTransform(scrollY, [0, 80], ["rgba(7,7,10,0)", "rgba(12,12,18,0.75)"]);
  const border = useTransform(scrollY, [0, 80], ["rgba(255,255,255,0)", "rgba(255,255,255,0.08)"]);
  const { user } = useAuth();
  return (
    <motion.header style={{ backgroundColor: bg, borderColor: border }} className="fixed inset-x-0 top-3 z-40 mx-auto flex w-[min(94vw,1100px)] items-center justify-between rounded-2xl border px-4 py-2.5 backdrop-blur-xl">
      <Logo />
      <nav className="hidden items-center gap-7 text-sm text-zinc-400 md:flex">
        <a href="#how" className="transition hover:text-white">How it works</a>
        <a href="#features" className="transition hover:text-white">Features</a>
        <a href="#use-cases" className="transition hover:text-white">Use cases</a>
      </nav>
      <div className="flex items-center gap-2">
        {user ? (
          <Link href="/app/documents"><Button size="sm">Open app <ArrowRight className="size-3.5" /></Button></Link>
        ) : (
          <>
            <Link href="/login"><Button size="sm" variant="ghost">Log in</Button></Link>
            <Link href="/signup"><Button size="sm">Get started</Button></Link>
          </>
        )}
      </div>
    </motion.header>
  );
}

function ProductPreview() {
  return (
    <TiltCard className="relative mx-auto mt-16 w-full max-w-5xl">
      <div className="absolute -inset-6 rounded-[2rem] bg-accent opacity-20 blur-3xl" />
      <div className="glass relative overflow-hidden rounded-3xl bg-ink-900/80 shadow-2xl">
        <BorderBeam size={220} duration={9} />
        <div className="flex items-center gap-1.5 border-b border-white/5 px-4 py-3">
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="ml-3 text-xs text-zinc-500">DocuLens · Leave questions</span>
        </div>
        <div className="grid md:grid-cols-[1fr_300px]">
          <div className="space-y-4 p-5 sm:p-7">
            <div className="ml-auto w-fit max-w-[80%] rounded-2xl rounded-br-md bg-accent px-4 py-2.5 text-sm text-white">How many paid leaves do new employees get in their first year?</div>
            <div className="max-w-[88%] rounded-2xl rounded-bl-md border border-white/10 bg-white/[0.03] px-4 py-3 text-sm leading-relaxed text-zinc-200">
              New employees get <b className="text-white">18 days</b> of annual paid leave in their first year
              <span className="mx-1 rounded-md bg-violet/25 px-1.5 py-0.5 font-mono text-[10px] text-violet-100 ring-1 ring-violet/50">1</span>, plus 6 days of sick leave
              <span className="mx-1 rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">1</span>. Unused leave can&apos;t be carried forward in year one
              <span className="mx-1 rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">1</span>.
            </div>
            <div className="max-w-[88%] rounded-2xl border border-dashed border-white/10 px-4 py-3 text-sm text-zinc-400">
              <span className="font-medium text-zinc-300">I couldn&apos;t find this in your documents.</span> Nothing you uploaded mentions bonus payouts.
            </div>
          </div>
          <aside className="border-t border-white/5 bg-black/20 p-5 md:border-l md:border-t-0">
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Sources</p>
            <div className="rounded-xl border border-violet/40 bg-violet/[0.07] p-3 shadow-[0_0_24px_-10px_rgba(124,92,255,0.8)]">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-white">Leave Policy.pdf</span>
                <span className="text-zinc-400">v2 · p. 2</span>
              </div>
              <div className="md-table mt-2.5">
                <table>
                  <thead><tr><th>Category</th><th>Paid leave</th></tr></thead>
                  <tbody>
                    <tr className="bg-violet/15"><td>New employee</td><td>18 days</td></tr>
                    <tr><td>Permanent</td><td>24 days</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </TiltCard>
  );
}

const FEATURES = [
  { icon: FileCheck2, title: "Every answer has a source", text: "Each claim links to the document, version and page it came from. No source, no answer.", span: "md:col-span-2" },
  { icon: Lock, title: "Private by default", text: "Your files, the text pulled from them and your chats are only ever visible to you.", span: "" },
  { icon: History, title: "Always the latest version", text: "Upload a new version and the old one stops answering, right away.", span: "" },
  { icon: Table2, title: "Tables stay tables", text: "Rows and column headers are kept together, so numbers never lose their labels.", span: "md:col-span-2" },
  { icon: ScanSearch, title: "Know what's inside", text: "Every upload gets a short summary and key topics, plus a warning if it contains text aimed at AI tools.", span: "md:col-span-2" },
  { icon: Trash2, title: "Delete means deleted", text: "The file, everything extracted from it and answers built on it are removed.", span: "" },
];

export default function Landing() {
  return (
    <div className="relative overflow-x-clip">
      <Nav />

      {/* Hero */}
      <section className="relative flex min-h-[100svh] flex-col items-center px-4 pb-24 pt-36 text-center">
        <div className="dot-pattern absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_70%)]" />
        <Spotlight />
        <BackgroundBeams className="opacity-80" />
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="relative mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs text-zinc-300 backdrop-blur">
          <ShieldCheck className="size-3.5 text-cyan" /> Answers you can check, page by page
        </motion.div>
        <h1 className="relative max-w-4xl text-4xl font-semibold leading-[1.05] tracking-[-0.035em] text-white sm:text-6xl md:text-7xl">
          <TextGenerate text="Ask your documents. Get answers you can trust." highlight={["trust"]} />
        </h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }} className="relative mt-6 max-w-xl text-base text-zinc-400 sm:text-lg">
          Upload contracts, policies and reports. Ask in plain language. Every answer points to the exact page it came from, and says so when the answer isn&apos;t there.
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1 }} className="relative mt-9 flex flex-wrap justify-center gap-3">
          <Link href="/signup"><ShimmerButton>Get started free <ArrowRight className="size-4 transition group-hover:translate-x-0.5" /></ShimmerButton></Link>
          <a href="#how"><Button size="lg" variant="outline">See how it works</Button></a>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.3, duration: 0.8 }} className="relative w-full">
          <ProductPreview />
        </motion.div>
      </section>

      {/* Stats */}
      <section className="mx-auto grid max-w-5xl grid-cols-1 gap-4 px-4 sm:grid-cols-3">
        {[
          { v: 100, s: "%", label: "of answers come with sources, or don't come at all" },
          { v: 3, s: "", label: "file types: PDF, DOCX and plain text" },
          { v: 0, s: "", label: "documents ever shown to another user" },
        ].map((x) => (
          <FadeIn key={x.label} className="glass rounded-2xl p-6 text-center">
            <NumberTicker value={x.v} suffix={x.s} className="text-4xl font-semibold tracking-tight text-gradient" />
            <p className="mt-2 text-sm text-zinc-500">{x.label}</p>
          </FadeIn>
        ))}
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-5xl scroll-mt-24 px-4 py-28">
        <FadeIn className="mb-10 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan">How it works</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Upload. Ask. Check the source.</h2>
        </FadeIn>
        <FadeIn><HowItWorks /></FadeIn>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            ["1", "Upload", "PDFs with tables, Word files or plain text. We read them page by page."],
            ["2", "Ask", "Ask a question in plain language, across all documents or just a few."],
            ["3", "Verify", "Click any citation to see the exact passage and open the page."],
          ].map(([n, t, d], i) => (
            <FadeIn key={n} delay={i * 0.1} className="rounded-2xl border border-white/5 bg-white/[0.02] p-5">
              <span className="font-mono text-xs text-violet-300">0{n}</span>
              <h3 className="mt-1 font-semibold text-white">{t}</h3>
              <p className="mt-1 text-sm text-zinc-500">{d}</p>
            </FadeIn>
          ))}
        </div>
      </section>

      {/* Features: bento grid */}
      <section id="features" className="mx-auto max-w-5xl scroll-mt-24 px-4 pb-28">
        <FadeIn className="mb-10 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan">Built for decisions</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">A wrong answer is worse than no answer</h2>
        </FadeIn>
        <div className="grid auto-rows-[minmax(170px,auto)] gap-4 md:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text, span }, i) => (
            <FadeIn key={title} delay={(i % 3) * 0.08} className={span}>
              <div className="glass group relative h-full overflow-hidden rounded-3xl p-6 transition duration-300 hover:-translate-y-1 hover:border-white/15">
                <div className="absolute -right-10 -top-10 size-40 rounded-full bg-violet/10 blur-3xl transition group-hover:bg-cyan/15" />
                <span className="relative grid size-11 place-items-center rounded-xl bg-white/[0.06] text-white ring-1 ring-white/10 transition group-hover:scale-110">
                  <Icon className="size-5" />
                </span>
                <h3 className="relative mt-5 text-lg font-semibold text-white">{title}</h3>
                <p className="relative mt-1.5 text-sm leading-relaxed text-zinc-400">{text}</p>
              </div>
            </FadeIn>
          ))}
        </div>
      </section>

      {/* Use cases */}
      <section id="use-cases" className="scroll-mt-24 pb-24">
        <FadeIn className="mb-10 px-4 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan">Use cases</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">For the documents you actually rely on</h2>
        </FadeIn>
        <UseCases />
        <Marquee className="mt-12">
          {["Contracts", "Policies", "Manuals", "Annual reports", "Invoices", "SOPs", "Research papers", "Agreements", "Handbooks", "Tenders"].map((t) => (
            <span key={t} className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-sm text-zinc-400">
              <Layers className="size-3.5 text-violet-300" /> {t}
            </span>
          ))}
        </Marquee>
      </section>

      {/* CTA */}
      <section className="relative mx-4 mb-16 overflow-hidden rounded-[2rem] border border-white/10 px-6 py-20 text-center sm:mx-auto sm:max-w-5xl">
        <div className="dot-pattern absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-[radial-gradient(ellipse_at_bottom,rgba(124,92,255,0.3),transparent_70%)]" />
        <FadeIn className="relative">
          <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-5xl">
            Your documents, <span className="text-gradient">finally answerable.</span>
          </h2>
          <p className="mx-auto mt-4 max-w-md text-zinc-400">Free to try. Your files stay yours, and leave completely when you delete them.</p>
          <Link href="/signup" className="mt-8 inline-block"><ShimmerButton>Create your account <ArrowRight className="size-4" /></ShimmerButton></Link>
        </FadeIn>
      </section>

      <footer className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 border-t border-white/5 px-4 py-8 text-xs text-zinc-600 sm:flex-row">
        <Logo />
        <p>Built for the ViralLens take-home · {new Date().getFullYear()}</p>
      </footer>
    </div>
  );
}

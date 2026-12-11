"use client";

import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, EffectCoverflow, Pagination } from "swiper/modules";
import { Briefcase, HeartHandshake, LineChart, Wrench } from "lucide-react";
import "swiper/css";
import "swiper/css/effect-coverflow";
import "swiper/css/pagination";

const CASES = [
  { icon: Briefcase, title: "Legal contracts", q: "What's the termination notice period?", a: "Either party may terminate with 60 days' written notice", src: "MSA-Acme.pdf · p. 9" },
  { icon: HeartHandshake, title: "HR policies", q: "How much paid leave do new joiners get?", a: "New employees get 18 days of annual paid leave in their first year", src: "Leave Policy.pdf · v2 · p. 2" },
  { icon: LineChart, title: "Finance reports", q: "What was Q3 operating margin?", a: "Operating margin for Q3 was 14.2%, up from 11.8% in Q2", src: "Q3 Report.pdf · p. 31" },
  { icon: Wrench, title: "Product manuals", q: "How do I reset the device?", a: "Hold the power button for 10 seconds until the LED blinks blue", src: "X200 Manual.pdf · p. 47" },
];

export function UseCases() {
  return (
    <Swiper
      modules={[Autoplay, EffectCoverflow, Pagination]}
      effect="coverflow"
      centeredSlides
      loop
      grabCursor
      slidesPerView="auto"
      autoplay={{ delay: 3200, disableOnInteraction: false }}
      coverflowEffect={{ rotate: 0, stretch: 0, depth: 140, modifier: 1.4, slideShadows: false }}
      pagination={{ clickable: true }}
      className="!pb-12 [--swiper-pagination-bullet-inactive-color:#fff] [--swiper-pagination-color:#7c5cff]"
    >
      {[...CASES, ...CASES].map(({ icon: Icon, title, q, a, src }, i) => (
        <SwiperSlide key={i} className="!w-[min(84vw,380px)]">
          <div className="glass h-full rounded-3xl bg-ink-900/80 p-6">
            <div className="mb-5 flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-white/[0.06] text-cyan ring-1 ring-white/10">
                <Icon className="size-5" />
              </span>
              <h3 className="font-semibold text-white">{title}</h3>
            </div>
            <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-accent px-3.5 py-2 text-sm text-white">{q}</div>
            <div className="mt-3 max-w-[92%] rounded-2xl rounded-bl-md border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-zinc-200">
              {a}
              <span className="ml-1.5 rounded-md bg-violet/20 px-1.5 py-0.5 font-mono text-[10px] text-violet-200">1</span>
              <div className="mt-2 border-t border-white/5 pt-2 text-[11px] text-zinc-500">{src}</div>
            </div>
          </div>
        </SwiperSlide>
      ))}
    </Swiper>
  );
}

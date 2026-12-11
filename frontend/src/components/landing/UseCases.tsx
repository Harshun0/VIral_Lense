"use client";

import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, EffectCoverflow, Pagination } from "swiper/modules";
import "swiper/css";
import "swiper/css/effect-coverflow";
import "swiper/css/pagination";

const CASES = [
  { tag: "Legal", title: "Contracts", q: "What's the termination notice period?", a: "Either party may terminate with 60 days' written notice", src: "MSA-ACME.PDF — P. 9" },
  { tag: "HR", title: "Policies", q: "How much paid leave do new joiners get?", a: "New employees get 18 days of annual paid leave in their first year", src: "LEAVE-POLICY.PDF — V2 — P. 2" },
  { tag: "Finance", title: "Reports", q: "What was the Q3 operating margin?", a: "Operating margin for Q3 was 14.2%, up from 11.8% in Q2", src: "Q3-REPORT.PDF — P. 31" },
  { tag: "Product", title: "Manuals", q: "How do I reset the device?", a: "Hold the power button for 10 seconds until the LED blinks blue", src: "X200-MANUAL.PDF — P. 47" },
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
      autoplay={{ delay: 3000, disableOnInteraction: false }}
      coverflowEffect={{ rotate: 0, stretch: 0, depth: 120, modifier: 1.2, slideShadows: false }}
      pagination={{ clickable: true }}
      className="!pb-12 [--swiper-pagination-bullet-border-radius:0] [--swiper-pagination-bullet-inactive-color:#d10a00] [--swiper-pagination-color:#d10a00]"
    >
      {[...CASES, ...CASES].map((c, i) => (
        <SwiperSlide key={i} className="!w-[min(84vw,400px)]">
          <article className="h-full border-[1.5px] border-ink bg-paper p-6">
            <div className="flex items-center justify-between">
              <span className="label">{"//"} 0{(i % CASES.length) + 1}</span>
              <span className="label">[{c.tag}]</span>
            </div>
            <h3 className="display mt-4 text-5xl">{c.title}</h3>
            <div className="mt-6 border-t border-ink/40 pt-4">
              <p className="label !text-[11px] opacity-70">Q.</p>
              <p className="text-sm">{c.q}</p>
            </div>
            <div className="mt-4 border-t border-ink/40 pt-4">
              <p className="label !text-[11px] opacity-70">A.</p>
              <p className="text-sm">
                {c.a} <span className="ml-1 inline-block border border-ink px-1 text-[10px]">1</span>
              </p>
              <p className="label mt-3 !text-[11px]">↳ {c.src}</p>
            </div>
          </article>
        </SwiperSlide>
      ))}
    </Swiper>
  );
}

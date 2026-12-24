"use client";

import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import VettingColumns from "@/components/us/VettingColumns";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

const BEAT = {
  index: "003",
  eyebrow: "The standard",
  title: "Measured on what stands.",
  content:
    "Renders of things that never got built don't count. We look at what was approved, what was built and what's still standing, and then we call the people who worked with them.",
};

/** U4: 003 "Measured on what stands." Text on the left, its animated drawing on the right. */
export function GenesisStandard() {
  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        rowRef.current,
        { opacity: 0, y: 40 },
        {
          opacity: 1,
          y: 0,
          duration: 1.2,
          ease: "power2.out",
          scrollTrigger: { trigger: rowRef.current, start: "top 80%", toggleActions: "play none none reverse" },
        }
      );
    });
    return () => ctx.revert();
  }, []);

  return (
    <section className="w-full px-6 relative z-10">
      <div className="container mx-auto max-w-7xl relative z-10">
        <div ref={rowRef} className="w-full border-t border-[var(--border-strong)] pt-10 md:pt-14 pb-20 md:pb-28">
          <div className="flex flex-col md:flex-row md:items-start gap-10 md:gap-16">
            <div className="md:w-[38%] shrink-0 flex flex-col">
              <div className="flex items-baseline gap-4 mb-8">
                <span className="font-mono-sos text-[10px] tracking-[0.4em] text-[var(--color-orange)]">{BEAT.index}</span>
                <span className="font-mono-sos text-[10px] tracking-[0.4em] uppercase text-[var(--text-faint)]">{BEAT.eyebrow}</span>
              </div>
              <h3 className="font-display text-3xl md:text-5xl font-normal mb-8 text-[var(--text-primary)] tracking-tighter leading-[0.95]">
                {BEAT.title}
              </h3>
              <p className="font-inter text-[var(--text-muted)] text-base md:text-lg leading-relaxed font-light">{BEAT.content}</p>
            </div>
            <div className="md:w-[62%] w-full">
              <VettingColumns />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

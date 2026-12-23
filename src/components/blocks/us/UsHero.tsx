"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { all, clamp, drive, isCalm, range, trackPointer } from "@/components/story/engine";

function play(stage: HTMLElement) {
  const calm = isCalm();
  const sea = stage.querySelector<HTMLElement>(".sea")!, words = stage.querySelector<HTMLElement>(".us")!, [u, s] = all(stage, "h1 span");
  const { point, stop } = trackPointer();
  const stopDrive = drive(stage, ({ p, W, H }) => {
    if (!calm) {
      const dx = (clamp(point.x / W) - 0.5) * -26, dy = (clamp(point.y / H) - 0.5) * -18;
      sea.style.transform = `translate(${dx}px,${dy + p * H * 0.04}px) scale(${1.02 + p * 0.2})`;
      u.style.transform = `translateX(${-p * W * 0.3}px)`;
      s.style.transform = `translateX(${p * W * 0.3}px)`;
    }
    words.style.opacity = String(1 - range(p, 0.5, 0.95));
  });
  return () => {
    stop();
    stopDrive();
  };
}

/** U1: a giant US over a dark sea. The letters part as you scroll. */
export default function UsHero() {
  const stage = useRef<HTMLElement>(null);
  useEffect(() => (stage.current ? play(stage.current) : undefined), []);
  return (
    <section ref={stage} className="stage hero">
      <div className="pin">
        <Image className="sea" src="/story/sea.webp" alt="Dark sea at last light, a strip of glow on the horizon" fill sizes="112vw" preload style={{ inset: "-6%", width: "112%", height: "112%" }} />
        <div className="veil" />
        <div className="us">
          <h1 className="t-editorial" aria-label="Us"><span>U</span><span>S</span></h1>
          <p className="t-mono">The Anatomy of a Second Opinion</p>
        </div>
      </div>
    </section>
  );
}

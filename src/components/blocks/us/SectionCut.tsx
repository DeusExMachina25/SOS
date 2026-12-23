"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Hud from "@/components/story/Hud";
import { all, drive, lerp, moveHud, range, smooth } from "@/components/story/engine";

function play(stage: HTMLElement) {
  const render = stage.querySelector<HTMLElement>(".house img")!, blade = stage.querySelector<HTMLElement>(".blade")!, behind = all(stage, ".lines, .poche");
  return drive(stage, ({ p, H }) => {
    moveHud(stage, p, H);
    const x = lerp(2, 100, smooth(range(p, 0.06, 0.9)));
    render.style.clipPath = `inset(0 0 0 ${x}%)`;
    behind.forEach((e) => (e.style.clipPath = `inset(0 ${100 - x}% 0 0)`));
    blade.style.left = `${x}%`;
    blade.style.opacity = String(range(p, 0, 0.06) * (1 - range(p, 0.92, 1)));
  });
}

/**
 * U2: The Genesis. A blade crosses the render: the picture stays on its right,
 * the section drawing it was hiding appears on its left. The two images are
 * drawn from the same view, so they must keep the same size and crop.
 */
export default function SectionCut() {
  const stage = useRef<HTMLElement>(null);
  useEffect(() => (stage.current ? play(stage.current) : undefined), []);
  return (
    <>
      <section className="genesis">
        <h2 className="t-display">The Genesis.</h2>
        <p className="t-mono">How we arrived here</p>
        <i aria-hidden="true" />
      </section>
      <section ref={stage} className="stage cut">
        <div className="pin">
          <Hud />
          <div className="house">
            <Image src="/story/render.webp" alt="Render of a two-storey house with a planted roof, set among old columns and a stream" width={848} height={660} loading="eager" />
            <div className="lines" aria-hidden="true" />
            <svg className="poche" viewBox="0 0 848 660" aria-hidden="true">
              <defs>
                <pattern id="sos-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <rect width="6" height="6" fill="var(--bg)" />
                  <path d="M0 0V6" stroke="var(--ink)" strokeWidth="2.4" />
                </pattern>
              </defs>
              <g fill="url(#sos-hatch)" stroke="var(--ink)" strokeWidth="2.2" strokeLinejoin="round">
                <path d="M270 157L358 188L584 166V183L358 204L270 173Z" />
                <path d="M212 258L288 303L440 287L483 308L627 292V306L484 325L440 301L288 319L212 275Z" />
                <path d="M212 366L294 414L440 396L487 419L625 392V404L487 432L440 409L294 429L212 379Z" />
              </g>
              <g fill="none" stroke="var(--clay)" strokeWidth="2.4" strokeDasharray="9 7">
                <path d="M302 316L436 302V392L302 408Z" />
                <path d="M302 408L436 302" strokeWidth="1.2" />
              </g>
            </svg>
            <div className="blade" aria-hidden="true" />
          </div>
          <div className="aside">
            <p className="t-mono">Why we built it</p>
            <h3 className="t-display">Every render hides a section.</h3>
            <p>
              Most advice on a project comes attached to something being sold. Here, at the second opinion, we focus on the whole service, given in
              plain words by someone who has built the thing before.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}

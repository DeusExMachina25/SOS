"use client";

import { useEffect, useRef } from "react";
import { all, clamp, drive, isCalm, starPath, trackPointer } from "@/components/story/engine";

function play(stage: HTMLElement) {
  const calm = isCalm();
  const card = stage.querySelector<HTMLElement>(".card")!, prize = stage.querySelector<SVGElement>(".prize")!, pin = stage.querySelector<HTMLElement>(".pin")!;
  const pupils = all(stage, ".pupil");
  const { point, stop } = trackPointer();
  let x = 0, y = 0;

  const stopDrive = drive(stage, ({ p, time, W, H, k }) => {
    // The star comes to your pointer; left alone, it wanders.
    const live = time - point.t < 2500;
    const a = (calm ? 0 : time / 2600) + p * 7;
    x += ((live ? point.x : W / 2 + Math.cos(a) * W * 0.34) - x) * k(0.07);
    y += ((live ? point.y : H / 2 + Math.sin(a * 1.4) * H * 0.3) - y) * k(0.07);
    const half = prize.clientWidth / 2;
    prize.style.transform = `translate(${x - half}px,${y - half}px) rotate(${calm ? 0 : time / 60}deg)`;

    const c = card.getBoundingClientRect(), o = pin.getBoundingClientRect();
    const dx = x - (c.left - o.left + c.width / 2), dy = y - (c.top - o.top + c.height * 0.4);
    if (!calm) card.style.transform = `perspective(1000px) rotateX(${clamp((-dy / H) * 26, -14, 14)}deg) rotateY(${clamp((dx / W) * 34, -16, 16)}deg)`;
    const look = Math.atan2(dy, dx), reach = Math.min(1, Math.hypot(dx, dy) / 160) * 46;
    pupils.forEach((e) => (e.style.transform = `translate(${Math.cos(look) * reach}%,${Math.sin(look) * reach}%)`));
  });
  return () => {
    stop();
    stopDrive();
  };
}

/** U6: a colour card whose eyes never leave the prize, the star from the SOS logo. */
export default function EyesOnThePrize() {
  const stage = useRef<HTMLElement>(null);
  useEffect(() => (stage.current ? play(stage.current) : undefined), []);
  return (
    <section ref={stage} className="stage eyes">
      <div className="pin">
        <h2 className="t-display">Keep your eyes on the prize.</h2>
        <div className="card" aria-hidden="true">
          <div className="face">
            <span className="eye"><span className="pupil" /></span>
            <span className="eye"><span className="pupil" /></span>
          </div>
          <p><b>Ultra Violet</b>18-3838 TCX</p>
        </div>
        <p className="body">Asking for advice doesn&rsquo;t mean giving up on your idea.</p>
        <svg className="prize" viewBox="-50 -50 100 100" aria-hidden="true">
          <path fill="#FFDAB9" d={starPath(48, 15, 0.72)} />
        </svg>
      </div>
    </section>
  );
}

"use client";

import { useEffect, useRef } from "react";
import Hud from "@/components/story/Hud";
import { NARROW, all, drive, isCalm, lerp, morph, moveHud, range, smooth } from "@/components/story/engine";

const WORD = [..."ANGLE"];
/** Each letter is cut into three bands (top and bottom trim, in %), each at its own depth. */
const BANDS = [[-20, 59.6], [40, 37.6], [62, -20]];
const DEPTHS = [[0.5, -0.7, 0.15], [-0.35, 0.62, -0.8], [0.8, -0.1, -0.55], [-0.7, 0.4, 0.72], [0.2, -0.5, 0.6]];

function play(stage: HTMLElement) {
  const calm = isCalm();
  const scene = stage.querySelector<HTMLElement>(".scene")!, word = stage.querySelector<HTMLElement>(".word")!, rings = stage.querySelector<HTMLElement>(".rings")!, ring = all(rings, "i");
  const slices = all(word, ":scope > div").map((el) => ({ el, z: Number(el.dataset.z) }));
  // The three bands of a letter always share a typeface, so the letter closes up.
  const stopMorph = morph(WORD.map((_, i) => all(word, `.bit[data-letter="${i}"]`)), 1100);

  const stopDrive = drive(stage, ({ p, W, H }) => {
    moveHud(stage, p, H);
    const k = calm ? 1 : smooth(range(p, 0.02, 0.74));
    const eye = Math.max(900, W * 1.5);
    const origin = `50% ${W <= NARROW ? 54 : 58.5}%`;
    scene.style.perspective = `${eye}px`;
    scene.style.perspectiveOrigin = word.style.transformOrigin = origin;
    word.style.transform = `rotateX(${lerp(24, 0, k)}deg) rotateY(${lerp(-152, 0, k)}deg)`;
    // Scaled so that, seen straight on, every slice is the same size whatever its depth.
    slices.forEach(({ el, z }) => {
      const depth = z * W * 0.3;
      el.style.transformOrigin = origin;
      el.style.transform = `translateZ(${depth}px) scale(${(eye - depth) / eye})`;
    });
    const out = (1 - k) * 40;
    ring.forEach((e, j) => (e.style.transform = `translate(${j % 2 ? out : -out}px,${j < 2 ? -out : out}px)`));
    rings.style.transform = `rotate(${k * 180}deg)`;
  });
  return () => {
    stopMorph();
    stopDrive();
  };
}

/** P1: scattered slices that only read as ANGLE from one point of view. */
export default function AngleHero() {
  const stage = useRef<HTMLElement>(null);
  useEffect(() => (stage.current ? play(stage.current) : undefined), []);
  return (
    <section ref={stage} className="stage angle">
      <div className="pin glow">
        <Hud />
        <h1 className="t-editorial">
          Approaching projects from<br /> a different <span className="sr-only">angle</span>
        </h1>
        <div className="scene draw" aria-hidden="true">
          <div className="word">
            {WORD.flatMap((_, i) =>
              BANDS.map(([top, bottom], b) => (
                <div key={`${i}-${b}`} data-z={DEPTHS[i][b]}>
                  {WORD.map((c, j) => (
                    <span key={j} data-letter={j} className={j === i ? "bit" : undefined} style={j === i ? { clipPath: `inset(${top}% -20% ${bottom}% -20%)` } : undefined}>
                      {c}
                    </span>
                  ))}
                </div>
              ))
            )}
          </div>
        </div>
        <div className="rings" aria-hidden="true"><i /><i /><i /><i /></div>
      </div>
    </section>
  );
}

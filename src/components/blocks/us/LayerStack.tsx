"use client";

import { useEffect, useRef } from "react";
import Hud from "@/components/story/Hud";
import { NARROW, all, clamp, drive, isCalm, lerp, moveHud, range, smooth } from "@/components/story/engine";

/** Top to bottom. `fill` is how strong the colour is on the top face. */
const LAYERS = [
  { name: "The Second Opinion", sub: "Laid on last", tint: "--violet", fill: 0.32 },
  { name: "Strategy", sub: "", tint: "--ink", fill: 0.1 },
  { name: "Architecture", sub: "", tint: "--ink", fill: 0.1 },
  { name: "Design", sub: "", tint: "--ink", fill: 0.1 },
  { name: "Execution", sub: "", tint: "--ink", fill: 0.1 },
  { name: "Your Project", sub: "Stays yours", tint: "--clay", fill: 0.22 },
];
const LAST = LAYERS.length - 1;

const points = (list: number[][]) => list.map((p) => p.map((v) => v.toFixed(1)).join()).join(" ");

function play(stage: HTMLElement) {
  const calm = isCalm();
  const svg = stage.querySelector<SVGElement>(".draw")!;
  // Drawn bottom layer first, so the upper ones cover it.
  const groups = all<SVGGElement>(svg, "g").map((g) => ({
    i: Number(g.dataset.i),
    faces: all<SVGPolygonElement>(g, "polygon"),
    leader: g.querySelector("path")!,
    texts: all<SVGTextElement>(g, "text"),
  }));

  return drive(stage, ({ p, time, W, H }) => {
    moveHud(stage, p, H);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const narrow = W <= NARROW;
    const apart = smooth(range(p, 0.08, 0.72));
    const a = narrow ? W * 0.275 : Math.min(W * 0.165, H * 0.31), b = a / 2; // half width and half depth of a slab
    const cx = narrow ? W * 0.325 : W * 0.56, cy = narrow ? H * 0.28 : H * 0.5;
    const thick = narrow ? 9 : 15;
    const gap = lerp(thick + 1, narrow ? H * 0.058 : H * 0.102, apart);
    const size = narrow ? 14 : clamp(W * 0.0155, 16, 26);

    groups.forEach(({ i, faces, leader, texts }) => {
      const lift = i === 0 ? -gap * 0.45 * apart : i === LAST ? gap * 0.45 * apart : 0;
      const float = i || calm ? 0 : Math.sin(time / 900) * 4 * apart;
      const y = cy + (i - LAST / 2) * gap + lift + float;
      const t = i === LAST ? thick * 1.7 : thick;
      faces[0].setAttribute("points", points([[cx, y - b], [cx + a, y], [cx, y + b], [cx - a, y]]));
      faces[1].setAttribute("points", points([[cx - a, y], [cx, y + b], [cx, y + b + t], [cx - a, y + t]]));
      faces[2].setAttribute("points", points([[cx, y + b], [cx + a, y], [cx + a, y + t], [cx, y + b + t]]));

      const s = range(apart, 0.5 + i * 0.06, 0.72 + i * 0.06);
      const x0 = cx + a, x1 = x0 + (narrow ? 16 : W * 0.035), line = y + t / 2;
      leader.setAttribute("d", `M${x0} ${line}H${lerp(x0, x1, s)}`);
      leader.style.opacity = s ? "1" : "0";
      // On a phone the first name takes two lines, in place of its note.
      const split = narrow && i === 0;
      const [name, sub] = texts;
      name.textContent = split ? "The Second" : LAYERS[i].name;
      sub.textContent = split ? "Opinion" : LAYERS[i].sub;
      [name, sub].forEach((e) => {
        e.setAttribute("x", String(x1 + 10));
        e.style.opacity = String(s);
      });
      name.setAttribute("y", String(line + size * 0.34));
      sub.setAttribute("y", String(line + size * 0.34 + (narrow ? 17 : 24)));
      name.style.fontSize = `${size}px`;
      sub.style.cssText = split
        ? `font-size:${size}px;opacity:${s};fill:var(${LAYERS[0].tint})`
        : `font:400 ${narrow ? 11 : 13}px 'Space Mono',monospace;opacity:${s};fill:var(--soft)`;
    });
  });
}

/** U3: Invited, not listed. Six layers of a project lift apart as you scroll. */
export default function LayerStack() {
  const stage = useRef<HTMLElement>(null);
  useEffect(() => (stage.current ? play(stage.current) : undefined), []);
  return (
    <section ref={stage} className="stage layers">
      <div className="pin glow">
        <Hud />
        <svg className="draw" role="img" aria-label={`Six layers, top to bottom: ${LAYERS.map((l) => (l.sub ? `${l.name} (${l.sub.toLowerCase()})` : l.name)).join(", ")}`}>
          {LAYERS.map((l, i) => (
            <g key={l.name} data-i={i}>
              {[0, 0.1, 0.22].map((shade) => (
                <polygon
                  key={shade}
                  style={{ fill: `color-mix(in srgb, var(${l.tint}) ${Math.round((l.fill + shade) * 100)}%, var(--bg))`, stroke: `var(${l.tint})`, strokeWidth: 1.3 }}
                />
              ))}
              <path fill="none" style={{ stroke: `var(${l.tint})` }} />
              <text style={{ fill: `var(${l.tint})` }} />
              <text />
            </g>
          )).reverse()}
        </svg>
        <div className="aside">
          <p className="t-mono">The collective</p>
          <h3 className="t-display">Invited, not listed.</h3>
          <p>
            Architects, designers and engineers join by invitation. We check what they&rsquo;ve built before they take their first session. This
            ensures a bespoke level of quality that can only be connected with through the thought of a Second Opinion.
          </p>
        </div>
      </div>
    </section>
  );
}

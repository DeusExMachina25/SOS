/**
 * Draws the platter: a round pie of fields seen at an angle, each slice
 * carrying a small model. Returns SVG markup for one frame, because the whole
 * pie turns and its far slices have to be drawn before the near ones.
 *
 * x runs right, y runs towards you, z runs up. The pie has radius R.
 */
import { clamp, lerp } from "@/components/story/engine";
import type { FieldKey } from "../experts/fields";

type RGB = [number, number, number];
type Pt = [number, number];

const TILT = 0.46;
const R = 150;
const DEPTH = 26;
const CREAM = "#FFF3E4";
const DARK = "#130F1C";

/** "#RRGGBB" to numbers. */
export const rgb = (hex: string): RGB => {
  const n = parseInt(hex.trim().replace("#", ""), 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const shade = (c: RGB, f: number) => `rgb(${c.map((v) => clamp(Math.round(v * f), 0, 255)).join()})`;
const at = (x: number, y: number, z: number): Pt => [x, y * TILT - z];
const f1 = (v: number) => v.toFixed(1);
const face = (pts: Pt[], fill: string, extra = "") => `<path d="M${pts.map((p) => p.map(f1).join(" ")).join("L")}Z" fill="${fill}" ${extra}/>`;
const stick = (a: Pt, b: Pt, stroke: string, w: number) => `<path d="M${a.map(f1).join(" ")}L${b.map(f1).join(" ")}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round"/>`;

function block(x: number, y: number, w: number, d: number, h: number, c: RGB) {
  const l = x - w / 2, r = x + w / 2, back = y - d / 2, front = y + d / 2;
  return (
    face([at(r, front, 0), at(r, back, 0), at(r, back, h), at(r, front, h)], shade(c, 0.55)) +
    face([at(l, front, 0), at(r, front, 0), at(r, front, h), at(l, front, h)], shade(c, 0.8)) +
    face([at(l, back, h), at(r, back, h), at(r, front, h), at(l, front, h)], shade(c, 1.04))
  );
}
/** Windows on the front of a block. They switch on and off slowly, each at its own moment. */
function windows(x: number, y: number, w: number, d: number, h: number, time: number, seed: number) {
  const n = w > 13 ? 3 : 2, q = w / (n * 2 + 1), l = x - w / 2, front = y + d / 2;
  let out = "";
  for (let c = 0; c < n; c++) {
    for (let z = 5; z + 4 < h - 2; z += 7.5) {
      const lit = Math.sin(c * 7.1 + z * 3.3 + seed + Math.floor(time / 1700 + c * 0.37 + z * 0.11) * 2.3) > -0.1;
      const a = l + q * (c * 2 + 1), b = a + q;
      out += face([at(a, front, z), at(b, front, z), at(b, front, z + 4), at(a, front, z + 4)], lit ? CREAM : DARK);
    }
  }
  return out;
}
function drum(x: number, y: number, r: number, h: number, c: RGB) {
  const [a, b] = at(x, y, 0), t = b - h, q = r * TILT;
  return (
    `<path d="M${f1(a - r)} ${f1(t)}V${f1(b)}A${r} ${q} 0 0 0 ${f1(a + r)} ${f1(b)}V${f1(t)}Z" fill="${shade(c, 0.68)}"/>` +
    `<ellipse cx="${f1(a)}" cy="${f1(t)}" rx="${r}" ry="${q}" fill="${shade(c, 1.15)}"/><ellipse cx="${f1(a)}" cy="${f1(t)}" rx="${r / 2}" ry="${q / 2}" fill="${shade(c, 0.8)}"/>`
  );
}

const MODELS: Record<FieldKey, (x: number, y: number, c: RGB, time: number) => string> = {
  // Three towers with a light on the tallest
  architecture: (x, y, c, time) =>
    [[-17, -9, 15, 15, 38], [15, -12, 13, 13, 27], [0, 8, 18, 18, 60]]
      .map(([dx, dy, w, d, h], i) => block(x + dx, y + dy, w, d, h, c) + windows(x + dx, y + dy, w, d, h, time, [1, 4, 2][i]))
      .join("") +
    stick(at(x, y + 8, 60), at(x, y + 8, 73), shade(c, 0.9), 1.4) +
    `<circle cx="${f1(x)}" cy="${f1(at(x, y + 8, 74)[1])}" r="2.6" fill="${CREAM}"/>`,

  // A tank, a wind turbine and a solar panel
  sustainability: (x, y, c, time) => {
    const hub = at(x + 21, y - 8, 52);
    const blades = [0, 120, 240]
      .map((d) => ((d + time / 22) * Math.PI) / 180)
      .map((a) => stick(hub, [hub[0] + Math.cos(a) * 17, hub[1] + Math.sin(a) * 17], CREAM, 2.4))
      .join("");
    const panel = [0.33, 0.66]
      .map((u) => [lerp(x - 15, x + 10, u), lerp(8, 24, u)])
      .map(([px, pz]) => stick(at(px, y + 24, pz), at(px, y + 2, pz), CREAM, 0.7))
      .join("");
    return (
      drum(x - 27, y + 6, 10, 17, c) +
      stick(at(x + 21, y - 8, 0), hub, shade(c, 0.55), 2) + blades + `<circle cx="${f1(hub[0])}" cy="${f1(hub[1])}" r="2.6" fill="${DARK}"/>` +
      stick(at(x - 11, y + 12, 0), at(x - 11, y + 12, 9), shade(c, 0.5), 1.8) + stick(at(x + 9, y + 12, 0), at(x + 9, y + 12, 20), shade(c, 0.5), 1.8) +
      face([at(x - 15, y + 24, 8), at(x + 10, y + 24, 24), at(x + 10, y + 2, 24), at(x - 15, y + 2, 8)], "#2A2150", `stroke="${CREAM}"`) + panel
    );
  },

  // A paper plane on its dotted route
  travel: (x, y, c, time) => {
    const q = at(x + 4, y, 52 + Math.sin(time / 700) * 3);
    const wing = (pts: Pt[]) => pts.map(([u, v]): Pt => [q[0] + u * 1.35, q[1] + v * 1.35]);
    return (
      `<ellipse cx="${f1(x + 4)}" cy="${f1(y * TILT)}" rx="20" ry="8" fill="${DARK}" opacity=".22"/>` +
      drum(x - 24, y + 10, 8, 12, c) +
      `<path d="M${f1(x - 24)} ${f1(at(0, y + 10, 14)[1])}Q${f1(x - 26)} ${f1(q[1] + 20)} ${f1(q[0] - 16)} ${f1(q[1] + 10)}" fill="none" stroke="${DARK}" stroke-width="1.6" stroke-dasharray="1 4" stroke-linecap="round"/>` +
      face(wing([[23, -7], [-19, 5], [-3, 10]]), CREAM) + face(wing([[23, -7], [-3, 10], [-11, 19]]), shade(c, 0.5))
    );
  },
};

/** The angle (radians) of the middle of slice k. 90 degrees is the front of the platter. */
const middle = (k: number, count: number, turn: number) => ((30 + (k * 360) / count + turn) * Math.PI) / 180;

export interface PlatterFrame {
  fields: { key: FieldKey; colour: RGB }[];
  ground: RGB;
  /** How far the platter has turned, in degrees. */
  turn: number;
  /** The slice being served, or -1. */
  served: number;
  /** How far that slice is lifted out, 0 to 1. The others fade as it rises. */
  lift: number;
  time: number;
}

export function platterMarkup({ fields, ground, turn, served, lift, time }: PlatterFrame) {
  const rim = (a: number, z = 0): Pt => [R * Math.cos(a), R * TILT * Math.sin(a) - z];
  const half = Math.PI / fields.length - 0.012;
  const order = fields.map((_, k) => k).sort((a, b) => Math.sin(middle(a, fields.length, turn)) - Math.sin(middle(b, fields.length, turn)));

  let out = `<ellipse cx="0" cy="${DEPTH + 13}" rx="${f1(R * 1.09)}" ry="${f1(R * TILT * 1.09)}" fill="#000" opacity=".28"/>`;
  for (const k of order) {
    const a = middle(k, fields.length, turn);
    const on = k === served, up = on ? lift : 0;
    const base = fields[k].colour;
    const c: RGB = served >= 0 && !on ? (base.map((v, n) => lerp(v, ground[n], 0.55 * lift)) as RGB) : base;
    const arc = Array.from({ length: 37 }, (_, j) => lerp(a - half, a + half, j / 36));

    // The outer wall only shows where it faces you.
    const walls: number[][] = [];
    let run: number[] = [];
    for (const q of arc) {
      if (Math.sin(q) > -0.02) run.push(q);
      else if (run.length) {
        walls.push(run);
        run = [];
      }
    }
    if (run.length) walls.push(run);

    const sides = [a - half, a + half].map((q) => face([[0, 0], rim(q), rim(q, -DEPTH), [0, DEPTH]], shade(c, 0.42))).join("");
    const outer = walls.map((w) => face([...w.map((q) => rim(q)), ...[...w].reverse().map((q) => rim(q, -DEPTH))], shade(c, 0.6))).join("");
    const top = face([[0, 0], ...arc.map((q) => rim(q))], shade(c, 1));
    const model = MODELS[fields[k].key](Math.cos(a) * R * 0.56, Math.sin(a) * R * 0.56, c, time);
    out +=
      `<g class="slice" data-i="${k}" transform="translate(${f1(Math.cos(a) * 20 * up)} ${f1(Math.sin(a) * TILT * 20 * up - 5 * up)})">` +
      `${sides}${outer}${top}<g transform="translate(0 ${f1(-7 * up)})">${model}</g></g>`;
  }
  return out;
}

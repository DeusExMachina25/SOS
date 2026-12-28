/**
 * The scroll engine behind the Home, Us and Platter stories.
 *
 * Markup: a tall `.stage` section holding one `.pin` that sticks to the screen
 * while the stage scrolls past. `drive(stage, render)` calls `render` on every
 * frame the stage is near the screen, with how far through it you are (`p`,
 * 0 to 1). `render` sets styles directly on the elements, so React does not
 * re-render while you scroll.
 *
 * Everything here returns a function that undoes it. Call it from an effect
 * and return that function as the effect's cleanup.
 */
import { subscribePointer } from "@/lib/motion/pointer";

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Where v sits between a and b, as 0 to 1. */
export const range = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
export const ease = (t: number) => 1 - (1 - t) ** 3;
export const smooth = (t: number) => t * t * (3 - 2 * t);

/** Phones and narrow windows get the stacked layout (matches story.css). */
export const NARROW = 820;

/** True when the visitor's device asks for less motion. */
export const isCalm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export interface Frame {
  /** Progress through the stage, 0 to 1, slightly smoothed. */
  p: number;
  /** Milliseconds since the page opened. */
  time: number;
  /** Size of the pinned screen in pixels. */
  W: number;
  H: number;
  /** Turns a per-frame easing amount (tuned at 60 frames a second) into the right amount for this frame. */
  k: (amount: number) => number;
}

/* One animation loop shared by every stage on the page. */
type Tick = (time: number, dt: number) => void;
const ticks = new Set<Tick>();
let raf = 0;
let last = 0;
function loop(time: number) {
  const dt = Math.min(100, time - last || 16.7);
  last = time;
  ticks.forEach((fn) => fn(time, dt));
  raf = ticks.size ? requestAnimationFrame(loop) : 0;
}
export function onFrame(fn: Tick) {
  ticks.add(fn);
  if (!raf) raf = requestAnimationFrame(loop);
  return () => {
    ticks.delete(fn);
    if (!ticks.size && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };
}

export function drive(stage: HTMLElement, render: (f: Frame) => void) {
  const pin = stage.querySelector<HTMLElement>(".pin");
  if (!pin) return () => {};
  const calm = isCalm();
  let cur = -1;
  return onFrame((time, dt) => {
    const r = stage.getBoundingClientRect();
    if (r.bottom < -window.innerHeight || r.top > window.innerHeight * 2) return;
    const k = (amount: number) => 1 - (1 - amount) ** (dt / 16.7);
    const p = clamp(-r.top / Math.max(1, r.height - pin.offsetHeight));
    cur = cur < 0 || calm || Math.abs(p - cur) < 0.00005 ? p : cur + (p - cur) * k(0.14);
    render({ p: cur, time, W: pin.offsetWidth, H: pin.offsetHeight, k });
    stage.dataset.live = "";
  });
}

/** Which beat p falls in, given each beat's share of the scroll, and how far through that beat. */
export function beatOf(p: number, shares: readonly number[]): [index: number, t: number] {
  let u = p * shares.reduce((a, b) => a + b, 0) * 0.99999;
  let i = 0;
  while (u >= shares[i]) u -= shares[i++];
  return [i, u / shares[i]];
}

/** Fades between captions so only one is readable at a time: the old one is gone before the next arrives. */
export function captions(els: HTMLElement[], i: number, t: number) {
  els.forEach((el, k) => {
    const on = k === i;
    const first = k === 0;
    const end = k === els.length - 1;
    const a = !on ? 0 : (first ? 1 : range(t, 0.06, 0.22)) * (end ? 1 : 1 - range(t, 0.88, 0.98));
    el.style.opacity = String(a);
    el.style.transform = on
      ? `translateY(${(first ? 0 : (1 - ease(range(t, 0.06, 0.3))) * 34) - (end ? 0 : range(t, 0.88, 1) * 24)}px)`
      : "";
    el.toggleAttribute("data-on", a > 0.01);
  });
}

/** Scrolls so that beat k is on screen. */
export function scrollToBeat(stage: HTMLElement, shares: readonly number[], k: number, at = 0.5) {
  const pin = stage.querySelector<HTMLElement>(".pin");
  if (!pin) return;
  const before = shares.slice(0, k).reduce((a, b) => a + b, 0);
  const p = (before + shares[k] * at) / shares.reduce((a, b) => a + b, 0);
  const top = window.scrollY + stage.getBoundingClientRect().top + p * (stage.offsetHeight - pin.offsetHeight);
  window.scrollTo({ top, behavior: isCalm() ? "instant" : "smooth" });
}

/** Keyboard users: tabbing to a link in a caption that is not showing yet scrolls to that caption. */
export function followFocus(stage: HTMLElement, els: HTMLElement[], shares: readonly number[]) {
  const onFocus = (e: FocusEvent) => {
    const k = els.findIndex((el) => el.contains(e.target as Node));
    if (k >= 0 && !els[k].hasAttribute("data-on")) scrollToBeat(stage, shares, k);
  };
  stage.addEventListener("focusin", onFocus);
  return () => stage.removeEventListener("focusin", onFocus);
}

/**
 * Typefaces the morphing letters cycle through, each at a weight it really has
 * (so the browser never fakes a bold). `italic` means the face has a true
 * italic; `outline` marks the faces that look clean drawn as an outline (many
 * others have overlapping strokes inside that would show);
 * `fit` shrinks very wide faces so a logo letter stays inside its slot (measured
 * by eye, so the widest of S and O stays inside about 0.86em).
 * The first twelve are loaded by StoryPage and the root layout; the rest come
 * from StoryPage's EXTRA_FONTS, cut down to the letters of SOS, ACT and ANGLE.
 */
type Face = { family: string; weight: number; italic?: boolean; outline?: boolean; fit?: number };
export const FACES: readonly Face[] = [
  { family: "'Bodoni Moda',serif", weight: 800, italic: true },
  { family: "Syne,sans-serif", weight: 800, fit: 0.68 },
  { family: "'Space Mono',monospace", weight: 700, outline: true },
  { family: "Anton,sans-serif", weight: 400, outline: true },
  { family: "'Abril Fatface',serif", weight: 400, outline: true },
  { family: "'Playfair Display',serif", weight: 700, italic: true },
  { family: "Silkscreen,monospace", weight: 700 },
  { family: "Bungee,sans-serif", weight: 400 },
  { family: "'Special Elite',serif", weight: 400 },
  { family: "Syncopate,sans-serif", weight: 700, fit: 0.62, outline: true },
  { family: "Unbounded,sans-serif", weight: 700, fit: 0.85 },
  { family: "Shrikhand,serif", weight: 400 },
  // Extra display faces (EXTRA_FONTS in StoryPage).
  { family: "Fraunces,serif", weight: 900, italic: true },
  { family: "'Instrument Serif',serif", weight: 400, italic: true },
  { family: "'DM Serif Display',serif", weight: 400, italic: true, outline: true },
  { family: "Monoton,sans-serif", weight: 400, fit: 0.92 },
  { family: "'Rubik Mono One',sans-serif", weight: 400, outline: true },
  { family: "'Major Mono Display',monospace", weight: 400 },
  { family: "'Bebas Neue',sans-serif", weight: 400, outline: true },
  { family: "'Bagel Fat One',sans-serif", weight: 400 },
  { family: "'Big Shoulders Display',sans-serif", weight: 900 },
  { family: "'Rampart One',sans-serif", weight: 400 },
];
const TINTS = ["--ink", "--violet", "--clay", "--ink", "--pale"];
export const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** A copy of `list` in random order. */
export function shuffle<T>(list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Puts a letter back to its plain look (no tilt, outline or italic). */
export function unstyle(e: HTMLElement) {
  e.style.transform = "";
  e.style.fontStyle = "";
  e.style.removeProperty("-webkit-text-stroke");
}

type MorphOptions = {
  /** Return false to pause the morph (for example while the camera flies through a letter). */
  live?: () => boolean;
  /** Also tilt, nudge, italicise and outline letters at random. Only for letters that stand alone, like the logo. */
  flair?: boolean;
};

/**
 * Changes the typeface and colour of each letter every `ms`. A letter is one
 * element, or a group of elements that must always match (the slices of ANGLE).
 * Letters in one word never share a typeface, and no letter keeps the face it just had.
 */
export function morph(letters: HTMLElement[][], ms: number, { live = () => true, flair = false }: MorphOptions = {}) {
  let last: Face[] = [];
  const go = () => {
    const deck = shuffle(FACES);
    const faces = letters.map((_, i) => {
      // Swap with a later card if this letter would keep its last face.
      if (deck[i] === last[i]) {
        const j = deck.findIndex((f, k) => k > i && f !== last[i]);
        if (j > 0) [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      return deck[i];
    });
    last = faces;
    letters.forEach((group, i) => {
      const face = faces[i];
      const tint = `var(${pick(TINTS)})`;
      const italic = flair && face.italic && Math.random() < 0.5;
      const outline = flair && face.outline && Math.random() < 0.35;
      const tilt = flair ? (Math.random() * 2 - 1) * 7 : 0;
      const lift = flair ? (Math.random() * 2 - 1) * 4 : 0;
      const size = (face.fit ?? 1) * (0.9 + Math.random() * 0.18);
      group.forEach((e) => {
        e.style.fontFamily = face.family;
        e.style.fontWeight = String(face.weight);
        if (!flair) {
          e.style.color = tint;
          return;
        }
        e.style.fontStyle = italic ? "italic" : "normal";
        e.style.color = outline ? "transparent" : tint;
        if (outline) e.style.setProperty("-webkit-text-stroke", `0.022em ${tint}`);
        else e.style.removeProperty("-webkit-text-stroke");
        e.style.transform = `translateY(${lift.toFixed(1)}%) rotate(${tilt.toFixed(1)}deg) scale(${size.toFixed(3)})`;
      });
    });
  };
  go();
  if (isCalm()) return () => {};
  const id = setInterval(() => live() && !document.hidden && go(), ms);
  return () => clearInterval(id);
}

/** Last known pointer (mouse, finger or phone tilt) and when it last moved. */
export function trackPointer() {
  const point = { x: window.innerWidth / 2, y: window.innerHeight / 2, t: -1e9 };
  const stop = subscribePointer(({ x, y, source }) => {
    // Resting tilt readings arrive non-stop; only count real movement.
    if (source === "tilt" && Math.hypot(x - point.x, y - point.y) < 6) return;
    point.x = x;
    point.y = y;
    point.t = performance.now();
  });
  return { point, stop };
}

/** Moves the ruler line and updates the "pos / nrm" readout (see Hud). */
export function moveHud(stage: HTMLElement, p: number, H: number) {
  const scan = stage.querySelector<HTMLElement>(".hud .scan");
  if (scan) scan.style.transform = `translateY(${p * H}px)`;
  const s = stage.querySelectorAll<HTMLElement>(".hud span");
  if (s.length < 2) return;
  s[0].textContent = String(Math.round(window.scrollY)).padStart(6, "0");
  s[1].textContent = p.toFixed(3);
}

/** Eight-point star from the logo: every other point is `short` times as long. */
export function starPath(R: number, r: number, short: number) {
  const pts = Array.from({ length: 16 }, (_, i) => {
    const a = (i * Math.PI) / 8;
    const q = i % 2 ? r : (i / 2) % 2 ? R * short : R;
    return `${(q * Math.sin(a)).toFixed(2)} ${(-q * Math.cos(a)).toFixed(2)}`;
  });
  return `M${pts.join("L")}Z`;
}

export const all = <T extends Element = HTMLElement>(root: ParentNode, selector: string) => [...root.querySelectorAll<T>(selector)];

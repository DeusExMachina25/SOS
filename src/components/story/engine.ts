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

/** Typefaces the logo letters cycle through. Loaded by StoryPage and the root layout. */
const FACES = [
  "'Bodoni Moda',serif", "Syne,sans-serif", "'Space Mono',monospace", "Anton,sans-serif", "'Abril Fatface',serif",
  "'Playfair Display',serif", "Silkscreen,monospace", "Bungee,sans-serif", "'Special Elite',serif",
  "Syncopate,sans-serif", "Unbounded,sans-serif", "Shrikhand,serif",
];
const TINTS = ["--ink", "--violet", "--clay", "--ink", "--pale"];
export const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/**
 * Changes the typeface and colour of each letter every `ms`. A letter is one
 * element, or a group of elements that must always match (the slices of ANGLE).
 */
export function morph(letters: HTMLElement[][], ms: number, live: () => boolean = () => true) {
  const go = () =>
    letters.forEach((group) => {
      const face = pick(FACES);
      const tint = `var(${pick(TINTS)})`;
      group.forEach((e) => {
        e.style.fontFamily = face;
        e.style.color = tint;
        e.style.fontWeight = "700";
      });
    });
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

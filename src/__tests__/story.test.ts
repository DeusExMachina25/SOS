import { describe, expect, it, vi } from "vitest";
import { beatOf, captions, morph, range, unstyle } from "@/components/story/engine";
import { platterMarkup, rgb } from "@/components/blocks/platter/platterDrawing";
import { HOME_BEATS } from "@/config/homeStory";

describe("scroll story timing", () => {
  const shares = Object.values(HOME_BEATS);

  it("starts on the first beat and ends on the last, whatever the shares", () => {
    expect(beatOf(0, shares)).toEqual([0, 0]);
    const [i, t] = beatOf(1, shares);
    expect(i).toBe(shares.length - 1);
    expect(t).toBeGreaterThan(0.99);
    expect(t).toBeLessThanOrEqual(1);
  });

  it("gives a beat with twice the share twice the scroll", () => {
    expect(beatOf(0.3, [1, 2])[0]).toBe(0);
    expect(beatOf(0.34, [1, 2])[0]).toBe(1);
    expect(beatOf(2 / 3, [1, 2])[1]).toBeCloseTo(0.5, 2);
  });

  it("clamps range at both ends", () => {
    expect([range(-1, 0, 2), range(1, 0, 2), range(9, 0, 2)]).toEqual([0, 0.5, 1]);
  });

  it("never shows two captions at once", () => {
    const els = [0, 1, 2].map(() => document.createElement("div"));
    for (let p = 0; p <= 1; p += 0.01) {
      const [i, t] = beatOf(p, [1, 1, 1]);
      captions(els, i, t);
      expect(els.filter((e) => e.hasAttribute("data-on")).length).toBeLessThanOrEqual(1);
    }
    expect(els[2].hasAttribute("data-on")).toBe(true);
  });
});

describe("the platter drawing", () => {
  const frame = {
    fields: (["architecture", "sustainability", "travel"] as const).map((key) => ({ key, colour: rgb("#E8A88C") })),
    ground: rgb("#130F1C"), served: 0, lift: 1, time: 0,
  };
  it("reads theme colours", () => expect(rgb(" #FFDAB9 ")).toEqual([255, 218, 185]));
  it("draws valid numbers for every slice at any angle", () => {
    for (const turn of [-180, -60, 0, 60, 137]) {
      const svg = platterMarkup({ ...frame, turn });
      expect(svg.match(/class="slice"/g)).toHaveLength(3);
      expect(svg).not.toMatch(/NaN|undefined|Infinity/);
    }
  });
});

describe("morphing logo letters", () => {
  it("gives each letter its own typeface and a new one on every change", () => {
    vi.useFakeTimers();
    window.matchMedia = ((q: string) => ({ matches: false, media: q })) as unknown as typeof window.matchMedia;
    const letters = [0, 1, 2].map(() => document.createElement("span"));
    const stop = morph(letters.map((l) => [l]), 100, { flair: true });
    let before = letters.map((l) => l.style.fontFamily);
    for (let n = 0; n < 50; n++) {
      const now = letters.map((l) => l.style.fontFamily);
      expect(new Set(now).size).toBe(3);
      if (n) now.forEach((f, i) => expect(f).not.toBe(before[i]));
      expect(letters.every((l) => l.style.transform.includes("rotate"))).toBe(true);
      before = now;
      vi.advanceTimersByTime(100);
    }
    stop();
    unstyle(letters[0]);
    expect(letters[0].style.transform).toBe("");
    vi.useRealTimers();
  });
});

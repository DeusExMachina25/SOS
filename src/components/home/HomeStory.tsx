"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import Hud from "@/components/story/Hud";
import HomeDrawing, { ZIGZAG } from "./HomeDrawing";
import { BOOKING_STEPS } from "@/config/bookingSteps";
import { HOME_BEATS } from "@/config/homeStory";
import {
  NARROW, all, beatOf, captions, clamp, drive, ease, followFocus, isCalm, lerp, morph, moveHud, range, smooth, trackPointer, unstyle,
} from "@/components/story/engine";

const SHARES = Object.values(HOME_BEATS);
/** Beat numbers, in the order of HOME_BEATS. */
const LOGO = 0, ART = 1, CLOSE = 2, WHY = 3, SESSION = 4, THINK = 5;

/** Where the drawing's centre sits on screen (x, y) and how many pixels one unit is worth, for each beat. */
type Shot = [x: number, y: number, scale: number];
function shots(W: number, H: number): Shot[] {
  const S = Math.min(W, H);
  if (W <= NARROW) {
    const k = Math.min(W * 0.4, H * 0.2) / 100;
    return [
      [W * 0.5, H * 0.5, k * 0.12],
      [W * 0.5, H * 0.32, k * 1.12],
      [W * 0.5 - S * 0.56, H * 0.13 + S * 2.12, S * 0.0215], // too close: only the rim is left
      [W * 0.5, H * 0.24, k * 0.92],
      [W * 0.5, H * 0.3, k * 1.12],
      [W * 0.5, H * 0.42, (W * 0.56) / 120],
      [W * 0.47, H * 0.32, (W * 0.44) / 120],
    ];
  }
  const k = Math.min(W * 0.235, H * 0.38) / 100;
  return [
    [W * 0.5, H * 0.5, k * 0.12],
    [W * 0.72, H * 0.5, k * 1.12],
    [W * 0.07 + S * 2.0, H * 0.5 + S * 0.53, S * 0.0205],
    [W * 0.745, H * 0.53, k * 1.06],
    [W * 0.265, H * 0.52, k * 0.94],
    [W * 0.5, H * 0.45, (H * 0.5) / 120],
    [W * 0.27, H * 0.5, (H * 0.5) / 120],
  ];
}

/** Where the expert's needle rests until you ask, in degrees from north. */
const STEADY = 26;
/** Shortest turn from angle b to angle a, -180 to 180. */
const apart = (a: number, b: number) => ((((a - b) % 360) + 540) % 360) - 180;
/** A point on the dial, `deg` clockwise from north. */
const onDial = (r: number, deg: number) => [r * Math.sin((deg * Math.PI) / 180), -r * Math.cos((deg * Math.PI) / 180)];

/** Draws a set of lines one after another as t goes 0 to 1. */
function ink(lines: SVGPathElement[], t: number) {
  lines.forEach((e, i) => {
    const start = (i / lines.length) * 0.5;
    const k = ease(range(t, start, start + 0.5));
    e.style.strokeDashoffset = String(1 - k);
    e.style.opacity = k > 0.001 ? "1" : "0";
  });
}

function play(stage: HTMLElement) {
  const calm = isCalm();
  const part = <T extends SVGElement = SVGElement>(name: string) => stage.querySelector<T>(`[data-part="${name}"]`)!;
  const svg = part("svg"), compass = part("compass"), base = part("base"), wall = part("wall"), top = part("top"), fine = part("fine"), shade = part("shade");
  const gap = part("gap"), gapFill = part("gap-fill"), gapEdge = part("gap-edge"), needles = part("needles");
  const yours = part("yours"), ours = part("ours"), yoursTag = part("yours-tag"), oursTag = part("ours-tag");
  const plan = part("plan"), note = part("note"), nine = part("nine"), box = part("box"), pen = part("pen");
  const [outer, inner, loopMark, leader] = ["a", "b", "c", "d"].map((g) => all<SVGPathElement>(stage, `[data-g="${g}"]`));
  const rooms = all<SVGElement>(stage, "[data-room]"), dots = all<SVGElement>(stage, "[data-dot]"), zig = all<SVGElement>(stage, "[data-zig]");
  const says = all(stage, ".say > *"), steps = all(stage, ".steps li");
  const big = stage.querySelector<HTMLElement>(".big")!, letters = all(big, "span");

  const { point, stop: stopPointer } = trackPointer();
  let flying = false;
  let mine = -34, theirs = STEADY, spin = 0, lastY = window.scrollY;

  const stopLogo = morph(letters.map((l) => [l]), 340, { live: () => !flying, flair: true });
  const stopAct = morph(all(stage, ".act h2 i").map((l) => [l]), 420);
  const stopFocus = followFocus(stage, says, SHARES);

  const stopDrive = drive(stage, ({ p, time, W, H, k: step }) => {
    const [i, t] = beatOf(p, SHARES);
    const move = calm ? 1 : smooth(range(t, 0, 0.34));
    moveHud(stage, p, H);
    captions(says, i, t);

    // Logo: the camera flies through the O.
    const f = i === LOGO ? t : 1;
    flying = f > 0.02;
    if (flying) {
      // The O goes plain and upright so the camera flies straight through its middle.
      unstyle(letters[1]);
      letters[1].style.fontFamily = "Syne,sans-serif";
      letters[1].style.fontWeight = "800";
      letters[1].style.color = "var(--violet)";
    }
    big.style.visibility = i > LOGO ? "hidden" : "visible";
    big.style.transform = calm ? "" : `scale(${1 + 34 * range(f, 0.04, 1) ** 3})`;
    big.style.opacity = String(1 - (calm ? range(f, 0.3, 0.6) : range(f, 0.8, 0.98)));

    // Camera: glide from the last shot to this one. Zoom is eased on a log scale so it feels even.
    const shot = shots(W, H);
    const from = shot[i <= ART ? LOGO : i - 1], to = shot[i === LOGO ? ART : i];
    const m = i === LOGO ? (calm ? 1 : ease(range(f, 0.35, 1))) : i === ART ? 1 : move;
    const cx = lerp(from[0], to[0], m), cy = lerp(from[1], to[1], m);
    const zoom = Math.exp(lerp(Math.log(from[2]), Math.log(to[2]), m));
    svg.setAttribute("viewBox", `${-cx / zoom} ${-cy / zoom} ${W / zoom} ${H / zoom}`);

    // Compass: flat, then tilted back until it stands on a table.
    const show = i === LOGO ? range(f, 0.4, 0.7) : i < SESSION ? 1 : i === SESSION ? 1 - range(t, 0.04, 0.2) : 0;
    compass.style.display = show ? "" : "none";
    if (show) {
      const tilt = i < WHY ? 0 : i === WHY ? smooth(range(t, 0.1, 0.5)) * 60 : lerp(60, 0, smooth(range(t, 0, 0.22)));
      const cos = Math.cos((tilt * Math.PI) / 180), sin = Math.sin((tilt * Math.PI) / 180);
      compass.style.opacity = String(show);

      // Yours spins with your scroll and chases the pointer. Ours holds steady. As you read why, the gap closes and both find north.
      spin = spin * (1 - step(0.1)) + (window.scrollY - lastY) * 0.045;
      lastY = window.scrollY;
      const asked = i === WHY ? smooth(range(t, 0.36, 0.64)) : i > WHY ? 1 : 0; // 0 apart, 1 agreed
      const loose = time - point.t < 4000 ? (Math.atan2(point.x - cx, cy - point.y) * 180) / Math.PI : -34 + Math.sin(time / 1900) * 20;
      const mineAim = i < WHY ? loose : -48 * (1 - asked), theirsAim = STEADY * (1 - asked) + (calm ? 0 : Math.sin(time / 1300));
      if (calm) [mine, theirs] = [i < WHY ? -34 : mineAim, theirsAim];
      else {
        mine += apart(mineAim, mine) * step(i < WHY ? 0.065 : 0.16) + (i < WHY ? spin : 0);
        theirs += apart(theirsAim, theirs) * step(0.16);
      }

      const between = apart(mine, theirs);
      const [x0, y0] = onDial(78, theirs), [x1, y1] = onDial(78, theirs + between);
      const arc = `M${x0} ${y0}A78 78 0 0 ${between > 0 ? 1 : 0} ${x1} ${y1}`;
      gapEdge.setAttribute("d", arc);
      gapFill.setAttribute("d", `${arc}L0 0Z`);
      // Each name sits on the outer side of its needle, and both go once the needles agree.
      const side = between > 0 ? 1 : -1;
      const names = String(range(Math.abs(between), 14, 30));
      ([[yoursTag, mine + 22 * side], [oursTag, theirs - 22 * side]] as const).forEach(([tag, angle]) => {
        const [x, y] = onDial(44, angle);
        tag.setAttribute("x", String(x));
        tag.setAttribute("y", String(y + 2));
        tag.style.opacity = names;
      });

      const centre = i === CLOSE ? 1 - range(t, 0, 0.2) : i === WHY ? range(t, 0.12, 0.35) : 1;
      gap.style.opacity = needles.style.opacity = shade.style.opacity = String(centre);
      fine.style.opacity = String(i < CLOSE ? 0 : 1 - centre);
      top.setAttribute("transform", `scale(1 ${cos})`);
      base.style.display = sin > 0.01 ? "" : "none";
      base.setAttribute("transform", `translate(0 ${14 * sin}) scale(1 ${cos})`);
      wall.setAttribute("d", sin > 0.01 ? `M-100 0V${14 * sin}A100 ${100 * cos} 0 0 0 100 ${14 * sin}V0Z` : "");
      needles.setAttribute("transform", `translate(0 ${-26 * sin}) scale(1 ${cos})`);
      // As they agree, your dashed outline opens up and our solid needle fills it.
      const agree = asked * (1 - range(Math.abs(between), 2, 24));
      const half = lerp(4.6, 10.5, agree);
      yours.setAttribute("d", `M0 ${-lerp(78, 95, agree)}L${half} 0L0 ${lerp(34, 51, agree)}L${-half} 0Z`);
      yours.setAttribute("transform", `rotate(${mine})`);
      ours.setAttribute("transform", `rotate(${theirs})`);
      shade.setAttribute("transform", `rotate(${theirs})`);
    }

    // Floor plan: drawn as you read Choose, Brief, Meet.
    const s = i === SESSION ? t : i > SESSION ? 1 : 0;
    const gone = i === THINK ? range(t, 0, 0.16) : i > THINK ? 1 : 0;
    plan.style.display = s && gone < 1 ? "" : "none";
    if (s && gone < 1) {
      plan.style.opacity = String(1 - gone);
      ink(outer, range(s, 0.14, 0.36));
      ink(inner, range(s, 0.38, 0.6));
      ink(loopMark, range(s, 0.64, 0.72));
      ink(leader, range(s, 0.71, 0.78));
      rooms.forEach((e, j) => e.setAttribute("opacity", String(range(s, 0.5 + (j % 4) * 0.02, 0.6 + (j % 4) * 0.02) * Number(e.dataset.room))));
      note.setAttribute("opacity", String(range(s, 0.77, 0.82)));
    }
    steps.forEach((e, j) => e.classList.toggle("on", s > [0.16, 0.4, 0.63][j]));

    // Nine dots: four straight lines, only possible if you leave the box.
    const z = i === THINK ? t : i > THINK ? 1 : 0;
    nine.style.display = z ? "" : "none";
    if (z) {
      dots.forEach((e, j) => e.setAttribute("r", String(4.4 * ease(range(z, 0.08 + j * 0.012, 0.2 + j * 0.012)))));
      box.style.opacity = String(range(z, 0.2, 0.28) * (1 - range(z, 0.5, 0.62) * 0.8));
      const u = range(z, 0.3, 0.9) * 4;
      let tip: readonly [number, number] = ZIGZAG[0];
      zig.forEach((e, j) => {
        const w = smooth(clamp(u - j));
        const x = lerp(ZIGZAG[j][0], ZIGZAG[j + 1][0], w), y = lerp(ZIGZAG[j][1], ZIGZAG[j + 1][1], w);
        e.setAttribute("x2", String(x));
        e.setAttribute("y2", String(y));
        e.style.opacity = w > 0.001 ? "1" : "0";
        if (w > 0) tip = [x, y];
      });
      pen.setAttribute("cx", String(tip[0]));
      pen.setAttribute("cy", String(tip[1]));
      pen.style.opacity = String(range(z, 0.26, 0.3) * (1 - range(z, 0.92, 0.99)));
    }
  });

  return () => [stopDrive, stopFocus, stopAct, stopLogo, stopPointer].forEach((stop) => stop());
}

/**
 * The home page: one continuous scroll. Timings are in src/config/homeStory.ts,
 * the drawing in HomeDrawing.tsx. The captions below must stay in the same
 * order as HOME_BEATS; the first (empty) one belongs to the logo.
 */
export default function HomeStory() {
  const stage = useRef<HTMLElement>(null);
  useEffect(() => (stage.current ? play(stage.current) : undefined), []);

  return (
    <section ref={stage} className="stage home" aria-label="The SOS story">
      <div className="pin glow">
        <Hud />
        <HomeDrawing />
        <div className="big" role="img" aria-label="SOS">
          <span>S</span><span>O</span><span>S</span>
        </div>
        <div className="say">
          <div aria-hidden="true" />
          <h1 className="side-l art">
            <span className="t-display">The Art</span>{" "}
            <span className="t-display">of</span>{" "}
            <span className="t-display">Second Opinions</span>
          </h1>
          <div className="side-r">
            <h2 className="t-display">Too Close to the Canvas</h2>
            <p className="body">Every project starts with a jump. Some people take it. Others spend months standing at the edge fine-tuning every single aspect.</p>
            <p className="body">Standing too close to your own plan can narrow your vision as you stop asking for help.</p>
          </div>
          <div className="side-l why">
            <h2 className="t-display">Why a Second Opinion</h2>
            <p className="body">
              Someone who didn&rsquo;t draw the plan will spot what you stopped noticing weeks ago. Our experts have an eye for taste and a taste for
              aesthetics, with no further motive than to be there for you when you need some direction. Share your vision with one of them. Their only
              job is to make the plan work for you.
            </p>
          </div>
          <div className="side-r">
            <h2 className="t-display">How a Session Works</h2>
            <p className="body">Three steps from a question to a second opinion.</p>
            <ol className="steps">
              {BOOKING_STEPS.map((s) => (
                <li key={s.id}>
                  <span className="t-editorial">{s.title}</span>
                  <p>{s.desc}</p>
                </li>
              ))}
            </ol>
            <Link className="login sketch t-mono" href="/sketch">No drawings yet? Sketch your space &rarr;</Link>
          </div>
          <p className="think">Don&rsquo;t just think it...</p>
          <div className="side-r act">
            <h2 className="t-display">
              We Prefer to <span className="sr-only">ACT</span><span aria-hidden="true"><i>A</i><i>C</i><i>T</i></span> Outside the Box
            </h2>
            <Link className="pill t-mono" href="/platter">Find Your Expert</Link>
            <Link className="login t-mono" href="/login">Already a member? Log in</Link>
            <p className="after t-mono">Or Sign In and Find Your Compass</p>
          </div>
        </div>
      </div>
    </section>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Hud from "@/components/story/Hud";
import {
  NARROW, all, beatOf, captions, drive, followFocus, isCalm, lerp, moveHud, range, scrollToBeat, smooth,
} from "@/components/story/engine";
import { FIELDS, type FieldKey } from "../experts/fields";
import { DEFAULT_EXPERTS, type ExpertProfile } from "../experts/expertsData";
import { useExperts } from "../experts/useExperts";
import { platterMarkup, rgb } from "./platterDrawing";

/** Scroll share of the title, then of each field. */
const SHARES = [1.3, ...FIELDS.map(() => 1.4)];
const SLICE = 360 / FIELDS.length;
/** Turn that brings slice k to the front (90 degrees). */
const front = (k: number) => 60 - k * SLICE;

function play(stage: HTMLElement) {
  const calm = isCalm();
  const svg = stage.querySelector<SVGElement>(".draw")!, tabRow = stage.querySelector<HTMLElement>(".tabs")!, tabs = all(tabRow, "button"), says = all(stage, ".say > *");

  // The slices are shaded in code, so read the theme's colours and read them again when it changes.
  let fields: { key: FieldKey; colour: ReturnType<typeof rgb> }[] = [], ground = rgb("#000000");
  const readColours = () => {
    const css = getComputedStyle(stage);
    ground = rgb(css.getPropertyValue("--bg"));
    fields = FIELDS.map((f) => ({ key: f.key, colour: rgb(css.getPropertyValue(f.tint)) }));
  };
  readColours();
  const themeWatch = new MutationObserver(readColours);
  themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  let drawn = "";
  const stopDrive = drive(stage, ({ p, time, W, H }) => {
    moveHud(stage, p, H);
    const [i, t] = beatOf(p, SHARES);
    const narrow = W <= NARROW;
    captions(says, i, t);

    const move = calm ? 1 : smooth(range(t, 0, 0.3));
    const served = i - 1;
    const turn = i === 0 ? (calm ? 0 : -100 + t * 100) : lerp(i === 1 ? 0 : front(served - 1), front(served), move);
    const lift = i ? range(t, 0.12, 0.32) * (i < SHARES.length - 1 ? 1 - range(t, 0.9, 1) : 1) : 0;

    // Whole and centred under the title, then to the side (or the top, on a phone) once it serves.
    const whole = [W * 0.5, H * (narrow ? 0.73 : 0.95), Math.min(W * (narrow ? 0.44 : 0.33), H * 0.62) / 150];
    const aside = narrow ? [W * 0.5, H * 0.27, Math.min(W * 0.4, H * 0.23) / 150] : [W * 0.73, H * 0.56, Math.min(W * 0.235, H * 0.46) / 150];
    const g = i === 0 ? 0 : i === 1 ? move : 1;
    const [cx, cy, zoom] = whole.map((v, n) => lerp(v, aside[n], g));
    svg.setAttribute("viewBox", `${-cx / zoom} ${-cy / zoom} ${W / zoom} ${H / zoom}`);
    const markup = platterMarkup({ fields, ground, turn, served, lift, time: calm ? 0 : time });
    if (markup !== drawn) svg.innerHTML = drawn = markup;

    tabs.forEach((b, k) => b.setAttribute("aria-pressed", String(k === served)));
    tabRow.style.opacity = i || narrow ? "1" : "0";
  });

  // Tap a slice to be served that field. A drag that starts on the pie still scrolls the page.
  let down: { x: number; y: number; k: number } | null = null;
  const onDown = (e: PointerEvent) => {
    const slice = (e.target as Element).closest<SVGElement>(".slice");
    down = slice ? { x: e.clientX, y: e.clientY, k: Number(slice.dataset.i) } : null;
  };
  const onUp = (e: PointerEvent) => {
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 10) scrollToBeat(stage, SHARES, down.k + 1);
    down = null;
  };
  const onCancel = () => (down = null);
  svg.addEventListener("pointerdown", onDown);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onCancel);

  const stopFocus = followFocus(stage, says, SHARES);
  return () => {
    stopDrive();
    stopFocus();
    themeWatch.disconnect();
    svg.removeEventListener("pointerdown", onDown);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onCancel);
  };
}

function Who({ expert, others, onPick }: { expert: ExpertProfile; others: ExpertProfile[]; onPick: (id: string) => void }) {
  const router = useRouter();
  const [first, ...rest] = expert.full_name.split(" ");
  return (
    <>
      {expert.avatar_url && (
        // eslint-disable-next-line @next/next/no-img-element -- portraits come from any storage URL
        <img className="portrait" src={expert.avatar_url} alt="" loading="lazy" />
      )}
      <h3 className="t-editorial">{first}{rest.length > 0 && <><br />{rest.join(" ")}</>}</h3>
      <p className="role t-mono">{expert.expert_role}</p>
      <p className="bio">{expert.bio}</p>
      <ul className="tags">
        {expert.tags?.map((t) => <li key={t}>{t.charAt(0) + t.slice(1).toLowerCase().replace(/\bd\b/, "D")}</li>)}
      </ul>
      <button
        type="button"
        className="pill t-mono"
        aria-label={`Book a session with ${expert.full_name}`}
        onClick={() => {
          // The dashboard opens the booking form on this expert after sign-in.
          try {
            localStorage.setItem("platter_selected_expert", expert.id);
          } catch {
            /* storage blocked: they pick the expert again after signing in */
          }
          router.push("/login");
        }}
      >
        Book a session &rarr;
      </button>
      {others.length > 0 && (
        <div className="others">
          {others.map((e) => <button key={e.id} type="button" onClick={() => onPick(e.id)}>{e.full_name}</button>)}
        </div>
      )}
    </>
  );
}

/**
 * P2: The Platter. The pie turns as you scroll and serves one field at a time,
 * with an expert from that field beside it. Experts come from the database;
 * until they arrive (and if it can't be reached) the ones in expertsData show.
 */
export default function Platter() {
  const stage = useRef<HTMLElement>(null);
  const { experts, loading } = useExperts();
  const [picked, setPicked] = useState<Partial<Record<FieldKey, string>>>({});
  useEffect(() => (stage.current ? play(stage.current) : undefined), []);

  const list = loading ? DEFAULT_EXPERTS : experts;
  return (
    <section ref={stage} className="stage serve" id="collective" aria-label="The Platter: experts by field">
      <div className="pin glow">
        <Hud />
        <svg className="draw" aria-hidden="true" />
        <div className="say">
          <div className="menu">
            <h2 className="t-editorial">The Platter</h2>
            <p>
              Please go through our heavily curated menu of experts from a variety of fields. We are always looking for experts and professionals in
              other fields to add to our repertoire, although we expect a certain level of... Aura.
            </p>
          </div>
          {FIELDS.map((f) => {
            const here = list.filter((e) => (e.field ?? "architecture") === f.key);
            const expert = here.find((e) => e.id === picked[f.key]) ?? here[0];
            return (
              <div key={f.key} className="who" style={{ "--c": `var(${f.tint})` } as React.CSSProperties}>
                <p className="field t-mono">{f.name}: {f.tagline}</p>
                {expert ? (
                  <Who expert={expert} others={here.filter((e) => e !== expert)} onPick={(id) => setPicked((v) => ({ ...v, [f.key]: id }))} />
                ) : (
                  <>
                    <h3 className="t-editorial">{f.name}</h3>
                    <p className="role t-mono">No one at this table yet</p>
                    <p className="bio">We&rsquo;re still choosing who to invite. Tell us what you&rsquo;re working on and we&rsquo;ll let you know.</p>
                    <a className="pill t-mono" href="#talk" style={{ marginTop: 28 }}>Talk to us</a>
                  </>
                )}
              </div>
            );
          })}
        </div>
        <div className="tabs" role="group" aria-label="Choose a field">
          {FIELDS.map((f, k) => (
            <button key={f.key} type="button" className="t-mono" onClick={() => stage.current && scrollToBeat(stage.current, SHARES, k + 1)}>
              {f.name}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

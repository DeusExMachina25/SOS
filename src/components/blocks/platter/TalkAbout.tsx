"use client";

import { useEffect, useRef } from "react";
import { isCalm, onFrame, pick, trackPointer } from "@/components/story/engine";

const TINTS = ["--violet", "--clay", "--ink", "--pale", "--deep"];

/** P7: two boxes, one that changes colour. They pull apart as you move. */
export default function TalkAbout() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!root.current || isCalm()) return;
    const [outline, solid] = root.current.querySelectorAll("i");
    const { point, stop } = trackPointer();
    let x = 0, y = 0;
    const stopFrame = onFrame(() => {
      x += (point.x / window.innerWidth - 0.5 - x) * 0.1;
      y += (point.y / window.innerHeight - 0.5 - y) * 0.1;
      outline.style.transform = `translate(${x * -46}px,${y * -46}px)`;
      solid.style.transform = `translate(${x * 60}px,${y * 60}px)`;
    });
    const colour = setInterval(() => (solid.style.backgroundColor = `var(${pick(TINTS)})`), 1400);
    return () => {
      stop();
      stopFrame();
      clearInterval(colour);
    };
  }, []);
  return (
    <div className="wrap" aria-hidden="true">
      <div ref={root} className="boxes"><i /><i /></div>
    </div>
  );
}

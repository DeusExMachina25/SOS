import type { SVGProps } from "react";

/**
 * The one drawing on the home page, in its three lives: compass, floor plan,
 * nine-dot puzzle. HomeStory moves it by its `data-part` and `data-g` names.
 *
 * Units: the compass has radius 100 and everything is centred on 0,0. The
 * camera is the SVG's viewBox, so lines stay sharp however close it gets.
 */
const INK = "var(--ink)";

const at = (r: number, deg: number) =>
  [r * Math.sin((deg * Math.PI) / 180), -r * Math.cos((deg * Math.PI) / 180)].map((v) => v.toFixed(2)).join(" ");
/** Short radial lines from radius `a` to `b(deg)`, one every `step` degrees. */
const dial = (upTo: number, step: number, a: number, b: (deg: number) => number) =>
  Array.from({ length: Math.round(upTo / step) }, (_, i) => `M${at(a, i * step)}L${at(b(i * step), i * step)}`).join("");

const TICKS = dial(360, 3, 97, (d) => 97 - (d % 90 === 0 ? 12 : d % 15 === 0 ? 7 : 3.4));
/** Finer marks and degrees, shown only in the close-up. */
const FINE_TICKS = dial(360, 1, 97, () => 94.6) + dial(90, 0.2, 97, () => 96.2);
const DEGREES = Array.from({ length: 12 }, (_, i) => i * 30).filter((d) => d % 90);

const ROOMS = [
  { x: 40, y: 30, w: 170, h: 100, name: "Bedroom", size: "3.6 × 3.0 m", tint: "--f1" },
  { x: 210, y: 30, w: 150, h: 100, name: "Kitchen", size: "3.2 × 3.0 m", tint: "--clay" },
  { x: 40, y: 130, w: 230, h: 120, name: "Living", size: "4.8 × 3.6 m", tint: "--violet" },
  { x: 270, y: 130, w: 90, h: 120, name: "Bath", size: "1.9 × 3.6 m", tint: "--pale" },
];

const DOTS = [20, 60, 100];
/** The four straight lines that solve the puzzle, corner to corner. Two corners are outside the box. */
export const ZIGZAG = [[140, 140], [20, 20], [140, 20], [20, 140], [20, 20]] as const;
const ZIGZAG_TINTS = ["--violet", "--clay", "--pale", "--ink"];

/** A line that draws itself. Lines with the same `g` are inked together. */
function Line({ g, d, w, c = INK, ...rest }: { g: string; d: string; w: number; c?: string } & SVGProps<SVGPathElement>) {
  return <path data-g={g} d={d} pathLength={1} fill="none" stroke={c} strokeWidth={w} strokeDasharray="1 1" strokeDashoffset={1} {...rest} />;
}

export default function HomeDrawing() {
  return (
    <svg className="draw" data-part="svg" aria-hidden="true">
      <g data-part="compass">
        <g data-part="base">
          <circle r="100" fill="var(--panel)" stroke="var(--violet)" strokeWidth=".7" />
        </g>
        <path data-part="wall" fill="var(--panel)" stroke="var(--violet)" strokeWidth=".5" />
        <g data-part="top">
          <circle r="100" fill="var(--panel)" />
          <circle r="100" fill="none" stroke={INK} strokeWidth="1" />
          <path d={TICKS} stroke={INK} strokeWidth=".55" />
          <g data-part="fine">
            <circle r="86" fill="none" stroke={INK} strokeWidth=".3" opacity=".5" />
            <path d={FINE_TICKS} stroke="var(--violet)" strokeWidth=".12" />
            {DEGREES.map((d) => (
              <text key={d} className="deg" transform={`rotate(${d}) translate(0,-80)`}>{d}</text>
            ))}
          </g>
          {/* How far apart the two opinions are */}
          <g data-part="gap">
            <path data-part="gap-fill" fill="var(--violet)" opacity=".22" />
            <path data-part="gap-edge" fill="none" stroke="var(--violet)" strokeWidth="1.4" />
          </g>
          {["N", "E", "S", "W"].map((c, i) => (
            <text key={c} transform={`rotate(${i * 90}) translate(0,-62)`} fontSize="12">{c}</text>
          ))}
          <g data-part="shade">
            <path d="M0-84L6 0L0 40L-6 0Z" fill="#000" opacity=".35" />
          </g>
        </g>
        {/* Dashed is the visitor's opinion, solid is the expert's */}
        <g data-part="needles">
          <g data-part="ours">
            <path d="M0-84L6 0L0 40L-6 0Z" fill="var(--clay)" />
            <path d="M0-84L0 40L-6 0Z" fill="#000" opacity=".16" />
          </g>
          <path data-part="yours" d="M0-78L4.6 0L0 34L-4.6 0Z" fill="none" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" strokeDasharray="3 2.2" />
          <circle r="5" fill="var(--bg)" stroke={INK} strokeWidth="1.4" />
          <text data-part="yours-tag" className="tag">Yours</text>
          <text data-part="ours-tag" className="tag" style={{ fill: "var(--clay)" }}>Ours</text>
        </g>
      </g>

      <g data-part="plan" transform="scale(.62) translate(-200 -140)">
        {ROOMS.map((r) => (
          <rect key={r.name} data-room={0.2} x={r.x} y={r.y} width={r.w} height={r.h} style={{ fill: `var(${r.tint})` }} opacity="0" />
        ))}
        <Line g="a" d="M40 30H360V250H40Z" w={5} strokeLinecap="square" />
        {["M210 30V130", "M40 130H150", "M180 130H360", "M270 130V180", "M270 212V250"].map((d) => <Line key={d} g="b" d={d} w={3.4} />)}
        {["M85 30H155", "M250 30H320", "M360 160V220"].map((d) => <Line key={d} g="b" d={d} w={2} c="var(--bg)" />)}
        {["M150 130A30 30 0 0 0 180 160M180 130V160", "M270 180A32 32 0 0 1 302 212M270 212H302"].map((d) => <Line key={d} g="b" d={d} w={1.3} />)}
        {ROOMS.map((r) => (
          <g key={r.name} data-room={1} opacity="0">
            <text x={r.x + r.w / 2} y={r.y + r.h / 2} fontSize="13">{r.name}</text>
            <text className="dim" x={r.x + r.w / 2} y={r.y + r.h / 2 + 15}>{r.size}</text>
          </g>
        ))}
        <g data-room={1} opacity="0">
          <path d="M40 272H360M40 266V278M360 266V278" stroke="var(--soft)" fill="none" />
          <text className="dim" x="200" y="291">9.6 m</text>
        </g>
        {/* The second opinion, in pencil */}
        <Line g="c" d="M190 138C190 122 142 120 141 140C140 164 194 164 190 138" w={2.6} c="var(--clay)" strokeLinecap="round" />
        <Line g="d" d="M183 122C195 70 215 30 238 6" w={2.6} c="var(--clay)" strokeLinecap="round" />
        <text data-part="note" className="hand" x="244" y="4" opacity="0">widen to 900?</text>
      </g>

      <g data-part="nine" transform="translate(-60 -60)">
        <rect data-part="box" x="4" y="4" width="112" height="112" fill="none" stroke="var(--soft)" strokeWidth=".7" strokeDasharray="3 3" />
        {ZIGZAG_TINTS.map((tint, i) => (
          <line key={tint} data-zig="" x1={ZIGZAG[i][0]} y1={ZIGZAG[i][1]} x2={ZIGZAG[i][0]} y2={ZIGZAG[i][1]} style={{ stroke: `var(${tint})` }} strokeWidth="2.6" strokeLinecap="round" />
        ))}
        {DOTS.flatMap((y) => DOTS.map((x) => <circle key={`${x}-${y}`} data-dot="" cx={x} cy={y} r="4.4" fill={INK} />))}
        <circle data-part="pen" r="6.5" fill="none" stroke="var(--clay)" strokeWidth="1.8" />
      </g>
    </svg>
  );
}

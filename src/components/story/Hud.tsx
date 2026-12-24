/** "Motion becomes measurement": the ruler and readout over a pinned scene. Moved by `moveHud`. */
export default function Hud() {
  return (
    <div className="hud" aria-hidden="true">
      <div className="rule" />
      <div className="scan" />
      <p className="t-mono">
        Motion becomes measurement
        <br />
        pos <span>000000</span>
        <br />
        nrm <span>0.000</span>
      </p>
    </div>
  );
}

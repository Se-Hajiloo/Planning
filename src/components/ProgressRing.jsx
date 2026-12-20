import { useId } from "react";
import CountUp from "./CountUp.jsx";

const R = 40;
const C = 2 * Math.PI * R;

// A ring that fills up with the colours of the theme
function ProgressRing({ pct, label }) {
  const id = useId();
  return (
    <div className="ring" role="progressbar" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100" aria-label={label}>
      <svg viewBox="0 0 100 100" width="104" height="104" aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: "var(--accent)" }} />
            <stop offset="1" style={{ stopColor: "var(--star)" }} />
          </linearGradient>
        </defs>
        <circle className="ring-track" cx="50" cy="50" r={R} />
        <circle className="ring-bar" cx="50" cy="50" r={R} stroke={`url(#${id})`} style={{ "--c": C, "--p": pct, strokeDasharray: C }} />
      </svg>
      <span className="ring-num"><CountUp value={pct} />%</span>
    </div>
  );
}

export default ProgressRing;

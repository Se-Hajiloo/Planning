// A ring that empties as time runs out. tone: "event" | "break" | "wait" (decides the colour)
function TimerRing({ fraction, tone = "event", children }) {
  const R = 54;
  const C = 2 * Math.PI * R;
  const f = Math.min(1, Math.max(0, fraction));
  return (
    <div className={`timer-ring tone-${tone}`}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle className="tr-track" cx="60" cy="60" r={R} />
        <circle className="tr-bar" cx="60" cy="60" r={R} stroke={2} strokeDasharray={C} strokeDashoffset={C * (1 - f)} />
      </svg>
      <div className="tr-center">{children}</div>
    </div>
  );
}

export default TimerRing;

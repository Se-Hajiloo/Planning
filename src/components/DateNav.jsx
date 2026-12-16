import { addDays, formatDate, todayStr } from "../lib/time.js";

function DateNav({ date, onChange }) {
  const isToday = date === todayStr();
  return (
    <div className="datenav">
      <button type="button" className="btn small" onClick={() => onChange(addDays(date, -1))} aria-label="Previous day">‹</button>
      <h2>{formatDate(date)}{isToday && <span className="muted"> · Today</span>}</h2>
      <button type="button" className="btn small" onClick={() => onChange(addDays(date, 1))} aria-label="Next day">›</button>
      <input
        type="date"
        className="input datepick"
        value={date}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        aria-label="Pick a date"
      />
      {!isToday && (
        <button type="button" className="btn small" onClick={() => onChange(todayStr())}>Today</button>
      )}
    </div>
  );
}

export default DateNav;

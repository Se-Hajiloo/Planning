import { useLang } from "../context/LangContext.jsx";
import { addDays, todayStr } from "../lib/time.js";

function DateNav({ date, onChange }) {
  const { t, dir, fmtDate } = useLang();
  const isToday = date === todayStr();
  const rtl = dir === "rtl";
  return (
    <div className="datenav">
      {/* in right-to-left the "previous" arrow points right */}
      <button type="button" className="btn small" onClick={() => onChange(addDays(date, -1))} aria-label={t("date.prev")}>
        {rtl ? "›" : "‹"}
      </button>
      <h2>
        {fmtDate(date)}
        {isToday && <span className="muted"> · {t("date.today")}</span>}
      </h2>
      <button type="button" className="btn small" onClick={() => onChange(addDays(date, 1))} aria-label={t("date.next")}>
        {rtl ? "‹" : "›"}
      </button>
      <input
        type="date"
        className="input datepick"
        value={date}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        aria-label={t("date.pick")}
      />
      {!isToday && (
        <button type="button" className="btn small" onClick={() => onChange(todayStr())}>{t("date.today")}</button>
      )}
    </div>
  );
}

export default DateNav;

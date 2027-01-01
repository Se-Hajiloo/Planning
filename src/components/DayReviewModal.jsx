import { useData } from "../context/DataContext.jsx";
import { useLang } from "../context/LangContext.jsx";
import { daySummary } from "../lib/run.js";
import { hhmm } from "../lib/time.js";
import Modal from "./Modal.jsx";
import styles from "./Modal.module.css";

// What was recorded on the day, to check before it is completed. Nothing is saved until you confirm.
function DayReviewModal({ date, onConfirm, onClose }) {
  const { events, runs } = useData();
  const { t, n, dur, fmtDate } = useLang();
  const day = daySummary(events, runs, date);
  const time = (sec) => dur(Math.round(sec / 60));
  const span = (a, b) => <span className="muted" dir="ltr">{n(hhmm(a))} – {n(hhmm(b))}</span>;

  return (
    <Modal title={t("day.title")} onClose={onClose} initialFocus="[data-confirm]">
      <div className={`${styles.form} day-review`}>
        <p className="muted">{fmtDate(date)}</p>
        <div className="run-stats">
          <div><strong>{time(day.activeSec)}</strong><span className="muted">{t("day.active")}</span></div>
          <div><strong>{time(day.breakSec)}</strong><span className="muted">{t("day.breaks")}</span></div>
          <div><strong>{n(day.events.length)}</strong><span className="muted">{t("day.done")}</span></div>
        </div>

        <h3>{t("day.events")}</h3>
        {day.events.length === 0 ? <p className="muted">{t("day.noEvents")}</p> : (
          <ul className="plain-list">
            {day.events.map((e) => (
              <li key={e.id}>
                <span dir="auto">{e.title}</span>
                {e.actual ? span(e.actual.startedAt, e.actual.endedAt) : <span className="muted"><span dir="ltr">{n(e.start)} – {n(e.end)}</span> ({t("day.planned")})</span>}
              </li>
            ))}
          </ul>
        )}

        {day.interrupted.length > 0 && (
          <>
            <h3>{t("day.interrupted")}</h3>
            <ul className="plain-list">
              {day.interrupted.map((s) => (
                <li key={s.run.id}>
                  <span>
                    {t("history.session", { n: s.no })} · {[s.outcome === "stopped" && t("run.outcome.stopped"), s.pauses > 0 && t("day.pauses", { count: s.pauses, time: time(s.pausedSec) })].filter(Boolean).join(" · ")}
                  </span>
                  {s.run.endedAt && span(s.run.startedAt, s.run.endedAt)}
                </li>
              ))}
            </ul>
          </>
        )}

        {day.breaks.length > 0 && (
          <>
            <h3>{t("run.breakDetails")}</h3>
            <ul className="plain-list">
              {day.breaks.map((b) => <li key={b.startedAt}><span>{time(b.sec)}</span>{span(b.startedAt, b.endedAt)}</li>)}
            </ul>
          </>
        )}

        <div className={styles.actions}>
          <button type="button" className="btn" onClick={onClose}>{t("edit.cancel")}</button>
          <button type="button" className="btn primary" data-confirm onClick={onConfirm}>{t("day.confirm")}</button>
        </div>
      </div>
    </Modal>
  );
}

export default DayReviewModal;

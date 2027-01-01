import { useData } from "../context/DataContext.jsx";
import { useLang } from "../context/LangContext.jsx";
import { hhmm } from "../lib/time.js";

function StatusChip({ status }) {
  const { t } = useLang();
  return <span className={`run-chip run-${status}`}>{t(`run.status.${status}`)}</span>;
}

// the list of the session's events (also the content of the review)
function RunItems({ run, showBreaks }) {
  const { t, n, dur } = useLang();
  const { settings } = useData();
  return (
    <ol className="run-items">
      {run.items.map((it, i) => (
        <li key={`${it.eventId}-${i}`} className={`run-item run-${it.status}`}>
          {showBreaks && i > 0 && settings.autoBreaks && settings.breakMinutes > 0 && (
            <span className="run-break">{t("run.breakLen", { dur: dur(settings.breakMinutes) })}</span>
          )}
          <div className="run-row">
            <span className="run-no">{n(i + 1)}</span>
            <div className="run-main">
              <strong dir="auto">{it.title}</strong>
              <span className="muted" dir="ltr">
                {n(it.start)} – {n(it.end)}
                {it.startedAt && it.endedAt ? ` · ${n(hhmm(it.startedAt))} – ${n(hhmm(it.endedAt))}` : ""}
              </span>
            </div>
            <StatusChip status={it.status} />
          </div>
        </li>
      ))}
    </ol>
  );
}

export default RunItems;

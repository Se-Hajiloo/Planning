import { useLang } from "../context/LangContext.jsx";
import { runSummary } from "../lib/run.js";
import { hhmm } from "../lib/time.js";
import RunItems from "./RunItems.jsx";
import RunStats from "./RunStats.jsx";

// A session in the history. no: which session of that day it was. children: buttons
function SessionCard({ run, no, plain, children }) {
  const { t, n, fmtDate } = useLang();
  const sum = runSummary(run);
  return (
    <article className={plain ? "history-card" : "glass panel history-card"}>
      <header className="row-between">
        <div>
          <strong>{t("history.session", { n: no })}</strong>{" "}
          <span className={`badge badge-${sum.outcome}`}>{t(`run.outcome.${sum.outcome}`)}</span>
          <p className="muted">
            {fmtDate(run.date)}
            {run.startedAt && <> · <span dir="ltr">{n(hhmm(run.startedAt))} – {run.endedAt ? n(hhmm(run.endedAt)) : "…"}</span></>}
          </p>
        </div>
        {children && <div className="history-actions">{children}</div>}
      </header>
      <RunStats summary={sum} breaks={(run.breaks || []).length} />
      <RunItems run={run} />
    </article>
  );
}

export default SessionCard;

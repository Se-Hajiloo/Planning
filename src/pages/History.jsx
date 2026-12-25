import { Link } from "react-router-dom";
import { useData } from "../context/DataContext.jsx";
import { useLang } from "../context/LangContext.jsx";
import { runSummary } from "../lib/run.js";
import { pad } from "../lib/time.js";
import { TrashIcon } from "../components/Icons.jsx";
import { RunItems } from "./Run.jsx";

const hhmm = (ms) => {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

// Every saved session as a card, grouped by day (several sessions a day are fine)
function History() {
  const { runs, deleteRun } = useData();
  const { t, n, dur, fmtDate } = useLang();

  const finished = runs.filter((r) => r.status !== "active");
  const days = [...new Set(finished.map((r) => r.date))].sort().reverse();

  if (finished.length === 0) {
    return (
      <section className="glass panel empty-box">
        <h2>{t("nav.history")}</h2>
        <p className="muted">{t("history.empty")}</p>
        <Link className="btn primary" to="/run">{t("nav.run")}</Link>
      </section>
    );
  }

  return (
    <>
      <h2>{t("nav.history")}</h2>
      {days.map((date) => {
        const list = finished.filter((r) => r.date === date).sort((a, b) => (a.startedAt || a.createdAt) - (b.startedAt || b.createdAt));
        return (
          <section key={date} className="stack">
            <h3 className="section-title">{fmtDate(date)}</h3>
            {list.map((r, i) => {
              const sum = runSummary(r);
              const label = t("history.session", { n: n(i + 1) });
              return (
                <article key={r.id} className="glass panel history-card">
                  <header className="row-between">
                    <div>
                      <strong>{label}</strong>
                      {r.startedAt && r.endedAt && <span className="muted" dir="ltr"> · {n(hhmm(r.startedAt))} – {n(hhmm(r.endedAt))}</span>}
                    </div>
                    <div className="history-actions">
                      {r.status === "review" && <Link className="btn small" to="/run">{t("history.review")}</Link>}
                      <button
                        type="button"
                        className="task-icon task-del"
                        aria-label={t("history.delete", { label })}
                        onClick={() => window.confirm(t("history.confirmDelete")) && deleteRun(r.id)}
                      >
                        <TrashIcon />
                      </button>
                    </div>
                  </header>
                  <div className="run-stats">
                    <div><strong>{dur(Math.round(sum.totalSec / 60))}</strong><span className="muted">{t("run.totalLabel")}</span></div>
                    <div><strong>{n(sum.done)}</strong><span className="muted">{t("run.status.done")}</span></div>
                    <div><strong>{n(sum.skipped)}</strong><span className="muted">{t("run.status.skipped")}</span></div>
                  </div>
                  {r.status === "review" && <p className="muted">{t("history.waitingReview")}</p>}
                  <RunItems run={r} />
                </article>
              );
            })}
          </section>
        );
      })}
    </>
  );
}

export default History;

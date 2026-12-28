import { useMemo, useState } from "react";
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

function History() {
  const { runs, events, tasks, deleteRun } = useData();
  const { t, n, dur, fmtDate } = useLang();
  const [kind, setKind] = useState("all");
  const [order, setOrder] = useState("new");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const rows = useMemo(() => {
    const out = [];
    if (kind === "all" || kind === "session")
      runs
        .filter((r) => r.status !== "active" && !r.deleted)
        .forEach((r) =>
          out.push({
            type: "session",
            date: r.date,
            time: r.startedAt || r.createdAt,
            value: r,
          }),
        );
    if (kind === "all" || kind === "event")
      events
        .filter((e) => e.done)
        .forEach((e) =>
          out.push({
            type: "event",
            date: e.date,
            time: e.updatedAt || 0,
            value: e,
          }),
        );
    if (kind === "all" || kind === "task")
      tasks
        .filter((x) => x.done)
        .forEach((x) =>
          out.push({
            type: "task",
            date: x.date,
            time: x.updatedAt || 0,
            value: x,
          }),
        );
    return out
      .filter((x) => (!from || x.date >= from) && (!to || x.date <= to))
      .sort((a, b) =>
        order === "new"
          ? b.date.localeCompare(a.date) || b.time - a.time
          : a.date.localeCompare(b.date) || a.time - b.time,
      );
  }, [runs, events, tasks, kind, order, from, to]);

  return (
    <>
      <h2>{t("nav.history")}</h2>
      <section className="glass panel history-filters">
        <div className="row-between">
          <label>
            {t("history.type")}{" "}
            <select
              className="input"
              value={kind}
              onChange={(e) => setKind(e.target.value)}
            >
              <option value="all">{t("history.all")}</option>
              <option value="session">{t("history.sessions")}</option>
              <option value="event">{t("nav.schedule")}</option>
              <option value="task">{t("nav.tasks")}</option>
            </select>
          </label>
          <label>
            {t("history.sort")}{" "}
            <select
              className="input"
              value={order}
              onChange={(e) => setOrder(e.target.value)}
            >
              <option value="new">{t("history.newest")}</option>
              <option value="old">{t("history.oldest")}</option>
            </select>
          </label>
        </div>
        <div className="row-between">
          <label>
            {t("history.from")}{" "}
            <input
              className="input"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label>
            {t("history.to")}{" "}
            <input
              className="input"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
          <button
            type="button"
            className=" clearDate btn danger small "
            onClick={() => {
              setFrom("");
              setTo("");
            }}
          >
            {t("history.clearDates")}
          </button>
        </div>
      </section>
      {rows.length === 0 ? (
        <section className="glass panel empty-box">
          <p className="muted">{t("history.empty")}</p>
          <Link className="btn primary" to="/run">
            {t("nav.run")}
          </Link>
        </section>
      ) : (
        rows.map((row) => {
          if (row.type === "session") {
            const r = row.value;
            const sum = runSummary(r);
            return (
              <article key={`run-${r.id}`} className="glass panel history-card">
                <header className="row-between">
                  <div>
                    <strong>{t("history.session", { n: n(1) })}</strong>
                    <span className="muted">
                      {" "}
                      · {fmtDate(r.date)}{" "}
                      {r.startedAt && r.endedAt
                        ? ` · ${n(hhmm(r.startedAt))} – ${n(hhmm(r.endedAt))}`
                        : ""}
                    </span>
                  </div>
                  <div className="history-actions">
                    {r.status === "review" && (
                      <Link className="btn small" to="/run">
                        {t("history.review")}
                      </Link>
                    )}
                    <button
                      type="button"
                      className="task-icon task-del"
                      aria-label={t("history.delete", { label: "session" })}
                      onClick={() =>
                        window.confirm(t("history.confirmDelete")) &&
                        deleteRun(r.id)
                      }
                    >
                      <TrashIcon />
                    </button>
                  </div>
                </header>
                <div className="run-stats">
                  <div>
                    <strong>{dur(Math.round(sum.totalSec / 60))}</strong>
                    <span className="muted">{t("run.totalLabel")}</span>
                  </div>
                  <div>
                    <strong>{dur(Math.round(sum.breakSec / 60))}</strong>
                    <span className="muted">
                      {t("run.breakTotal", { count: (r.breaks || []).length })}
                    </span>
                  </div>
                  <div>
                    <strong>{n(sum.done)}</strong>
                    <span className="muted">{t("run.status.done")}</span>
                  </div>
                </div>
                <RunItems run={r} />
              </article>
            );
          }
          const item = row.value;
          return (
            <article
              key={`${row.type}-${item.id}`}
              className="glass panel history-card"
            >
              <div className="row-between">
                <div>
                  <span className="muted">
                    {fmtDate(row.date)} ·{" "}
                    {row.type === "event"
                      ? t("history.event")
                      : t("history.task")}
                  </span>
                  <h3>{row.type === "event" ? item.title : item.text}</h3>
                </div>
                <span className="badge">{t("history.completed")}</span>
              </div>
              {row.type === "event" && (
                <span className="muted" dir="ltr">
                  {n(item.start)} – {n(item.end)}
                </span>
              )}
            </article>
          );
        })
      )}
    </>
  );
}
export default History;

import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import ConfirmModal from "../components/ConfirmModal.jsx";
import { TrashIcon } from "../components/Icons.jsx";
import SessionCard from "../components/SessionCard.jsx";
import SharedItems from "../components/SharedItems.jsx";
import Tabs from "../components/Tabs.jsx";
import { useData } from "../context/DataContext.jsx";
import { useLang } from "../context/LangContext.jsx";
import { useSocial } from "../context/SocialContext.jsx";
import { historyRows } from "../lib/history.js";
import { todayStr } from "../lib/time.js";

function MyHistory() {
  const { runs, events, tasks, deleteRun } = useData();
  const { openShare } = useSocial();
  const { t, n, fmtDate } = useLang();
  const [kind, setKind] = useState("all");
  const [order, setOrder] = useState("new");
  const [dates, setDates] = useState("any"); // any | day | range
  const [day, setDay] = useState(() => todayStr());
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [deleting, setDeleting] = useState(null);

  const range = dates === "day" ? [day, day] : dates === "range" ? [from, to] : ["", ""];
  const [first, last] = range;
  const rows = useMemo(() => historyRows({ runs, events, tasks }, { kind, order, from: first, to: last }), [runs, events, tasks, kind, order, first, last]);

  return (
    <>
      <section className="glass panel history-filters">
        <Tabs
          label={t("history.type")}
          value={kind}
          onChange={setKind}
          tabs={[
            { id: "all", label: t("history.all") },
            { id: "session", label: t("history.sessions") },
            { id: "event", label: t("history.events") },
            { id: "task", label: t("nav.tasks") },
          ]}
        />
        <div className="filter-row">
          <label className="field">
            <span>{t("history.sort")}</span>
            <select className="input flat" value={order} onChange={(e) => setOrder(e.target.value)}>
              <option value="new">{t("history.newest")}</option>
              <option value="old">{t("history.oldest")}</option>
            </select>
          </label>
          <label className="field">
            <span>{t("history.dates")}</span>
            <select className="input flat" value={dates} onChange={(e) => setDates(e.target.value)}>
              <option value="any">{t("history.anyDate")}</option>
              <option value="day">{t("history.oneDay")}</option>
              <option value="range">{t("history.range")}</option>
            </select>
          </label>
          {dates === "day" && (
            <label className="field">
              <span>{t("edit.date")}</span>
              <input className="input flat" type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} />
            </label>
          )}
          {dates === "range" && (
            <>
              <label className="field">
                <span>{t("history.from")}</span>
                <input className="input flat" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
              </label>
              <label className="field">
                <span>{t("history.to")}</span>
                <input className="input flat" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
              </label>
            </>
          )}
        </div>
        <div className="row-between">
          <span className="muted" role="status">{t("history.found", { count: rows.length })}</span>
          <button type="button" className="btn small" onClick={() => openShare({ kind: "history", date: dates === "day" ? day : rows[0]?.date })}>{t("history.share")}</button>
        </div>
      </section>

      {rows.length === 0 && (
        <section className="glass panel empty-box">
          <p className="muted">{t("history.empty")}</p>
          <Link className="btn primary" to="/run">{t("nav.run")}</Link>
        </section>
      )}
      {rows.map(({ type, item, no }) =>
        type === "session" ? (
          <SessionCard key={item.id} run={item} no={no}>
            {item.status !== "complete" && <Link className="btn small" to="/run">{t(item.status === "review" ? "history.review" : "history.open")}</Link>}
            {item.status !== "active" && (
              <button type="button" className="task-icon task-del" aria-label={t("history.delete", { label: t("history.session", { n: no }) })} onClick={() => setDeleting(item)}>
                <TrashIcon />
              </button>
            )}
          </SessionCard>
        ) : (
          <article key={`${type}-${item.id}`} className="glass panel history-card">
            <div className="row-between">
              <div>
                <span className="muted">{fmtDate(item.date)} · {t(`history.${type}`)}</span>
                <h3 dir="auto">{type === "event" ? item.title : item.text}</h3>
              </div>
              <span className="badge badge-done">{t("history.completed")}</span>
            </div>
            {type === "event" && <span className="muted history-time" dir="ltr">{n(item.start)} – {n(item.end)}</span>}
          </article>
        ),
      )}
      {deleting && (
        <ConfirmModal title={t("history.delete", { label: "" })} text={t("history.confirmDelete")} confirmLabel={t("ev.deleteBtn")} onConfirm={() => deleteRun(deleting.id)} onClose={() => setDeleting(null)} />
      )}
    </>
  );
}

function History() {
  const { t } = useLang();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "friends" ? "friends" : "mine";
  return (
    <>
      <Tabs
        label={t("nav.history")}
        value={tab}
        onChange={(id) => setParams(id === "friends" ? { tab: id } : {})}
        tabs={[{ id: "mine", label: t("history.mine") }, { id: "friends", label: t("nav.friends") }]}
      />
      {/* only hidden, so the filters stay as they were */}
      <div className="stack" hidden={tab !== "mine"}><MyHistory /></div>
      {tab === "friends" && <SharedItems kind="history" />}
    </>
  );
}

export default History;

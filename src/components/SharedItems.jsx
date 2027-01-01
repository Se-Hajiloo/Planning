import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useLang } from "../context/LangContext.jsx";
import { useSocial } from "../context/SocialContext.jsx";
import { toMin } from "../lib/time.js";
import LoadState from "./LoadState.jsx";
import Person from "./Person.jsx";
import SharedDay from "./SharedDay.jsx";

// One thing a friend shared. It is a copy: you can look at it or remove it, not change it.
function SharedCard({ share, focus }) {
  const { change } = useSocial();
  const { t, n, dur, fmtDate } = useLang();
  const [error, setError] = useState("");
  const ref = useRef(null);
  const { event, task, history } = share;
  const date = (event || task || history).date;
  const done = (event || task)?.done;

  useEffect(() => {
    if (focus) ref.current.scrollIntoView({ block: "center" });
  }, [focus]);

  const remove = async () => {
    const r = await change("/api/share-remove", { id: share.id });
    if (!r.ok) setError(r.error);
  };

  return (
    <article ref={ref} className={`glass panel shared ${focus ? "shared-focus" : ""}`}>
      <Person user={share.from} sub={share.from.fullName ? `${share.from.fullName} · ${t("shared.by")}` : t("shared.by")}>
        <button type="button" className="btn small" onClick={remove} aria-label={t("shared.removeAria", { title: event?.title || task?.text || fmtDate(date) })}>{t("shared.remove")}</button>
      </Person>
      <div className="row-between">
        <h3 dir="auto">{event ? event.title : task ? task.text : t("shared.day", { date: fmtDate(date) })}</h3>
        {done !== undefined && <span className={`badge ${done ? "badge-done" : ""}`}>{t(done ? "run.status.done" : "ev.notDone")}</span>}
      </div>
      {!history && (
        <p className="muted">
          {fmtDate(date)}
          {event && <> · <span dir="ltr">{n(event.start)} – {n(event.end)}</span> · {dur(toMin(event.end) - toMin(event.start))}</>}
          {task?.important && ` · ${t("task.important")}`}
        </p>
      )}
      {history && <SharedDay history={history} open={focus} />}
      {error && <p className="form-error" role="alert">{t(error)}</p>}
    </article>
  );
}

// Everything of one kind ("event" | "task" | "history") that friends shared with you
function SharedItems({ kind }) {
  const { sharesIn, status, refresh } = useSocial();
  const { t } = useLang();
  const [params] = useSearchParams();
  const list = sharesIn.filter((s) => s.kind === kind);

  if (status !== "ready") return <LoadState status={status} onRetry={refresh} />;
  if (list.length === 0) {
    return (
      <section className="glass panel empty-box">
        <p className="muted">{t(`shared.none.${kind}`)}</p>
        <Link className="btn small" to="/friends">{t("nav.friends")}</Link>
      </section>
    );
  }
  return list.map((s) => <SharedCard key={s.id} share={s} focus={params.get("share") === s.id} />);
}

export default SharedItems;

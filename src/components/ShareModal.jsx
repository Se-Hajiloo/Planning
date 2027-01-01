import { useState } from "react";
import { Link } from "react-router-dom";
import { useData } from "../context/DataContext.jsx";
import { useLang } from "../context/LangContext.jsx";
import { useSocial } from "../context/SocialContext.jsx";
import { byStart, sortTasks } from "../lib/schedule.js";
import { todayStr } from "../lib/time.js";
import Avatar from "./Avatar.jsx";
import LoadState from "./LoadState.jsx";
import Modal from "./Modal.jsx";
import styles from "./Modal.module.css";
import Tabs from "./Tabs.jsx";

const flip = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

// Choose what to share (events and tasks of a day, or the history of a day) and with whom.
// start: { kind: "items" | "history", date, events: [ids], tasks: [ids], to: [ids] }
function ShareModal({ start, onClose, onShared }) {
  const { events, tasks, runs, pushNow } = useData();
  const { friends, status, refresh, change } = useSocial();
  const { t, n, fmtDate } = useLang();
  const [kind, setKind] = useState(start.kind || "items");
  const [date, setDate] = useState(start.date || todayStr());
  const [pickedEvents, setPickedEvents] = useState(start.events || []);
  const [pickedTasks, setPickedTasks] = useState(start.tasks || []);
  const [to, setTo] = useState(start.to || []);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const dayEvents = events.filter((e) => e.date === date).sort(byStart);
  const dayTasks = sortTasks(tasks.filter((x) => x.date === date));
  const past = {
    events: dayEvents.filter((e) => e.done).length,
    tasks: dayTasks.filter((x) => x.done).length,
    runs: runs.filter((r) => r.date === date && r.status !== "active").length,
  };
  const chosen = kind === "history" ? past.events + past.tasks + past.runs : pickedEvents.length + pickedTasks.length;

  const changeDate = (value) => {
    if (!value) return;
    setDate(value);
    setPickedEvents([]);
    setPickedTasks([]);
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    // the server shares what IT knows about you, so send the latest changes first
    const synced = await pushNow();
    const r = synced.ok ? await change("/api/share", kind === "history" ? { to, history: date } : { to, events: pickedEvents, tasks: pickedTasks }) : synced;
    setBusy(false);
    if (!r.ok) setError(r.error);
    else {
      onShared();
      onClose();
    }
  };

  if (friends.length === 0) {
    return (
      <Modal title={t("share.title")} onClose={onClose}>
        {status === "ready" ? (
          <div className="empty-box">
            <p className="muted">{t("share.noFriends")}</p>
            <Link className="btn primary" to="/friends" onClick={onClose}>{t("friends.find")}</Link>
          </div>
        ) : (
          <LoadState status={status} onRetry={refresh} />
        )}
      </Modal>
    );
  }

  const row = (id, checked, toggle, text, extra) => (
    <li key={id}>
      <label className="pick">
        <input type="checkbox" checked={checked} onChange={toggle} />
        <span className="pick-text" dir="auto">{text}</span>
        {extra}
      </label>
    </li>
  );

  return (
    <Modal title={t("share.title")} onClose={onClose}>
      <form className={styles.form} onSubmit={submit}>
        <Tabs
          label={t("share.what")}
          value={kind}
          onChange={setKind}
          tabs={[{ id: "items", label: t("share.items") }, { id: "history", label: t("share.history") }]}
        />
        <label className={styles.field}>
          <span>{t("edit.date")}</span>
          <input className="input flat" type="date" value={date} onChange={(e) => changeDate(e.target.value)} />
        </label>

        {kind === "history" ? (
          <p className="muted">
            {chosen ? t("share.historyHint", { date: fmtDate(date), events: past.events, tasks: past.tasks, runs: past.runs }) : t("err.shareEmptyDay")}
          </p>
        ) : dayEvents.length + dayTasks.length === 0 ? (
          <p className="muted">{t("share.emptyDay")}</p>
        ) : (
          <fieldset className="pick-group">
            <legend>{t("share.what")}</legend>
            <ul className="pick-list">
              {dayEvents.map((e) => row(e.id, pickedEvents.includes(e.id), () => setPickedEvents((l) => flip(l, e.id)), e.title, <span className="muted" dir="ltr">{n(e.start)} – {n(e.end)}</span>))}
              {dayTasks.map((x) => row(x.id, pickedTasks.includes(x.id), () => setPickedTasks((l) => flip(l, x.id)), x.text, <span className="muted">{t("history.task")}</span>))}
            </ul>
          </fieldset>
        )}

        <fieldset className="pick-group">
          <legend>{t("share.with")}</legend>
          <ul className="pick-list">
            {friends.map((f) => row(f.key, to.includes(f.key), () => setTo((l) => flip(l, f.key)), `@${f.name}`, <Avatar user={f} size={28} />))}
          </ul>
        </fieldset>

        {error && <p className="form-error" role="alert">{t(error)}</p>}
        <div className={styles.actions}>
          <button type="button" className="btn" onClick={onClose}>{t("edit.cancel")}</button>
          <button type="submit" className="btn primary" disabled={busy || !chosen || !to.length}>{busy ? t("auth.wait") : t("share.send")}</button>
        </div>
      </form>
    </Modal>
  );
}

export default ShareModal;

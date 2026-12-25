import { useState } from "react";
import { useLang } from "../context/LangContext.jsx";
import { useRun } from "../context/RunContext.jsx";
import Modal from "./Modal.jsx";
import { toMin } from "../lib/time.js";
import styles from "./Modal.module.css";

// Choose which of today's events belong to the session (the ones not done yet are pre-selected)
function StartSessionModal({ events, onClose }) {
  const { t, n, dur } = useLang();
  const { begin } = useRun();
  const open = events.filter((e) => !e.done);
  const [picked, setPicked] = useState(() => new Set((open.length ? open : events).map((e) => e.id)));
  const [error, setError] = useState("");

  const toggle = (id) =>
    setPicked((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const submit = (e) => {
    e.preventDefault();
    const res = begin([...picked]);
    if (!res.ok) setError(res.error);
    else onClose();
  };

  return (
    <Modal title={t("run.pickTitle")} onClose={onClose} initialFocus="[data-first]">
      <form className={styles.form} onSubmit={submit}>
        <p className="muted">{t("run.pickHint")}</p>
        <ul className="pick-list">
          {events.map((e, i) => (
            <li key={e.id}>
              <label className="pick">
                <input type="checkbox" checked={picked.has(e.id)} onChange={() => toggle(e.id)} {...(i === 0 ? { "data-first": true } : {})} />
                <span className="pick-text" dir="auto">{e.title}</span>
                <span className="muted" dir="ltr">{n(e.start)} – {n(e.end)}</span>
                {e.done && <span className="chip-done">{t("run.status.done")}</span>}
                <span className="muted pick-dur">{dur(toMin(e.end) - toMin(e.start))}</span>
              </label>
            </li>
          ))}
        </ul>
        {error && <p className="form-error" role="alert">{t(error)}</p>}
        <div className={styles.actions}>
          <button type="button" className="btn" onClick={onClose}>{t("edit.cancel")}</button>
          <button type="submit" className="btn primary" disabled={picked.size === 0}>{t("run.begin")}</button>
        </div>
      </form>
    </Modal>
  );
}

export default StartSessionModal;

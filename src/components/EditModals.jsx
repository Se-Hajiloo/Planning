import { useState } from "react";
import { useData } from "../context/DataContext.jsx";
import { useLang } from "../context/LangContext.jsx";
import { todayStr } from "../lib/time.js";
import { StarIcon } from "./Icons.jsx";
import Modal from "./Modal.jsx";
import styles from "./Modal.module.css";

// Edit a task. If it is a task of today you can also give it a start and end time:
// saving then removes the task and adds an event instead.
export function TaskEditor({ task, focus, onClose, onSaved }) {
  const { t } = useLang();
  const { updateTask, convertTaskToEvent } = useData();
  const [text, setText] = useState(task.text);
  const [important, setImportant] = useState(!!task.important);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [error, setError] = useState("");

  const canTime = task.date === todayStr() && !task.done;
  const toEvent = canTime && !!(start || end);

  const submit = (e) => {
    e.preventDefault();
    const r = toEvent ? convertTaskToEvent(task.id, { title: text, start, end }) : updateTask(task.id, { text, important });
    if (!r.ok) {
      setError(r.error);
      return;
    }
    onSaved({ kind: toEvent ? "converted" : "saved", moved: r.moved });
    onClose();
  };

  return (
    <Modal title={t("edit.task")} onClose={onClose} initialFocus={focus === "time" && canTime ? "[data-time]" : "[data-title]"}>
      <form className={styles.form} onSubmit={submit}>
        <label className={styles.field}>
          <span>{t("edit.title")}</span>
          <input className="input" dir="auto" data-title value={text} onChange={(e) => setText(e.target.value)} />
        </label>

        <button type="button" className={styles.star} aria-pressed={important} onClick={() => setImportant((v) => !v)}>
          <StarIcon filled={important} size={18} /> {t("edit.important")}
        </button>

        <fieldset className={styles.time} disabled={!canTime}>
          <legend>{t("edit.makeEvent")}</legend>
          <p className="muted">{canTime ? t("edit.makeEventHint") : t(task.done ? "edit.doneNoTime" : "edit.onlyToday")}</p>
          <div className={styles.row}>
            <label className={styles.field}>
              <span>{t("edit.start")}</span>
              <input className="input" type="time" data-time value={start} onChange={(e) => setStart(e.target.value)} />
            </label>
            <label className={styles.field}>
              <span>{t("edit.end")}</span>
              <input className="input" type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
            </label>
          </div>
        </fieldset>

        {error && <p className="form-error" role="alert">{t(error)}</p>}
        <div className={styles.actions}>
          <button type="button" className="btn" onClick={onClose}>{t("edit.cancel")}</button>
          <button type="submit" className="btn primary">{t(toEvent ? "edit.saveAsEvent" : "edit.save")}</button>
        </div>
      </form>
    </Modal>
  );
}

// Edit an event: title, day and times (the break rule is applied again).
// "Turn into a task" removes the times.
export function EventEditor({ event, onClose, onSaved }) {
  const { t } = useLang();
  const { updateEvent, convertEventToTask } = useData();
  const [title, setTitle] = useState(event.title);
  const [date, setDate] = useState(event.date);
  const [start, setStart] = useState(event.start);
  const [end, setEnd] = useState(event.end);
  const [error, setError] = useState("");

  const finish = (r, kind) => {
    if (!r.ok) {
      setError(r.error);
      return;
    }
    onSaved({ kind, moved: r.moved });
    onClose();
  };

  const submit = (e) => {
    e.preventDefault();
    finish(updateEvent(event.id, { title, date, start, end }), "saved");
  };

  return (
    <Modal title={t("edit.event")} onClose={onClose} initialFocus="[data-title]">
      <form className={styles.form} onSubmit={submit}>
        <label className={styles.field}>
          <span>{t("edit.title")}</span>
          <input className="input" dir="auto" data-title value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className={styles.field}>
          <span>{t("edit.date")}</span>
          <input className="input" type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </label>
        <div className={styles.row}>
          <label className={styles.field}>
            <span>{t("edit.start")}</span>
            <input className="input" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label className={styles.field}>
            <span>{t("edit.end")}</span>
            <input className="input" type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
          </label>
        </div>

        {error && <p className="form-error" role="alert">{t(error)}</p>}
        <div className={styles.actions}>
          <button type="button" className={`btn ${styles.spread}`} onClick={() => finish(convertEventToTask(event.id), "toTask")}>
            {t("edit.toTask")}
          </button>
          <button type="button" className="btn" onClick={onClose}>{t("edit.cancel")}</button>
          <button type="submit" className="btn primary">{t("edit.save")}</button>
        </div>
      </form>
    </Modal>
  );
}

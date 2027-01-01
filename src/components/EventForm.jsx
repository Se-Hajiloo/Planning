import { useState } from "react";
import { useLang } from "../context/LangContext.jsx";
import styles from "./EventForm.module.css";
import SuggestionChips from "./SuggestionChips.jsx";

// onAdd({ title, start, end, suggestNext, suggestTime }) must return { ok, error? } (error = translation key)
function EventForm({ onAdd }) {
  const { t } = useLang();
  const [title, setTitle] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [error, setError] = useState("");
  const [suggestNext, setSuggestNext] = useState(false);
  const [suggestTime, setSuggestTime] = useState(false);

  const submit = (e) => {
    e.preventDefault();
    const result = onAdd({ title, start, end, suggestNext, suggestTime });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setTitle("");
    setStart("");
    setEnd("");
    setError("");
    setSuggestNext(false);
    setSuggestTime(false);
  };

  return (
    <section className="glass panel">
      <h2>{t("ev.addTitle")}</h2>
      <form className={styles.form} onSubmit={submit}>
        <label className={`${styles.field} ${styles.wide}`}>
          <span>{t("ev.title")}</span>
          <input className="input flat" type="text" dir="auto" placeholder={t("ev.placeholder")} value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <div className={styles.wide}>
          {/* a suggestion only fills the fields; everything can still be changed */}
          <SuggestionChips
            kind="event"
            query={title}
            onPick={(s) => {
              setTitle(s.title);
              if (!start && !end) {
                setStart(s.start || "");
                setEnd(s.end || "");
              }
            }}
          />
        </div>
        <label className={styles.field}>
          <span>{t("ev.start")}</span>
          <input className="input flat" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className={styles.field}>
          <span>{t("ev.end")}</span>
          <input className="input flat" type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
        </label>

        <label className={`${styles.save} ${styles.wide}`}>
          <input type="checkbox" role="switch" className="switch" checked={suggestNext} onChange={(e) => setSuggestNext(e.target.checked)} />
          <span>{t("ev.suggestNext")}</span>
        </label>
        {suggestNext && (
          <fieldset className={`${styles.modes} ${styles.wide}`}>
            <legend className="muted">{t("ev.suggestWhat")}</legend>
            {[[false, "ev.suggestTitleOnly"], [true, "ev.suggestWithTime"]].map(([value, key]) => (
              <label key={key} className="pick">
                <input type="radio" name="suggest-mode" checked={suggestTime === value} onChange={() => setSuggestTime(value)} />
                {t(key)}
              </label>
            ))}
          </fieldset>
        )}
        <button type="submit" className={`btn primary ${styles.wide}`}>{t("ev.add")}</button>
      </form>
      {error && <p className="form-error" role="alert">{t(error)}</p>}
    </section>
  );
}

export default EventForm;

import { useState } from "react";
import { useLang } from "../context/LangContext.jsx";
import SuggestionChips from "./SuggestionChips.jsx";
import styles from "./Form.module.css";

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
    setSuggestTime(true);
  };

  return (
    <section className={styles.addPlan}>
      <h2>{t("ev.addTitle")}</h2>
      <form className={styles.form} onSubmit={submit}>
        <label className={styles.field}>
          <span>{t("ev.title")}</span>
          <input
            type="text"
            dir="auto"
            placeholder={t("ev.placeholder")}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className={styles.field}>
          <span>{t("ev.start")}</span>
          <input
            type="time"
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>
        <label className={styles.field}>
          <span>{t("ev.end")}</span>
          <input
            type="time"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
          />
        </label>
        {/* <label className={styles.eventSuggestCheck}>
          <span>
            <input
              type="checkbox"
              className={styles.eventSuggestCheck}
              checked={suggestNext}
              onChange={(e) => setSuggestNext(e.target.checked)}
            />{" "}
            {t("ev.suggestNext")}
          </span>
        </label> */}

        <div className={styles.content}>
          {t("ev.suggestNext")}
          <label className={styles.checkBox}>
            <input
              id={styles.ch1}
              type="checkbox"
              checked={suggestNext}
              onChange={(e) => setSuggestNext(e.target.checked)}
            />
            <div className={styles.transition}></div>
          </label>
        </div>
        {suggestNext && (
          <div className={styles.field}>

            <div className={styles.content}>
              {t("ev.suggestTitleOnly")}
              <label className={styles.radioBtn}>
                <input
                  id={styles.ch1}
                  type="checkbox"
                  checked={!suggestTime}
                  onChange={() => setSuggestTime((suggestTime) => !suggestTime)}
                />
                <div className={styles.transition}></div>
              </label>
            </div>
            <div className={styles.content}>
              {t("ev.suggestWithTime")}
              <label className={styles.radioBtn}>
                <input
                  id={styles.ch1}
                  type="checkbox"
                  checked={suggestTime}
                  onChange={() => setSuggestTime((suggestTime) => !suggestTime)}
                />
                <div className={styles.transition}></div>
              </label>
            </div>
          </div>
        )}
        <button type="submit">{t("ev.add")}</button>
      </form>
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
      {error && (
        <p className={styles.error} role="alert">
          {t(error)}
        </p>
      )}
    </section>
  );
}

export default EventForm;

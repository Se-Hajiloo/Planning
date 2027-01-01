import { useState } from "react";
import { useLang } from "../context/LangContext.jsx";
import SuggestionChips from "./SuggestionChips.jsx";
import styles from "./Form.module.css";
import Radio from "./Ratio.jsx";

// onAdd({ title, start, end, suggestNext, suggestTime }) must return { ok, error? } (error = translation key)
function EventForm({ onAdd }) {
  const { t } = useLang();
  const [title, setTitle] = useState("");
  const [ratioTitle, setRatioTitle] = useState(useState(t("nav.optionNo")));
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
    setRatioTitle(t("nav.optionNo"))
  };

  return (
    <section className={styles.addPlan}>
      <h2>{t("ev.addTitle")}</h2>

      <form
        className={styles.form}
        id={!suggestNext && styles.smallerRow}
        onSubmit={submit}
      >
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
        <div className={styles.inputs}>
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
          <Radio
            setSuggestNext={setSuggestNext}
            SuggestNext={suggestNext}
            title={ratioTitle}
            setTitle={setRatioTitle}
          />
          {suggestNext && (
            <div className={styles.di_radio_wrap}>
              <input
                type="radio"
                name="di-radio"
                id={styles.r1}
                className={styles.di_radio_input}
                checked={!suggestTime}
              />
              <input
                type="radio"
                name="di-radio"
                id={styles.r2}
                className={styles.di_radio_input}
                checked={suggestTime}
              />
              <div className={styles.di_radio_island}>
                <label
                  onClick={(e) => setSuggestTime(false)}
                  htmlFor="r1"
                  className={styles.di_radio_btn}
                >
                  {t("ev.suggestTitleOnly")}
                </label>
                <label
                  htmlFor="r2"
                  onClick={(e) => setSuggestTime(true)}
                  className={styles.di_radio_btn}
                >
                  {t("ev.suggestWithTime")}
                </label>
                <div className={styles.di_radio_indicator}></div>
              </div>
            </div>
          )}
        </div>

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

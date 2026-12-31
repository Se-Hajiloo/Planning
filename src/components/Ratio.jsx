import styles from "./Ratio.module.css";
import { useLang } from "../context/LangContext";
import { useState } from "react";

const Radio = ({ setSuggestNext, SuggestNext }) => {
  const { t } = useLang();
  const [title, setTitle] = useState(t("nav.optionNo"));
  return (
    <div className={styles.select}>
      {t("ev.suggestNext")}
      <div
        className={styles.selected}
        data-one={t("nav.optionYes")}
        data-two={t("nav.optionNo")}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          height="1em"
          viewBox="0 0 512 512"
          className={styles.arrow}
        >
          <path d="M233.4 406.6c12.5 12.5 32.8 12.5 45.3 0l192-192c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L256 338.7 86.6 169.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l192 192z" />
        </svg>
        <p id={styles.title}>{title}</p>
      </div>
      <div className={styles.options}>
        <div title="yes">
          <input id="yes" name="option" type="radio" />
          <label
            className={styles.option}
            htmlFor="yes"
            data-txt={t("nav.optionYes")}
            onClick={() => {
              setSuggestNext(true);
              setTitle(() => t("nav.optionYes"));
            }}
          />
        </div>
        <div title="no">
          <input id="no" name="option" type="radio" />
          <label
            className={styles.option}
            htmlFor="no"
            data-txt={t("nav.optionNo")}
            onClick={() => {
              setSuggestNext(false);
              setTitle(() => t("nav.optionNo"));
            }}
          />
        </div>
      </div>
    </div>
  );
};

export default Radio;

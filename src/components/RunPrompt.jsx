import { useLocation } from "react-router-dom";
import { useLang } from "../context/LangContext.jsx";
import { useRun } from "../context/RunContext.jsx";
import { BellIcon } from "./Icons.jsx";
import styles from "./AlarmPopups.module.css";

// When a break is over the session waits for you. This card asks on every page
// (on the session page the same question is part of the page itself).
function RunPrompt() {
  const { run, act } = useRun();
  const { t } = useLang();
  const { pathname } = useLocation();
  if (!run || run.status !== "active" || run.phase.type !== "wait" || pathname === "/run") return null;

  const next = run.items[run.phase.index];
  const afterSkip = run.items[run.phase.index - 1]?.status === "skipped";

  return (
    <div className={styles.wrap} style={{ top: "auto", bottom: 96 }} role="alert" aria-live="assertive">
      <div className={styles.alarm}>
        <span className={styles.bell}><BellIcon size={24} /></span>
        <div className={styles.text}>
          <span className={styles.heading}>{t(afterSkip ? "run.phase.next" : "run.alarm.breakEnd")}</span>
          <strong dir="auto">{next?.title}</strong>
          <span className={styles.message}>{t("run.alarm.chooseNext")}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <button type="button" onClick={act.startNext}>{t("run.startNext", { title: next?.title })}</button>
          <button type="button" onClick={act.restMore}>{t("run.restMore")}</button>
        </div>
      </div>
    </div>
  );
}

export default RunPrompt;

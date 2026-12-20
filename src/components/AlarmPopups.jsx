import { useAlarms } from "../context/AlarmContext.jsx";
import { useLang } from "../context/LangContext.jsx";
import { BellIcon } from "./Icons.jsx";
import styles from "./AlarmPopups.module.css";

function AlarmPopups() {
  const { alarms, dismiss, dismissAll } = useAlarms();
  const { t } = useLang();
  if (alarms.length === 0) return null;

  return (
    <div className={styles.wrap} role="alert" aria-live="assertive">
      {alarms.map((a) => (
        <div key={a.key} className={styles.alarm}>
          <span className={styles.bell}><BellIcon size={24} /></span>
          <div className={styles.text}>
            <span className={styles.heading}>{a.heading}</span>
            <strong dir="auto">{a.title}</strong>
            <span className={styles.message}>{a.message}</span>
          </div>
          <button type="button" onClick={() => dismiss(a.key)}>{t("alarm.dismiss")}</button>
        </div>
      ))}
      {alarms.length > 1 && (
        <button type="button" className={styles.all} onClick={dismissAll}>{t("alarm.dismissAll")}</button>
      )}
    </div>
  );
}

export default AlarmPopups;

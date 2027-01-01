import { useLang } from "../context/LangContext.jsx";
import { burst } from "../lib/motion.js";
import { toMin } from "../lib/time.js";
import { PencilIcon, PlayIcon, ShareIcon } from "./Icons.jsx";
import styles from "./EventCard.module.css";

function EventCard({ event, isNow, overlaps, onToggle, onEdit, onShare, onStart, onDelete }) {
  const { t, n, dur } = useLang();
  const { title, start, end, done } = event;

  return (
    <div className={`${styles.card} ${done ? styles.done : ""} ${isNow ? styles.now : ""}`}>
      <p className={styles.time} dir="ltr">
        {n(start)} – {n(end)}
      </p>
      <div className={styles.body}>
        <h3 className={styles.title} dir="auto">{title}</h3>
        <p className={styles.meta}>
          <span className={styles.badge}>{dur(toMin(end) - toMin(start))}</span>
          {isNow && !done && <span className={`${styles.badge} ${styles.badgeNow}`}>{t("ev.now")}</span>}
          {overlaps && !done && <span className={`${styles.badge} ${styles.badgeWarn}`}>{t("ev.overlaps")}</span>}
        </p>
      </div>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.toggle}
          onClick={(e) => {
            if (!done) burst(e.currentTarget); // confetti when you finish it
            onToggle();
          }}
          aria-pressed={done}
        >
          {done ? t("ev.done") : t("ev.notDone")}
        </button>
        {onStart && (
          <button type="button" className={styles.start} onClick={onStart} aria-label={t("ev.startAria", { title })}>
            <PlayIcon size={14} /> {t("run.start")}
          </button>
        )}
        <button type="button" className={styles.edit} onClick={onEdit} aria-label={t("ev.edit", { title })}>
          <PencilIcon size={18} />
        </button>
        <button type="button" className={styles.edit} onClick={onShare} aria-label={t("share.aria", { title })} title={t("share.button")}>
          <ShareIcon size={18} />
        </button>
        <button type="button" className={styles.delete} onClick={onDelete} aria-label={t("ev.delete", { title })}>
          {t("ev.deleteBtn")}
        </button>
      </div>
    </div>
  );
}

export default EventCard;

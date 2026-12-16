import { durationLabel, toMin } from "../lib/time.js";
import styles from "./EventCard.module.css";

function EventCard({ event, isNow, overlaps, onToggle, onDelete }) {
  const { title, start, end, done } = event;

  return (
    <li className={`${styles.card} ${done ? styles.done : ""} ${isNow ? styles.now : ""}`}>
      <p className={styles.time} dir="ltr">
        {start} – {end}
      </p>
      <div className={styles.body}>
        <h3 className={styles.title} dir="auto">{title}</h3>
        <p className={styles.meta}>
          <span className={styles.badge}>{durationLabel(toMin(end) - toMin(start))}</span>
          {isNow && !done && <span className={`${styles.badge} ${styles.badgeNow}`}>Now</span>}
          {overlaps && !done && <span className={`${styles.badge} ${styles.badgeWarn}`}>Overlaps</span>}
        </p>
      </div>
      <div className={styles.actions}>
        <button type="button" className={styles.toggle} onClick={onToggle} aria-pressed={done}>
          {done ? "Done ✓" : "Not done"}
        </button>
        <button type="button" className={styles.delete} onClick={onDelete} aria-label={`Delete event: ${title}`}>
          Delete
        </button>
      </div>
    </li>
  );
}

export default EventCard;

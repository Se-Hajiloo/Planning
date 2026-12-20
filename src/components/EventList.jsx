import { Fragment } from "react";
import { useLang } from "../context/LangContext.jsx";
import { useNow } from "../hooks/useNow.js";
import { byStart } from "../lib/schedule.js";
import { nowMin, toMin, todayStr } from "../lib/time.js";
import EventCard from "./EventCard.jsx";
import styles from "./EventList.module.css";

// events: one day's events. breakLimit: gaps up to this length are "Break"
// (pass -1 when automatic breaks are off).
function EventList({ events, date, breakLimit = -1, onToggle, onDelete }) {
  const { t, dur } = useLang();
  const now = useNow();
  const isToday = date === todayStr(now);
  const nm = nowMin(now);

  if (events.length === 0) {
    return <p className={styles.empty}>{t("ev.none")}</p>;
  }

  const sorted = [...events].sort(byStart);

  // an event overlaps if it starts before an earlier event has ended
  const overlapping = new Set();
  let furthestEnd = -1;
  for (const ev of sorted) {
    if (toMin(ev.start) < furthestEnd) overlapping.add(ev.id);
    furthestEnd = Math.max(furthestEnd, toMin(ev.end));
  }

  return (
    <ul className={styles.list}>
      {sorted.map((ev, i) => {
        const s = toMin(ev.start);
        const e = toMin(ev.end);
        const prev = sorted[i - 1];
        const gap = prev ? s - toMin(prev.end) : 0;

        return (
          <Fragment key={ev.id}>
            {gap > 0 && (
              <li className={styles.gap}>
                {t(gap <= breakLimit ? "gap.break" : "gap.free", { dur: dur(gap) })}
              </li>
            )}
            <EventCard
              event={ev}
              isNow={isToday && s <= nm && nm < e}
              overlaps={overlapping.has(ev.id)}
              onToggle={() => onToggle(ev.id)}
              onDelete={() => onDelete(ev.id)}
            />
          </Fragment>
        );
      })}
    </ul>
  );
}

export default EventList;

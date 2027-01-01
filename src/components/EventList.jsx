import { Fragment, useRef, useState } from "react";
import { useLang } from "../context/LangContext.jsx";
import { useEditor } from "../context/EditorContext.jsx";
import { useRun } from "../context/RunContext.jsx";
import { useSocial } from "../context/SocialContext.jsx";
import { useFlip } from "../hooks/useFlip.js";
import { useNow } from "../hooks/useNow.js";
import { byStart } from "../lib/schedule.js";
import { nowMin, toMin, todayStr } from "../lib/time.js";
import EventCard from "./EventCard.jsx";
import Reveal from "./Reveal.jsx";
import styles from "./EventList.module.css";

// events: one day's events. breakLimit: gaps up to this length are "Break"
// (pass -1 when automatic breaks are off).
function EventList({ events, date, breakLimit = -1, onToggle, onDelete }) {
  const { t, dur } = useLang();
  const now = useNow();
  const isToday = date === todayStr(now);
  const nm = nowMin(now);
  const { openEvent } = useEditor();
  const { run, beginFrom } = useRun();
  const { openShare } = useSocial();
  const ref = useRef(null);
  const [leaving, setLeaving] = useState(() => new Set());
  const [firstIds] = useState(() => new Set(events.map((x) => x.id))); // only these get the staggered entrance
  useFlip(ref);

  const startLeave = (id) => setLeaving((s) => new Set(s).add(id));
  const gone = (id) => {
    setLeaving((s) => {
      const next = new Set(s);
      next.delete(id);
      return next;
    });
    onDelete(id);
  };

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
    <ul className={styles.list} ref={ref}>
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
            <Reveal data-flip={ev.id} index={firstIds.has(ev.id) ? i : 0} leaving={leaving.has(ev.id)} onGone={() => gone(ev.id)}>
              <EventCard
                event={ev}
                isNow={isToday && s <= nm && nm < e}
                onStart={!run && isToday && s <= nm && nm < e && !ev.done ? () => beginFrom(ev.id) : undefined}
                overlaps={overlapping.has(ev.id)}
                onToggle={() => onToggle(ev.id)}
                onEdit={() => openEvent(ev.id)}
                onShare={() => openShare({ date: ev.date, events: [ev.id] })}
                onDelete={() => startLeave(ev.id)}
              />
            </Reveal>
          </Fragment>
        );
      })}
    </ul>
  );
}

export default EventList;

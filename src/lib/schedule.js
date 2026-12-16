import { MAX_MIN, fromMin, toMin } from "./time.js";

export const byStart = (a, b) =>
  toMin(a.start) - toMin(b.start) || toMin(a.end) - toMin(b.end);

/**
 * Orders one day's events by start time and makes sure there are at least
 * `gap` minutes between neighbours. An event that starts too early is pushed
 * later (keeping its length) and everything after it moves if needed.
 * Events already marked as done never move.
 *
 * Returns { events, moved, overflow }:
 *  - moved:    [{ id, title, from, to }] for every event whose start changed
 *  - overflow: true when something would have to end after 23:59
 */
export function resolveDay(dayEvents, gap) {
  const sorted = [...dayEvents].sort(byStart);
  const moved = [];
  let prevEnd = null;
  let overflow = false;

  const events = sorted.map((ev) => {
    let s = toMin(ev.start);
    let e = toMin(ev.end);

    if (!ev.done && prevEnd !== null && s < prevEnd + gap) {
      const length = e - s;
      s = prevEnd + gap;
      e = s + length;
      if (e > MAX_MIN) overflow = true;
      moved.push({ id: ev.id, title: ev.title, from: ev.start, to: fromMin(Math.min(s, MAX_MIN)) });
    }

    prevEnd = prevEnd === null ? e : Math.max(prevEnd, e);
    return { ...ev, start: fromMin(Math.min(s, MAX_MIN)), end: fromMin(Math.min(e, MAX_MIN)) };
  });

  return { events, moved, overflow };
}

// Open tasks first, important ones before the rest
export const sortTasks = (list) =>
  [...list].sort(
    (a, b) => Number(a.done) - Number(b.done) || Number(!!b.important) - Number(!!a.important),
  );

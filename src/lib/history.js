import { byStart } from "./schedule.js";

// The history: sessions (finished, stopped, or paused right now) and everything that is done.
// Dates are the "YYYY-MM-DD" days the items belong to (local days, like everywhere in the app).
// options: { kind: "all" | "session" | "event" | "task", order: "new" | "old", from, to } ("" = open end)
export function historyRows({ runs, events, tasks }, { kind = "all", order = "new", from = "", to = "" } = {}) {
  const started = (r) => r.startedAt || r.createdAt || 0;
  const numbers = new Map(); // which session of its day each one is, whatever the filter shows
  const perDay = {};
  for (const r of [...runs].sort((a, b) => started(a) - started(b))) {
    perDay[r.date] = (perDay[r.date] || 0) + 1;
    numbers.set(r.id, perDay[r.date]);
  }

  const clock = (date, time) => new Date(`${date}T${time}:00`).getTime();
  const rows = [
    ...runs.filter((r) => r.status !== "active" || r.pausedAt).map((r) => ({ type: "session", date: r.date, at: started(r), no: numbers.get(r.id), item: r })),
    ...events.filter((e) => e.done).sort(byStart).map((e) => ({ type: "event", date: e.date, at: clock(e.date, e.start), item: e })),
    ...tasks.filter((x) => x.done).map((x) => ({ type: "task", date: x.date, at: x.updatedAt || 0, item: x })),
  ];
  const [first, last] = from && to && from > to ? [to, from] : [from, to];
  const old = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.at - b.at);
  return rows
    .filter((x) => (kind === "all" || x.type === kind) && (!first || x.date >= first) && (!last || x.date <= last))
    .sort((a, b) => (order === "old" ? old(a, b) : old(b, a)));
}

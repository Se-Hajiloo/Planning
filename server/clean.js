// Checks and trims what the app sends before it is stored. Unknown fields are dropped.
const MAX_ITEMS = 4000; // per list; keeps one user's data well under 1 MB
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;
const SETTING_TYPES = {
  autoBreaks: "boolean",
  breakMinutes: "number",
  alarmStart: "boolean",
  alarmEnd: "boolean",
  remindBefore: "number",
  sound: "boolean",
  notifications: "boolean",
};

const RUN_STATUS = new Set(["active", "review", "complete"]);
const ITEM_STATUS = new Set(["pending", "running", "done", "skipped"]);
const PHASE_TYPE = new Set(["ready", "event", "break", "wait", "done"]);
const nul = (v) => (Number.isFinite(v) ? v : null);


/* ---------- cleaning what the client sends ---------- */

const str = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v) => (Number.isFinite(v) ? v : 0);

function cleanItem(kind, it) {
  if (!it || typeof it.id !== "string" || it.id.length > 200) return null;
  const base = { id: it.id, updatedAt: num(it.updatedAt) };
  if (it.deleted === true) return { ...base, deleted: true };
  if (kind === "events") {
    if (!DATE_RE.test(it.date) || !TIME_RE.test(it.start) || !TIME_RE.test(it.end)) return null;
    return { ...base, title: str(it.title, 300), date: it.date, start: it.start, end: it.end, done: !!it.done };
  }
  if (kind === "tasks") {
    if (!DATE_RE.test(it.date)) return null;
    return { ...base, text: str(it.text, 300), date: it.date, done: !!it.done, important: !!it.important };
  }
  if (kind === "runs") return cleanRun(it, base);
  const out = { ...base, kind: it.kind === "task" ? "task" : "event", title: str(it.title, 300), uses: num(it.uses), lastUsed: num(it.lastUsed), suggestTime: it.suggestTime !== false };
  if (TIME_RE.test(it.start) && TIME_RE.test(it.end)) {
    out.start = it.start;
    out.end = it.end;
  }
  return out;
}

// a session ("run"): its events in order, what happened to each, and where it is now
function cleanRun(it, base) {
  if (!DATE_RE.test(it.date) || !RUN_STATUS.has(it.status) || !Array.isArray(it.items)) return null;
  const items = it.items.slice(0, 60).map((i) =>
    i && typeof i.eventId === "string" && TIME_RE.test(i.start) && TIME_RE.test(i.end) && ITEM_STATUS.has(i.status)
      ? { eventId: i.eventId.slice(0, 200), title: str(i.title, 300), start: i.start, end: i.end, durationSec: num(i.durationSec), status: i.status, startedAt: nul(i.startedAt), endedAt: nul(i.endedAt) }
      : null,
  );
  const ph = it.phase || {};
  if (items.some((x) => !x) || !PHASE_TYPE.has(ph.type)) return null;
  return {
    ...base,
    date: it.date,
    status: it.status,
    createdAt: num(it.createdAt),
    startedAt: nul(it.startedAt),
    endedAt: nul(it.endedAt),
    completedAt: nul(it.completedAt),
    items,
    phase: { type: ph.type, index: Math.max(0, Math.floor(num(ph.index))), startedAt: nul(ph.startedAt), endsAt: nul(ph.endsAt) },
    pausedAt: nul(it.pausedAt),
    pausedRemainingMs: nul(it.pausedRemainingMs),
    ...(Number.isFinite(it.stoppedAt) ? { stoppedAt: it.stoppedAt } : {}),
    ...(Array.isArray(it.pauses) ? { pauses: it.pauses.slice(0, 200).filter((p) => p && Number.isFinite(p.startedAt) && Number.isFinite(p.endedAt)).map((p) => ({ startedAt: p.startedAt, endedAt: p.endedAt })) } : {}),
    breaks: Array.isArray(it.breaks) ? it.breaks.slice(0, 100).filter((b) => b && Number.isFinite(b.startedAt)).map((b) => ({ startedAt: b.startedAt, plannedEndAt: nul(b.plannedEndAt), endedAt: nul(b.endedAt) })) : [],
  };
}

export function cleanData(d) {
  const list = (kind) =>
    (Array.isArray(d?.[kind]) ? d[kind] : [])
      .slice(0, kind === "runs" ? 500 : MAX_ITEMS)
      .map((it) => cleanItem(kind, it))
      .filter(Boolean);
  let settings = null;
  if (d?.settings && typeof d.settings === "object") {
    settings = {};
    for (const [k, type] of Object.entries(SETTING_TYPES)) {
      if (typeof d.settings[k] === type) settings[k] = d.settings[k];
    }
  }
  return { events: list("events"), tasks: list("tasks"), suggestions: list("suggestions"), runs: list("runs"), settings, settingsUpdatedAt: num(d?.settingsUpdatedAt) };
}

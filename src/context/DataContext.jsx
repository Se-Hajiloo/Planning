/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api, errorKey } from "../lib/api.js";
import { defaultSettings } from "../lib/defaults.js";
import { mergeData, stable } from "../lib/merge.js";
import { byStart, resolveDay } from "../lib/schedule.js";
import { dataKey, readJSON, uid, writeJSON } from "../lib/storage.js";
import { todayStr, toMin } from "../lib/time.js";

const DataCtx = createContext(null);
export const useData = () => useContext(DataCtx);

const LEGACY_KEY = "planning-data"; // the very first version kept a plain list of plans here
const live = (list) => list.filter((x) => !x.deleted);
const kill = (item, t) => ({ id: item.id, deleted: true, updatedAt: t });
const sameBody = (a, b) => {
  const { updatedAt: _a, ...x } = a; // eslint-disable-line no-unused-vars
  const { updatedAt: _b, ...y } = b; // eslint-disable-line no-unused-vars
  return stable(x) === stable(y);
};

function legacyData() {
  const old = readJSON(LEGACY_KEY, null);
  if (!Array.isArray(old) || old.length === 0) return null;
  const date = todayStr();
  const t = Date.now();
  const events = [];
  const tasks = [];
  for (const p of old) {
    if (!p?.title) continue;
    if (p.startTime && p.endTime) {
      events.push({ id: p.id || uid(), title: p.title, date, start: p.startTime, end: p.endTime, done: !!p.done, updatedAt: t });
    } else {
      tasks.push({ id: p.id || uid(), text: p.title, date, done: !!p.done, important: false, updatedAt: t });
    }
  }
  return { events, tasks };
}

// What is saved on this device for this user (it is also a copy of the server's data)
function load(username) {
  const d = readJSON(dataKey(username), null) || legacyData() || {};
  const arr = (v) => (Array.isArray(v) ? v : []);
  return {
    events: arr(d.events),
    tasks: arr(d.tasks),
    suggestions: arr(d.suggestions),
    runs: arr(d.runs),
    settings: d.settings || null,
    settingsUpdatedAt: d.settingsUpdatedAt || 0,
  };
}

// Remembers what you add, so it can be suggested the next time
function upsertSuggestion(list, { kind, title, start, end, suggestTime = true }, t) {
  const id = `${kind}:${title.trim().toLowerCase()}`.slice(0, 150);
  const cur = list.find((s) => s.id === id);
  const next = { id, kind, title, uses: (cur && !cur.deleted ? cur.uses : 0) + 1, lastUsed: t, updatedAt: t };
  if (kind === "event" && suggestTime) Object.assign(next, { start, end, suggestTime: true });
  else if (kind === "event") Object.assign(next, { suggestTime: false });
  return cur ? list.map((s) => (s.id === id ? next : s)) : [...list, next];
}

// Each logged-in user gets their own data (the provider is re-created per user).
// Everything is saved on this device first, then synced with the server, so the
// app keeps working offline and the same account shows the same data everywhere.
export function DataProvider({ username, token, onUnauthorized, children }) {
  const [data, setData] = useState(() => load(username));
  const [syncStatus, setSyncStatus] = useState("syncing");
  const undoRef = useRef(null); // { events, tasks } before the last change that can be undone
  const dataRef = useRef(data);
  const syncedRef = useRef(null); // what the server is known to have
  const busyRef = useRef(false);
  const againRef = useRef(false);
  const syncRef = useRef(() => {});
  const unauthRef = useRef(onUnauthorized);

  useEffect(() => {
    dataRef.current = data;
    unauthRef.current = onUnauthorized;
  });

  /* ---------- syncing ---------- */

  const sync = useCallback(async () => {
    if (!token) return;
    if (busyRef.current) {
      againRef.current = true;
      return;
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setSyncStatus("offline");
      return;
    }
    busyRef.current = true;
    setSyncStatus("syncing");
    try {
      const sent = dataRef.current;
      const res = await api("/api/sync", { method: "POST", token, body: { data: sent } });
      const server = res.data;
      const changedMeanwhile = stable(dataRef.current) !== stable(sent);
      syncedRef.current = changedMeanwhile ? stable(server) : stable(mergeData(dataRef.current, server));
      setData((cur) => {
        const merged = mergeData(cur, server);
        return stable(merged) === stable(cur) ? cur : merged;
      });
      setSyncStatus("synced");
    } catch (e) {
      if (e.status === 401) unauthRef.current?.();
      setSyncStatus("offline");
    } finally {
      busyRef.current = false;
      if (againRef.current) {
        againRef.current = false;
        setTimeout(() => syncRef.current(), 300);
      }
    }
  }, [token]);

  // sends what is on this device right now and waits for it (before sharing something)
  const pushNow = useCallback(async () => {
    try {
      await api("/api/sync", { method: "POST", token, body: { data: dataRef.current } });
      return { ok: true };
    } catch (e) {
      if (e.status === 401) unauthRef.current?.();
      return { ok: false, error: errorKey(e) };
    }
  }, [token]);

  useEffect(() => {
    syncRef.current = sync;
  }, [sync]);

  // save on this device, and send changes to the server a moment later
  useEffect(() => {
    writeJSON(dataKey(username), data);
    if (!token || stable(data) === syncedRef.current) return;
    const id = setTimeout(() => syncRef.current(), 800);
    return () => clearTimeout(id);
  }, [data, username, token]);

  // sync when the app opens, every minute, when you come back to the tab and when the network returns
  useEffect(() => {
    if (!token) return;
    const kick = () => {
      if (document.visibilityState !== "hidden") syncRef.current();
    };
    const first = setTimeout(kick, 0);
    const timer = setInterval(kick, 60000);
    window.addEventListener("online", kick);
    document.addEventListener("visibilitychange", kick);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener("online", kick);
      document.removeEventListener("visibilitychange", kick);
    };
  }, [token]);

  /* ---------- what the rest of the app sees ---------- */

  const events = useMemo(() => live(data.events), [data.events]);
  const tasks = useMemo(() => live(data.tasks), [data.tasks]);
  const suggestions = useMemo(() => live(data.suggestions), [data.suggestions]);
  const runs = useMemo(() => live(data.runs), [data.runs]);
  const settings = useMemo(() => ({ ...defaultSettings, ...(data.settings || {}) }), [data.settings]);
  const gap = settings.autoBreaks ? settings.breakMinutes : null;

  /* ---------- events ---------- */

  // Puts one day's events in order and makes the breaks (see resolveDay)
  const arrange = (day) => {
    if (gap === null) return { day: [...day].sort(byStart), moved: [] };
    const r = resolveDay(day, gap);
    return r.overflow ? { error: "err.noRoom" } : { day: r.events, moved: r.moved };
  };

  // remember how things were, so "Undo" can bring them back (events and tasks)
  const snapshot = () => {
    undoRef.current = { events: data.events, tasks: data.tasks };
  };

  const checkTimes = (title, start, end) => {
    const s = toMin(start);
    const e = toMin(end);
    if (!title.trim()) return "err.titleRequired";
    if (s === null || e === null) return "err.timesRequired";
    if (e <= s) return "err.endAfterStart";
    return null;
  };

  // the live events of `date` are replaced by `day`; `dropId` is removed from other days
  const withDay = (list, date, day, dropId) => [
    ...list.filter((x) => x.deleted || (x.date !== date && x.id !== dropId)),
    ...day,
  ];

  // stamps the events that really changed, so they win on the server too
  const stampTouched = (day, ids, t) => day.map((x) => (ids.has(x.id) ? { ...x, updatedAt: t } : x));

  const addEvent = ({ title, date, start, end, suggestNext = false, suggestTime = true }) => {
    const bad = checkTimes(title, start, end);
    if (bad) return { ok: false, error: bad };

    const t = Date.now();
    const ev = { id: uid(), title: title.trim(), date, start, end, done: false, updatedAt: t };
    const r = arrange([...events.filter((x) => x.date === date), ev]);
    if (r.error) return { ok: false, error: r.error };
    const day = stampTouched(r.day, new Set([ev.id, ...r.moved.map((m) => m.id)]), t);

    snapshot();
    setData((d) => ({
      ...d,
      events: withDay(d.events, date, day),
      suggestions: suggestNext ? upsertSuggestion(d.suggestions, { kind: "event", title: ev.title, start, end, suggestTime }, t) : d.suggestions,
    }));
    return { ok: true, moved: r.moved };
  };

  // Edit an event (title, day, times). The break rule is applied again.
  const updateEvent = (id, { title, date, start, end }) => {
    const cur = events.find((x) => x.id === id);
    if (!cur) return { ok: false, error: "err.notFound" };
    const bad = checkTimes(title, start, end);
    if (bad) return { ok: false, error: bad };

    const t = Date.now();
    const edited = { ...cur, title: title.trim(), date, start, end, updatedAt: t };
    const r = arrange([...events.filter((x) => x.date === date && x.id !== id), edited]);
    if (r.error) return { ok: false, error: r.error };
    const day = stampTouched(r.day, new Set([id, ...r.moved.map((m) => m.id)]), t);

    snapshot();
    setData((d) => ({ ...d, events: withDay(d.events, date, day, id) }));
    return { ok: true, moved: r.moved };
  };

  const toggleEvent = (id) => {
    const t = Date.now();
    setData((d) => ({ ...d, events: d.events.map((x) => (x.id === id ? { ...x, done: !x.done, updatedAt: t } : x)) }));
  };

  const deleteEvent = (id) => {
    const t = Date.now();
    setData((d) => ({ ...d, events: d.events.map((x) => (x.id === id ? kill(x, t) : x)) }));
  };

  // Re-applies the break rule to a whole day
  const rearrangeDay = (date) => {
    if (gap === null) return { ok: false, error: "err.enableBreaks" };
    const r = resolveDay(events.filter((x) => x.date === date), gap);
    if (r.overflow) return { ok: false, error: "err.noRoomRearrange" };
    if (r.moved.length === 0) return { ok: true, moved: [] };
    const day = stampTouched(r.events, new Set(r.moved.map((m) => m.id)), Date.now());
    snapshot();
    setData((d) => ({ ...d, events: withDay(d.events, date, day) }));
    return { ok: true, moved: r.moved };
  };

  // Puts a list back as it was. Changed items get a new timestamp, so the undo
  // also wins on the server and on your other devices.
  const restore = (cur, prev, t) => {
    const before = new Map(prev.map((x) => [x.id, x]));
    const seen = new Set();
    const next = cur.map((x) => {
      seen.add(x.id);
      const p = before.get(x.id);
      if (!p) return x.deleted ? x : kill(x, t);
      return sameBody(x, p) ? x : { ...p, updatedAt: t };
    });
    for (const p of prev) if (!seen.has(p.id)) next.push({ ...p, updatedAt: t });
    return next;
  };

  const undo = () => {
    const prev = undoRef.current;
    if (!prev) return;
    undoRef.current = null;
    const t = Date.now();
    setData((d) => ({ ...d, events: restore(d.events, prev.events, t), tasks: restore(d.tasks, prev.tasks, t) }));
  };

  /* ---------- tasks (no time, just a day) ---------- */

  const addTask = ({ text, date, important }) => {
    if (!text.trim()) return { ok: false, error: "err.taskRequired" };
    const t = Date.now();
    const clean = text.trim();
    setData((d) => ({
      ...d,
      tasks: [...d.tasks, { id: uid(), text: clean, date, done: false, important: !!important, updatedAt: t }],
      suggestions: upsertSuggestion(d.suggestions, { kind: "task", title: clean }, t),
    }));
    return { ok: true };
  };

  const patchTask = (id, change) => {
    const t = Date.now();
    setData((d) => ({ ...d, tasks: d.tasks.map((x) => (x.id === id ? { ...x, ...change(x), updatedAt: t } : x)) }));
  };
  const toggleTask = (id) => patchTask(id, (x) => ({ done: !x.done }));
  const toggleImportant = (id) => patchTask(id, (x) => ({ important: !x.important }));
  const deleteTask = (id) => {
    const t = Date.now();
    setData((d) => ({ ...d, tasks: d.tasks.map((x) => (x.id === id ? kill(x, t) : x)) }));
  };

  // Moves unfinished tasks of earlier days to `today`
  const carryOver = (today) => {
    const count = tasks.filter((x) => !x.done && x.date < today).length;
    if (count > 0) {
      const t = Date.now();
      setData((d) => ({
        ...d,
        tasks: d.tasks.map((x) => (!x.deleted && !x.done && x.date < today ? { ...x, date: today, updatedAt: t } : x)),
      }));
    }
    return count;
  };

  // Edit a task (title, importance)
  const updateTask = (id, { text, important }) => {
    if (!text.trim()) return { ok: false, error: "err.taskRequired" };
    if (!tasks.some((x) => x.id === id)) return { ok: false, error: "err.notFound" };
    const t = Date.now();
    snapshot();
    setData((d) => ({
      ...d,
      tasks: d.tasks.map((x) => (x.id === id ? { ...x, text: text.trim(), important: !!important, updatedAt: t } : x)),
    }));
    return { ok: true, moved: [] };
  };

  // A task gets a time: the task is removed and an event takes its place.
  // Only a task of TODAY (and not yet done) can be turned into an event.
  const convertTaskToEvent = (id, { title, start, end }) => {
    const task = tasks.find((x) => x.id === id);
    if (!task) return { ok: false, error: "err.notFound" };
    if (task.date !== todayStr() || task.done) return { ok: false, error: "err.onlyToday" };
    if ((start && !end) || (!start && end)) return { ok: false, error: "err.bothTimes" };
    const bad = checkTimes(title, start, end);
    if (bad) return { ok: false, error: bad };

    const t = Date.now();
    const date = task.date;
    const ev = { id: uid(), title: title.trim(), date, start, end, done: false, updatedAt: t };
    const r = arrange([...events.filter((x) => x.date === date), ev]);
    if (r.error) return { ok: false, error: r.error };
    const day = stampTouched(r.day, new Set([ev.id, ...r.moved.map((m) => m.id)]), t);

    snapshot();
    setData((d) => ({
      ...d,
      events: withDay(d.events, date, day),
      tasks: d.tasks.map((x) => (x.id === id ? kill(x, t) : x)),
    }));
    return { ok: true, moved: r.moved };
  };

  // and back: an event loses its time and becomes a task of the same day
  const convertEventToTask = (id) => {
    const ev = events.find((x) => x.id === id);
    if (!ev) return { ok: false, error: "err.notFound" };
    const t = Date.now();
    snapshot();
    setData((d) => ({
      ...d,
      events: d.events.map((x) => (x.id === id ? kill(x, t) : x)),
      tasks: [...d.tasks, { id: uid(), text: ev.title, date: ev.date, done: ev.done, important: false, updatedAt: t }],
    }));
    return { ok: true, moved: [] };
  };

  /* ---------- sessions (see lib/run.js) ---------- */

  // only one session can be going on (or waiting for its review) at a time
  const createRun = (run) => {
    if (runs.some((r) => r.status === "active" || r.status === "review")) return { ok: false, error: "err.runActive" };
    if (run.items.length === 0) return { ok: false, error: "err.runEmpty" };
    setData((d) => ({ ...d, runs: [...d.runs, run] }));
    return { ok: true };
  };

  // stores a changed session; events that were finished in it are ticked off in the plan
  const saveRun = (run, { doneEventIds = [] } = {}) => {
    const t = Date.now();
    setData((d) => ({
      ...d,
      runs: d.runs.some((x) => x.id === run.id) ? d.runs.map((x) => (x.id === run.id ? run : x)) : [...d.runs, run],
      events: doneEventIds.length
        ? d.events.map((x) => (doneEventIds.includes(x.id) && !x.deleted && !x.done ? { ...x, done: true, updatedAt: t } : x))
        : d.events,
    }));
  };

  const deleteRun = (id) => {
    const t = Date.now();
    setData((d) => ({ ...d, runs: d.runs.map((x) => (x.id === id ? kill(x, t) : x)) }));
  };

  /* ---------- suggestions, settings, reset ---------- */

  const deleteSuggestion = (id) => {
    const t = Date.now();
    setData((d) => ({ ...d, suggestions: d.suggestions.map((x) => (x.id === id ? kill(x, t) : x)) }));
  };

  const updateSettings = (patch) => {
    const t = Date.now();
    setData((d) => ({ ...d, settings: { ...defaultSettings, ...(d.settings || {}), ...patch }, settingsUpdatedAt: t }));
  };

  const clearAll = () => {
    const t = Date.now();
    setData((d) => ({
      ...d,
      events: d.events.map((x) => (x.deleted ? x : kill(x, t))),
      tasks: d.tasks.map((x) => (x.deleted ? x : kill(x, t))),
    }));
  };

  const value = {
    events,
    tasks,
    suggestions,
    runs,
    createRun,
    saveRun,
    deleteRun,
    settings,
    syncStatus,
    syncNow: () => syncRef.current(),
    pushNow,
    addEvent,
    updateEvent,
    toggleEvent,
    deleteEvent,
    rearrangeDay,
    undo,
    addTask,
    updateTask,
    convertTaskToEvent,
    convertEventToTask,
    toggleTask,
    toggleImportant,
    deleteTask,
    carryOver,
    deleteSuggestion,
    updateSettings,
    clearAll,
  };

  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}

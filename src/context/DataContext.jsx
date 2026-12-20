/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../lib/api.js";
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
    settings: d.settings || null,
    settingsUpdatedAt: d.settingsUpdatedAt || 0,
  };
}

// Remembers what you add, so it can be suggested the next time
function upsertSuggestion(list, { kind, title, start, end }, t) {
  const id = `${kind}:${title.trim().toLowerCase()}`.slice(0, 150);
  const cur = list.find((s) => s.id === id);
  const next = { id, kind, title, uses: (cur && !cur.deleted ? cur.uses : 0) + 1, lastUsed: t, updatedAt: t };
  if (kind === "event") Object.assign(next, { start, end });
  return cur ? list.map((s) => (s.id === id ? next : s)) : [...list, next];
}

// Each logged-in user gets their own data (the provider is re-created per user).
// Everything is saved on this device first, then synced with the server, so the
// app keeps working offline and the same account shows the same data everywhere.
export function DataProvider({ username, token, onUnauthorized, children }) {
  const [data, setData] = useState(() => load(username));
  const [syncStatus, setSyncStatus] = useState("syncing");
  const undoRef = useRef(null); // events before the last automatic change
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
  const settings = useMemo(() => ({ ...defaultSettings, ...(data.settings || {}) }), [data.settings]);
  const gap = settings.autoBreaks ? settings.breakMinutes : null;

  /* ---------- events ---------- */

  const addEvent = ({ title, date, start, end }) => {
    const s = toMin(start);
    const e = toMin(end);
    if (!title.trim()) return { ok: false, error: "err.titleRequired" };
    if (s === null || e === null) return { ok: false, error: "err.timesRequired" };
    if (e <= s) return { ok: false, error: "err.endAfterStart" };

    const t = Date.now();
    const ev = { id: uid(), title: title.trim(), date, start, end, done: false, updatedAt: t };
    let day = [...events.filter((x) => x.date === date), ev];
    let moved = [];

    if (gap !== null) {
      const r = resolveDay(day, gap);
      if (r.overflow) return { ok: false, error: "err.noRoom" };
      day = r.events;
      moved = r.moved;
    } else {
      day.sort(byStart);
    }

    const touched = new Set([ev.id, ...moved.map((m) => m.id)]);
    day = day.map((x) => (touched.has(x.id) ? { ...x, updatedAt: t } : x));

    undoRef.current = data.events;
    setData((d) => ({
      ...d,
      events: [...d.events.filter((x) => x.deleted || x.date !== date), ...day],
      suggestions: upsertSuggestion(d.suggestions, { kind: "event", title: ev.title, start, end }, t),
    }));
    return { ok: true, moved };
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
    const t = Date.now();
    const touched = new Set(r.moved.map((m) => m.id));
    const day = r.events.map((x) => (touched.has(x.id) ? { ...x, updatedAt: t } : x));
    undoRef.current = data.events;
    setData((d) => ({ ...d, events: [...d.events.filter((x) => x.deleted || x.date !== date), ...day] }));
    return { ok: true, moved: r.moved };
  };

  // Puts the events back as they were. Changed items get a new timestamp, so the
  // undo also wins on the server and on your other devices.
  const undo = () => {
    const prev = undoRef.current;
    if (!prev) return;
    undoRef.current = null;
    const t = Date.now();
    const before = new Map(prev.map((x) => [x.id, x]));
    setData((d) => {
      const seen = new Set();
      const next = d.events.map((x) => {
        seen.add(x.id);
        const p = before.get(x.id);
        if (!p) return x.deleted ? x : kill(x, t);
        return sameBody(x, p) ? x : { ...p, updatedAt: t };
      });
      for (const p of prev) if (!seen.has(p.id)) next.push({ ...p, updatedAt: t });
      return { ...d, events: next };
    });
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
    settings,
    syncStatus,
    syncNow: () => syncRef.current(),
    addEvent,
    toggleEvent,
    deleteEvent,
    rearrangeDay,
    undo,
    addTask,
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

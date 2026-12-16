/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { dataKey } from "../lib/auth.js";
import { defaultSettings } from "../lib/defaults.js";
import { byStart, resolveDay } from "../lib/schedule.js";
import { readJSON, uid, writeJSON } from "../lib/storage.js";
import { toMin } from "../lib/time.js";

const DataCtx = createContext(null);
export const useData = () => useContext(DataCtx);

function load(username) {
  const d = readJSON(dataKey(username), {});
  return {
    events: Array.isArray(d.events) ? d.events : [],
    tasks: Array.isArray(d.tasks) ? d.tasks : [],
    settings: { ...defaultSettings, ...(d.settings || {}) },
  };
}

// Each logged-in user gets their own data (the provider is re-created per user)
export function DataProvider({ username, children }) {
  const [data, setData] = useState(() => load(username));
  const undoRef = useRef(null); // events before the last automatic change

  useEffect(() => {
    writeJSON(dataKey(username), data);
  }, [username, data]);

  const { settings } = data;
  const setEvents = (events) => setData((d) => ({ ...d, events }));
  const gapFor = () => (settings.autoBreaks ? settings.breakMinutes : null);

  /* ---------- events ---------- */

  const addEvent = ({ title, date, start, end }) => {
    const s = toMin(start);
    const e = toMin(end);
    if (!title.trim()) return { ok: false, error: "Write a title for the event." };
    if (s === null || e === null) return { ok: false, error: "Choose a starting and an ending time." };
    if (e <= s) return { ok: false, error: "The ending time must be after the starting time." };

    const ev = { id: uid(), title: title.trim(), date, start, end, done: false };
    let day = [...data.events.filter((x) => x.date === date), ev];
    let moved = [];

    if (gapFor() !== null) {
      const r = resolveDay(day, gapFor());
      if (r.overflow) {
        return { ok: false, error: "There is not enough room left on this day for this event and its breaks." };
      }
      day = r.events;
      moved = r.moved;
    } else {
      day.sort(byStart);
    }

    undoRef.current = data.events;
    setEvents([...data.events.filter((x) => x.date !== date), ...day]);
    return { ok: true, moved };
  };

  const toggleEvent = (id) =>
    setEvents(data.events.map((x) => (x.id === id ? { ...x, done: !x.done } : x)));

  const deleteEvent = (id) => setEvents(data.events.filter((x) => x.id !== id));

  // Re-applies the break rule to a whole day
  const rearrangeDay = (date) => {
    if (gapFor() === null) return { ok: false, error: "Turn on automatic breaks in Settings first." };
    const r = resolveDay(data.events.filter((x) => x.date === date), gapFor());
    if (r.overflow) return { ok: false, error: "Not enough room left in this day to fit all the breaks." };
    if (r.moved.length === 0) return { ok: true, moved: [] };
    undoRef.current = data.events;
    setEvents([...data.events.filter((x) => x.date !== date), ...r.events]);
    return { ok: true, moved: r.moved };
  };

  const undo = () => {
    if (!undoRef.current) return;
    setEvents(undoRef.current);
    undoRef.current = null;
  };

  /* ---------- tasks (no time, just a day) ---------- */

  const addTask = ({ text, date, important }) => {
    if (!text.trim()) return { ok: false, error: "Write the task first." };
    setData((d) => ({
      ...d,
      tasks: [...d.tasks, { id: uid(), text: text.trim(), date, done: false, important: !!important }],
    }));
    return { ok: true };
  };

  const patchTask = (id, patch) =>
    setData((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));

  const toggleTask = (id) => patchTask(id, { done: !data.tasks.find((t) => t.id === id)?.done });
  const toggleImportant = (id) =>
    patchTask(id, { important: !data.tasks.find((t) => t.id === id)?.important });
  const deleteTask = (id) => setData((d) => ({ ...d, tasks: d.tasks.filter((t) => t.id !== id) }));

  // Moves unfinished tasks of earlier days to `today`
  const carryOver = (today) => {
    const count = data.tasks.filter((t) => !t.done && t.date < today).length;
    if (count > 0) {
      setData((d) => ({
        ...d,
        tasks: d.tasks.map((t) => (!t.done && t.date < today ? { ...t, date: today } : t)),
      }));
    }
    return count;
  };

  /* ---------- settings ---------- */

  const updateSettings = (patch) =>
    setData((d) => ({ ...d, settings: { ...d.settings, ...patch } }));

  const clearAll = () => setData((d) => ({ ...d, events: [], tasks: [] }));

  const value = {
    events: data.events,
    tasks: data.tasks,
    settings,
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
    updateSettings,
    clearAll,
  };

  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}

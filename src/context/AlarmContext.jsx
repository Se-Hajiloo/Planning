/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { readJSON, writeJSON } from "../lib/storage.js";
import { startAlarmSound, stopAlarmSound } from "../lib/sound.js";
import { todayStr, toMin } from "../lib/time.js";
import { useAuth } from "./AuthContext.jsx";
import { useData } from "./DataContext.jsx";

const AlarmCtx = createContext(null);
export const useAlarms = () => useContext(AlarmCtx);

// Timers in background tabs can be late, so an alarm still rings if the
// page wakes up to 2 minutes after the exact time.
const GRACE_SECONDS = 120;

function notify(a) {
  try {
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification(`${a.heading}: ${a.title}`, {
        body: a.message,
        icon: `${import.meta.env.BASE_URL}favicon.svg`,
        tag: a.key,
      });
    }
  } catch {
    /* some mobile browsers only allow notifications from a service worker */
  }
}

export function AlarmProvider({ children }) {
  const { events, settings } = useData();
  const { user } = useAuth();
  const [alarms, setAlarms] = useState([]);
  const settingsRef = useRef(settings);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const raise = useCallback((a) => {
    setAlarms((list) => (list.some((x) => x.key === a.key) ? list : [...list, a]));
    if (settingsRef.current.sound) startAlarmSound();
    if (settingsRef.current.notifications) notify(a);
  }, []);

  const dismiss = useCallback((key) => setAlarms((list) => list.filter((a) => a.key !== key)), []);
  const dismissAll = useCallback(() => setAlarms([]), []);

  useEffect(() => {
    if (alarms.length === 0) stopAlarmSound();
  }, [alarms]);

  const test = () =>
    raise({
      key: `test-${Date.now()}`,
      heading: "Test alarm",
      title: "This is how your alarms look",
      message: "If you can hear a beep, sound is working.",
    });

  useEffect(() => {
    const firedKey = `planning-fired:${user.key}`;

    const tick = () => {
      const now = new Date();
      const today = todayStr(now);
      const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
      // read every time so two open tabs don't ring twice
      const fired = new Set(readJSON(firedKey, []));
      const fresh = [];

      const check = (ev, type, heading, targetSec, message) => {
        const key = `${ev.date}|${ev.id}|${type}`;
        const late = nowSec - targetSec;
        if (fired.has(key) || late < 0 || late > GRACE_SECONDS) return;
        fired.add(key);
        fresh.push({ key, heading, title: ev.title, message });
      };

      for (const ev of events) {
        if (ev.date !== today || ev.done) continue;
        const s = toMin(ev.start) * 60;
        const e = toMin(ev.end) * 60;

        if (settings.alarmStart && settings.remindBefore > 0) {
          const left = Math.max(1, Math.round((s - nowSec) / 60));
          check(ev, "before", "Starting soon", s - settings.remindBefore * 60, `Starts in ${left} min (${ev.start})`);
        }
        if (settings.alarmStart) check(ev, "start", "Time to start", s, `It's ${ev.start}. Time to begin.`);
        if (settings.alarmEnd) {
          const msg =
            settings.autoBreaks && settings.breakMinutes > 0
              ? `Finished. Take a ${settings.breakMinutes}-minute break.`
              : `Scheduled to end at ${ev.end}.`;
          check(ev, "end", "Time is up", e, msg);
        }
      }

      if (fresh.length > 0) {
        writeJSON(firedKey, [...fired].slice(-300));
        fresh.forEach(raise);
      }
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [events, settings, user.key, raise]);

  return (
    <AlarmCtx.Provider value={{ alarms, dismiss, dismissAll, test }}>{children}</AlarmCtx.Provider>
  );
}

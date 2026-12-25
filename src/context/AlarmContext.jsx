/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { showLocalNotification } from "../lib/notify.js";
import { readJSON, writeJSON } from "../lib/storage.js";
import { startAlarmSound, stopAlarmSound } from "../lib/sound.js";
import { todayStr, toMin } from "../lib/time.js";
import { useAuth } from "./AuthContext.jsx";
import { useData } from "./DataContext.jsx";
import { useLang } from "./LangContext.jsx";

const AlarmCtx = createContext(null);
export const useAlarms = () => useContext(AlarmCtx);

// Timers in background tabs can be late, so an alarm still rings if the
// page wakes up to 2 minutes after the exact time.
const GRACE_SECONDS = 120;

function notify(a) {
  showLocalNotification({ title: `${a.heading}: ${a.title}`, body: a.message, tag: a.key, url: a.url });
}

export function AlarmProvider({ children }) {
  const { events, settings, runs } = useData();
  const { user } = useAuth();
  const { t, n } = useLang();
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
      heading: t("alarm.test"),
      title: t("alarm.testTitle"),
      message: t("alarm.testMsg"),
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

      // events inside a running session are handled by the session, not by the clock
      const inRun = new Set(runs.filter((r) => r.status === "active").flatMap((r) => r.items.map((i) => i.eventId)));
      for (const ev of events) {
        if (ev.date !== today || ev.done || inRun.has(ev.id)) continue;
        const s = toMin(ev.start) * 60;
        const e = toMin(ev.end) * 60;

        if (settings.alarmStart && settings.remindBefore > 0) {
          const left = Math.max(1, Math.round((s - nowSec) / 60));
          check(ev, "before", t("alarm.soon"), s - settings.remindBefore * 60, t("alarm.soonMsg", { min: left, time: n(ev.start) }));
        }
        if (settings.alarmStart) check(ev, "start", t("alarm.start"), s, t("alarm.startMsg", { time: n(ev.start) }));
        if (settings.alarmEnd) {
          const msg =
            settings.autoBreaks && settings.breakMinutes > 0
              ? t("alarm.endBreak", { min: settings.breakMinutes })
              : t("alarm.endPlain", { time: n(ev.end) });
          check(ev, "end", t("alarm.end"), e, msg);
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
  }, [events, runs, settings, user.key, raise, t, n]);

  return (
    <AlarmCtx.Provider value={{ alarms, dismiss, dismissAll, test, raise }}>{children}</AlarmCtx.Provider>
  );
}

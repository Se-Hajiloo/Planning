/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { useNavigate } from "react-router-dom";
import { nowMs } from "../lib/clock.js";
import { celebrate } from "../lib/motion.js";
import {
  completeRun,
  endSession,
  pauseRun,
  planRun,
  restMore,
  resumeRun,
  runSummary,
  skipBreak,
  skipEvent,
  startNext,
  startRun,
  tick,
} from "../lib/run.js";
import { stopAlarmSound } from "../lib/sound.js";
import { toMin, todayStr } from "../lib/time.js";
import { useAlarms } from "./AlarmContext.jsx";
import { useData } from "./DataContext.jsx";
import { useLang } from "./LangContext.jsx";

const RunCtx = createContext(null);
export const useRun = () => useContext(RunCtx);

// The session that is going on (or waits for its review), the buttons that move it
// forward, and the driver that watches the clock: when an event or a break ends it
// moves on, rings the alarm, ticks the event off and, at the very end, celebrates.
export function RunProvider({ children }) {
  const { runs, events, settings, createRun, saveRun } = useData();
  const { raise, dismissAll } = useAlarms();
  const { t, dur } = useLang();
  const navigate = useNavigate();

  const run = useMemo(
    () =>
      runs.find((r) => r.status === "active" || r.status === "review") || null,
    [runs],
  );
  const breakSec = settings.autoBreaks ? settings.breakMinutes * 60 : 0;

  const live = useRef({});
  useEffect(() => {
    live.current = { run, breakSec, settings, saveRun, raise, t, dur };
  });

  useEffect(() => {
    const step = () => {
      const {
        run: current,
        breakSec: rest,
        settings: cfg,
        saveRun: save,
        raise: ring,
        t: tr,
        dur: duration,
      } = live.current;
      if (!current || current.status !== "active" || current.pausedAt) return;
      const now = nowMs();
      const res = tick(current, now, rest);
      if (res.run === current) return;
      save(res.run, { doneEventIds: res.doneEventIds });
      live.current.run = res.run; // do not handle the same moment twice before the next render

      for (const o of res.occurrences) {
        if (now - o.at > 120000) continue; // old news (the app was closed): no alarm
        if (o.type === "eventEnd") {
          ring({
            key: `run|${current.id}|${o.index}|event|${o.at}`,
            heading: tr("run.alarm.eventEnd"),
            title: o.item.title,
            message: !o.hasNext
              ? tr("run.alarm.last")
              : rest > 0
                ? tr("run.alarm.takeBreak", { min: cfg.breakMinutes })
                : tr("run.alarm.chooseNext"),
            url: "/#/run",
          });
        } else if (o.type === "breakEnd") {
          ring({
            key: `run|${current.id}|${o.index}|break|${o.at}`,
            heading: tr("run.alarm.breakEnd"),
            title: o.item.title,
            message: tr("run.alarm.chooseNext"),
            url: "/#/run",
          });
        } else if (o.type === "finished") {
          celebrate({
            title: tr("run.finished"),
            sub: tr("run.totalTime", {
              time: duration(Math.round(runSummary(res.run).totalSec / 60)),
            }),
          });
        }
      }
    };
    step();
    const id = setInterval(step, 1000);
    return () => clearInterval(id);
  }, []);

  // one move of the session (start, skip, +5 min ...)
  const apply = useCallback(
    (move, ...args) => {
      const { run: current, saveRun: save } = live.current;
      if (!current) return;
      const next = move(current, nowMs(), ...args);
      if (next !== current) save(next);
      stopAlarmSound();
      dismissAll();
    },
    [dismissAll],
  );

  const act = useMemo(
    () => ({
      start: () => apply(startRun),
      pause: () => apply(pauseRun),
      resume: () => apply(resumeRun),
      startNext: () => apply(startNext),
      skipBreak: () => apply(skipBreak),
      restMore: () => apply(restMore),
      skipEvent: () => apply(skipEvent),
      end: () => apply(endSession),
      complete: () => {
        apply(completeRun);
        navigate("/history");
      },
    }),
    [apply, navigate],
  );

  // a new session with the chosen events; it starts right away
  const begin = (eventIds) => {
    const chosen = events.filter((e) => eventIds.includes(e.id));
    const started = startRun(
      planRun(chosen, chosen[0]?.date || todayStr(), nowMs()),
      nowMs(),
    );
    const res = createRun(started);
    if (res.ok) {
      stopAlarmSound();
      navigate("/run");
    }
    return res;
  };

  // "Start" on an event: it and the events after it (today, not done yet) form the session
  const beginFrom = (eventId) => {
    const ev = events.find((e) => e.id === eventId);
    if (!ev) return { ok: false, error: "err.notFound" };
    const ids = events
      .filter(
        (e) =>
          e.date === ev.date && !e.done && toMin(e.start) >= toMin(ev.start),
      )
      .map((e) => e.id);
    return begin(ids.includes(ev.id) ? ids : [ev.id, ...ids]);
  };

  return (
    <RunCtx.Provider value={{ run, act, begin, beginFrom }}>
      {children}
    </RunCtx.Provider>
  );
}

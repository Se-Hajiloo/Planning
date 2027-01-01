// A session ("run") is your day's events played one after another, like a workout:
//   ready -> event -> break -> (alarm) wait -> event -> ... -> review -> complete
// All of it is plain data with timestamps, so it survives a reload, syncs between
// devices, and can be advanced by the clock: tick() catches up on whatever time passed.
//
//   run.phase = { type, index, startedAt, endsAt }
//     ready : waiting for "Start"                index = the first item
//     event : an item is running                 index = that item
//     break : resting before the next item       index = the NEXT item
//     wait  : the break is over, you decide      index = the NEXT item
//     done  : everything is over (review)
import { byStart } from "./schedule.js";
import { uid } from "./storage.js";
import { toMin } from "./time.js";

export const EXTRA_REST_SEC = 300;

// how much of the time from a to b (ms) the session was paused
export function pausedMs(run, a, b) {
  const list = [...(run.pauses || []), ...(run.pausedAt ? [{ startedAt: run.pausedAt, endedAt: b }] : [])];
  return list.reduce((sum, p) => sum + Math.max(0, Math.min(b, p.endedAt) - Math.max(a, p.startedAt)), 0);
}
// the time from a to b (ms) without the pauses
const spentMs = (run, a, b) => Math.max(0, b - a - pausedMs(run, a, b));
const sec = (ms) => Math.round(ms / 1000);

const touch = (run, now, patch) => ({ ...run, ...patch, updatedAt: now });
const setItem = (items, i, patch) =>
  items.map((it, k) => (k === i ? { ...it, ...patch } : it));

export function planRun(events, date, now) {
  const items = [...events].sort(byStart).map((ev) => ({
    eventId: ev.id,
    title: ev.title,
    start: ev.start,
    end: ev.end,
    durationSec: (toMin(ev.end) - toMin(ev.start)) * 60,
    status: "pending", // pending | running | done | skipped
    startedAt: null,
    endedAt: null,
  }));
  return {
    id: uid(),
    date,
    status: "active", // active | review | complete
    createdAt: now,
    startedAt: null,
    endedAt: null,
    completedAt: null,
    items,
    phase: { type: "ready", index: 0, startedAt: now, endsAt: null },
    breaks: [],
    pauses: [], // [{ startedAt, endedAt }]
    stoppedAt: null, // set when you ended it yourself before the plan was over
    updatedAt: now,
  };
}

function begin(run, index, now) {
  const item = run.items[index];
  return touch(run, now, {
    startedAt: run.startedAt ?? now,
    items: setItem(run.items, index, {
      status: "running",
      startedAt: now,
      endedAt: null,
    }),
    phase: {
      type: "event",
      index,
      startedAt: now,
      endsAt: now + item.durationSec * 1000,
    },
  });
}

function finish(run, now, at = now) {
  return touch(run, now, {
    status: "review",
    endedAt: at,
    phase: {
      type: "done",
      index: run.items.length,
      startedAt: at,
      endsAt: null,
    },
  });
}

// item i is over at time `at`: a break (if wanted) or a question, or the end
function after(run, i, at, now, breakSec, withBreak) {
  const next = i + 1;
  if (next >= run.items.length) return finish(run, now, at);
  if (withBreak && breakSec > 0) {
    return touch(run, now, {
      breaks: [
        ...(run.breaks || []),
        { startedAt: at, plannedEndAt: at + breakSec * 1000, endedAt: null },
      ],
      phase: {
        type: "break",
        index: next,
        startedAt: at,
        endsAt: at + breakSec * 1000,
      },
    });
  }
  return touch(run, now, {
    phase: { type: "wait", index: next, startedAt: at, endsAt: null },
  });
}

export const startRun = (run, now) =>
  run.phase.type === "ready" ? begin(run, run.phase.index, now) : run;

// Pause preserves the remaining phase time; the session clock does not advance while paused.
export function pauseRun(run, now) {
  if (run.status !== "active" || run.pausedAt) return run;
  const remainingMs = run.phase.endsAt
    ? Math.max(0, run.phase.endsAt - now)
    : null;
  return touch(run, now, { pausedAt: now, pausedRemainingMs: remainingMs });
}
export function resumeRun(run, now) {
  if (!run.pausedAt) return run;
  const phase = run.phase.endsAt
    ? {
        ...run.phase,
        startedAt:
          now -
          Math.max(
            0,
            run.phase.endsAt -
              run.phase.startedAt -
              (run.pausedRemainingMs || 0),
          ),
        endsAt: now + (run.pausedRemainingMs || 0),
      }
    : {
        ...run.phase,
        startedAt: run.phase.startedAt
          ? run.phase.startedAt + (now - run.pausedAt)
          : run.phase.startedAt,
      };
  const breaks =
    run.phase.type === "break"
      ? (run.breaks || []).map((b, i, a) => (i === a.length - 1 ? { ...b, plannedEndAt: phase.endsAt } : b))
      : run.breaks;
  return touch(run, now, {
    phase,
    breaks,
    pauses: [...(run.pauses || []), { startedAt: run.pausedAt, endedAt: now }],
    pausedAt: null,
    pausedRemainingMs: null,
  });
}
// every other move of a paused session wakes it up first
const awake = (run, now) => (run.pausedAt ? resumeRun(run, now) : run);

// "Start next event" (after the break) and "Skip break" are the same move
export const startNext = (paused, now) => {
  if (paused.phase.type !== "wait" && paused.phase.type !== "break") return paused;
  const run = awake(paused, now);
  const breaks = (run.breaks || []).map((b, i, a) =>
    i === a.length - 1 && !b.endedAt ? { ...b, endedAt: now } : b,
  );
  return begin({ ...run, breaks }, run.phase.index, now);
};
export const skipBreak = startNext;

// +5 minutes of rest: during a break it makes the break longer; after the break it starts a new short one
export function restMore(paused, now, sec = EXTRA_REST_SEC) {
  if (paused.phase.type !== "wait" && paused.phase.type !== "break") return paused;
  const run = awake(paused, now);
  const ph = run.phase;
  if (ph.type === "break")
    return touch(run, now, {
      breaks: (run.breaks || []).map((b, i, a) =>
        i === a.length - 1
          ? { ...b, plannedEndAt: b.plannedEndAt + sec * 1000 }
          : b,
      ),
      phase: { ...ph, endsAt: ph.endsAt + sec * 1000 },
    });
  if (ph.type === "wait")
    return touch(run, now, {
      breaks: [
        ...(run.breaks || []),
        { startedAt: now, plannedEndAt: now + sec * 1000, endedAt: null },
      ],
      phase: {
        type: "break",
        index: ph.index,
        startedAt: now,
        endsAt: now + sec * 1000,
      },
    });
  return run;
}

export function skipEvent(paused, now) {
  if (paused.phase.type !== "event") return paused;
  const run = awake(paused, now);
  const i = run.phase.index;
  const r = touch(run, now, {
    items: setItem(run.items, i, { status: "skipped", endedAt: now }),
  });
  return after(r, i, now, now, 0, false);
}

// stop early: what is running or still waiting counts as skipped
export function endSession(paused, now) {
  if (paused.status !== "active") return paused;
  const run = awake(paused, now);
  const breaks = (run.breaks || []).map((b) => (b.endedAt ? b : { ...b, endedAt: now }));
  const items = run.items.map((it) =>
    it.status === "running"
      ? { ...it, status: "skipped", endedAt: now }
      : it.status === "pending"
        ? { ...it, status: "skipped" }
        : it,
  );
  return finish(touch(run, now, { items, breaks, stoppedAt: now }), now);
}

// "active" | "paused" | "stopped" (ended by you) | "completed" (the plan was played to the end).
// Sessions saved before `stoppedAt` existed: only stopping leaves events that never started.
export function runOutcome(run) {
  if (run.status === "active") return run.pausedAt ? "paused" : "active";
  return run.stoppedAt || run.items.some((i) => i.status === "skipped" && !i.startedAt) ? "stopped" : "completed";
}

export const completeRun = (run, now) =>
  run.status === "review"
    ? touch(run, now, { status: "complete", completedAt: now })
    : run;

// Moves the session forward for the time that has passed. Returns the same run object
// when nothing changed. `occurrences` says what happened (for alarms), `doneEventIds`
// are the events that were completed and should be ticked off in the plan.
export function tick(run, now, breakSec) {
  let r = run;
  const occurrences = [];
  const doneEventIds = [];
  for (let guard = 0; guard < 200; guard++) {
    const ph = r.phase;
    if (r.status !== "active" || r.pausedAt || !ph.endsAt || now < ph.endsAt)
      break;
    if (ph.type === "event") {
      const i = ph.index;
      r = touch(r, now, {
        items: setItem(r.items, i, { status: "done", endedAt: ph.endsAt }),
      });
      doneEventIds.push(r.items[i].eventId);
      const hasNext = i + 1 < r.items.length;
      occurrences.push({
        type: "eventEnd",
        at: ph.endsAt,
        index: i,
        item: r.items[i],
        hasNext,
      });
      r = after(r, i, ph.endsAt, now, breakSec, true);
      if (!hasNext) occurrences.push({ type: "finished", at: ph.endsAt });
    } else if (ph.type === "break") {
      occurrences.push({
        type: "breakEnd",
        at: ph.endsAt,
        index: ph.index,
        item: r.items[ph.index],
      });
      r = touch(r, now, {
        breaks: (r.breaks || []).map((b, i, a) =>
          i === a.length - 1 && !b.endedAt ? { ...b, endedAt: ph.endsAt } : b,
        ),
        phase: {
          type: "wait",
          index: ph.index,
          startedAt: ph.endsAt,
          endsAt: null,
        },
      });
    } else break;
  }
  return { run: r, occurrences, doneEventIds };
}

/* ---------- numbers to show ---------- */

// how much of the planned event time is done (the running event counts as far as it got)
export function progress(run, now) {
  let done = 0;
  let total = 0;
  for (const it of run.items) {
    total += it.durationSec;
    if (it.status === "done") done += it.durationSec;
    else if (it.status === "running" && it.startedAt)
      done += Math.min(
        it.durationSec,
        spentMs(run, it.startedAt, now) / 1000,
      );
  }
  return {
    doneSec: Math.round(done),
    totalSec: total,
    pct: total ? Math.min(100, Math.round((done / total) * 100)) : 0,
  };
}

// the current phase: how long it is, how much has gone, how much is left (seconds)
export function phaseInfo(run, clock) {
  const ph = run.phase;
  const now = run.pausedAt ? Math.min(clock, run.pausedAt) : clock; // time stands still while paused
  const since = ph.startedAt
    ? Math.max(0, Math.round((now - ph.startedAt) / 1000))
    : 0;
  if (!ph.endsAt) return { total: 0, elapsed: since, remaining: 0 };
  const total = Math.round((ph.endsAt - ph.startedAt) / 1000);
  const elapsed = Math.min(total, since);
  return { total, elapsed, remaining: Math.max(0, total - elapsed) };
}

// All numbers come from the recorded timestamps. Active, break and paused time never overlap.
export function runSummary(run, clock = Date.now()) {
  const now = run.endedAt || run.pausedAt || clock;
  const count = (s) => run.items.filter((i) => i.status === s).length;
  return {
    outcome: runOutcome(run),
    done: count("done"),
    skipped: count("skipped"),
    doneSec: run.items
      .filter((i) => i.status === "done")
      .reduce((s, i) => s + i.durationSec, 0),
    totalSec: run.startedAt ? Math.max(0, sec(now - run.startedAt)) : 0,
    activeSec: sec(
      run.items.reduce((n, i) => n + (i.startedAt ? spentMs(run, i.startedAt, i.endedAt || now) : 0), 0),
    ),
    breakSec: breakList(run, clock).reduce((n, b) => n + b.sec, 0),
    pausedSec: run.startedAt ? sec(pausedMs(run, run.startedAt, now)) : 0,
  };
}

// every break with its real length (an unfinished one counts until the session ended, or now)
export function breakList(run, clock = Date.now()) {
  const now = run.endedAt || run.pausedAt || clock;
  return (run.breaks || []).map((b) => {
    const endedAt = b.endedAt || now;
    return { startedAt: b.startedAt, endedAt, sec: sec(spentMs(run, b.startedAt, endedAt)) };
  });
}

// What happened on one day, for the review before the day is completed.
// An event that was ticked off by hand has no recorded times (`actual` is null).
export function daySummary(events, runs, date, now = Date.now()) {
  const dayRuns = runs.filter((r) => r.date === date && r.startedAt).sort((a, b) => a.startedAt - b.startedAt);
  const played = new Map();
  for (const r of dayRuns) {
    for (const i of r.items) {
      if (i.status === "done" && i.startedAt && i.endedAt) played.set(i.eventId, { startedAt: i.startedAt, endedAt: i.endedAt });
    }
  }
  const sessions = dayRuns.map((run, i) => ({ run, no: i + 1, pauses: (run.pauses || []).length + (run.pausedAt ? 1 : 0), ...runSummary(run, now) }));
  const total = (key) => sessions.reduce((n, s) => n + s[key], 0);
  return {
    events: events
      .filter((e) => e.date === date && e.done)
      .sort(byStart)
      .map((e) => ({ id: e.id, title: e.title, start: e.start, end: e.end, actual: played.get(e.id) || null })),
    sessions,
    interrupted: sessions.filter((s) => s.outcome === "stopped" || s.pauses > 0),
    breaks: dayRuns.flatMap((r) => breakList(r, now)),
    activeSec: total("activeSec"),
    breakSec: total("breakSec"),
    pausedSec: total("pausedSec"),
  };
}

// 3725 -> "1:02:05", 125 -> "2:05"
export function clockText(sec) {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}

// how much of TODAY'S event time is done: finished events count fully, the event that
// is running right now counts as far as it got
export function dayProgress(events, run, now) {
  const running =
    run &&
    run.status === "active" &&
    run.phase.type === "event"
      ? run.items[run.phase.index]
      : null;
  let total = 0;
  let done = 0;
  for (const e of events) {
    const sec = (toMin(e.end) - toMin(e.start)) * 60;
    total += sec;
    if (e.done) done += sec;
    else if (running && running.eventId === e.id)
      done += Math.min(sec, spentMs(run, running.startedAt, now) / 1000);
  }
  return {
    doneSec: Math.round(done),
    totalSec: total,
    pct: total ? Math.min(100, Math.round((done / total) * 100)) : 0,
  };
}

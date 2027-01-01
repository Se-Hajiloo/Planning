import assert from "node:assert/strict";
import { test } from "node:test";
import * as r from "../src/lib/run.js";

const T = Date.UTC(2027, 0, 1, 9);
const at = (min) => T + min * 60000;
const ev = (id, start, end, done = false) => ({ id, title: id, date: "2027-01-01", start, end, done });
const EVENTS = [ev("a", "09:00", "10:00"), ev("b", "10:15", "11:15")];
const begin = () => r.startRun(r.planRun(EVENTS, "2027-01-01", T), T);

test("a pause stops the clock, the progress and the end", () => {
  const p = r.pauseRun(begin(), at(10));
  assert.equal(r.phaseInfo(p, at(40)).remaining, 50 * 60);
  assert.equal(r.progress(p, at(40)).doneSec, 10 * 60);
  assert.equal(r.dayProgress(EVENTS, p, at(40)).doneSec, 10 * 60);
  assert.equal(r.tick(p, at(500), 900).run, p);
  const q = r.resumeRun(p, at(40));
  assert.equal(r.phaseInfo(q, at(40)).remaining, 50 * 60);
  assert.equal(r.progress(q, at(45)).doneSec, 15 * 60);
  const done = r.tick(q, at(90), 900);
  assert.deepEqual(done.doneEventIds, ["a"]);
  assert.equal(done.run.items[0].endedAt, at(90));
  assert.equal(r.runSummary(done.run, at(90)).activeSec, 3600);
  assert.equal(r.runSummary(done.run, at(90)).pausedSec, 1800);
});

test("a break that was paused keeps its real length", () => {
  let x = r.tick(begin(), at(60), 900).run;
  x = r.resumeRun(r.pauseRun(x, at(65)), at(85));
  x = r.startNext(x, at(90));
  assert.equal(r.breakList(x, at(90))[0].sec, 10 * 60);
});

test("starting the next event from a pause wakes the session", () => {
  const x = r.startNext(r.pauseRun(r.skipEvent(begin(), at(5)), at(6)), at(7));
  assert.equal(x.pausedAt, null);
  assert.equal(r.phaseInfo(x, at(7)).remaining, 3600);
  assert.equal(r.tick(x, at(8), 900).run, x);
});

test("stopping: exact times, skipped events, only once", () => {
  const x = r.endSession(r.pauseRun(begin(), at(20)), at(30));
  assert.equal(r.runOutcome(x), "stopped");
  assert.equal(x.startedAt, T);
  assert.equal(x.endedAt, at(30));
  assert.equal(x.stoppedAt, at(30));
  assert.deepEqual(x.items.map((i) => i.status), ["skipped", "skipped"]);
  const s = r.runSummary(x);
  assert.deepEqual([s.totalSec, s.activeSec, s.pausedSec], [1800, 1200, 600]);
  assert.equal(r.endSession(x, at(50)), x);
  const during = r.endSession(r.tick(begin(), at(60), 900).run, at(65));
  assert.equal(r.runSummary(during).breakSec, 300);
});

test("played to the end is completed; paused is paused; old sessions are recognised", () => {
  let x = r.tick(begin(), at(60), 900).run;
  x = r.tick(r.startNext(x, at(70)), at(130), 900).run;
  assert.equal(x.status, "review");
  assert.equal(r.runOutcome(x), "completed");
  assert.equal(r.runOutcome(r.pauseRun(begin(), at(1))), "paused");
  const { stoppedAt, pauses, ...old } = r.endSession(begin(), at(30));
  assert.ok(stoppedAt && pauses);
  assert.equal(r.runOutcome(old), "stopped");
  assert.equal(r.runSummary(old).totalSec, 1800);
});

test("the day summary uses recorded data", () => {
  let one = r.tick(begin(), at(60), 900).run;
  one = r.endSession(r.startNext(one, at(70)), at(80));
  const events = [{ ...EVENTS[0], done: true }, EVENTS[1], ev("hand", "12:00", "13:00", true), { ...ev("x", "01:00", "02:00", true), date: "2026-12-31" }];
  const d = r.daySummary(events, [one, { ...one, id: "z", date: "2026-12-31" }], "2027-01-01");
  assert.deepEqual(d.events.map((e) => e.id), ["a", "hand"]);
  assert.deepEqual(d.events[0].actual, { startedAt: T, endedAt: at(60) });
  assert.equal(d.events[1].actual, null);
  assert.equal(d.interrupted.length, 1);
  assert.deepEqual(d.breaks.map((b) => b.sec), [600]);
  assert.deepEqual([d.activeSec, d.breakSec], [70 * 60, 600]);
});

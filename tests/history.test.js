import assert from "node:assert/strict";
import { test } from "node:test";
import { historyRows } from "../src/lib/history.js";

const run = (id, date, startedAt, more = {}) => ({ id, date, startedAt, status: "complete", items: [], ...more });
const data = {
  runs: [run("r1", "2027-01-01", 100), run("r2", "2027-01-01", 200), run("r3", "2027-01-03", 300), run("on", "2027-01-03", 400, { status: "active" }), run("rest", "2027-01-03", 500, { status: "active", pausedAt: 9 })],
  events: [{ id: "e1", date: "2027-01-02", start: "09:00", end: "10:00", done: true }, { id: "no", date: "2027-01-02", start: "08:00", end: "09:00", done: false }],
  tasks: [{ id: "t1", date: "2027-01-04", done: true, updatedAt: 1 }, { id: "t0", date: "2027-01-04", done: false }],
};
const ids = (o) => historyRows(data, o).map((x) => x.item.id).join();

test("kinds, order and dates work together", () => {
  assert.equal(ids({}), "t1,rest,r3,e1,r2,r1");
  assert.equal(ids({ order: "old" }), "r1,r2,e1,r3,rest,t1");
  assert.equal(ids({ kind: "event" }), "e1");
  assert.equal(ids({ from: "2027-01-02", to: "2027-01-02" }), "e1");
  assert.equal(ids({ from: "2027-01-02", to: "2027-01-03", order: "old" }), "e1,r3,rest");
  assert.equal(ids({ from: "2027-01-03", to: "2027-01-02", order: "old" }), "e1,r3,rest");
  assert.equal(ids({ kind: "session", from: "2027-01-02" }), "rest,r3");
  assert.equal(ids({ to: "2027-01-01", kind: "task" }), "");
});

test("sessions are numbered per day", () => {
  assert.deepEqual(historyRows(data, { kind: "session", order: "old" }).map((x) => x.no), [1, 2, 1, 3]);
});

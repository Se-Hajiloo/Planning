import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { dueNotifications } from "../server/push.js";
import { endSession, pauseRun, planRun, startRun } from "../src/lib/run.js";
import { DAY, plan, startServer } from "./helpers.js";

let s, ali, bea, cem;
before(async () => {
  s = await startServer({ admins: "root" });
  [ali, bea, cem] = await Promise.all(["ali", "bea", "cem"].map(s.join));
  await s.post("/api/sync", ali, { data: plan("ali") });
});
after(() => s.close());
const unread = (x) => x.notes.filter((n) => !n.read).length;

test("search and friend requests", async () => {
  const found = await s.get("/api/friend-search?q=BE", ali);
  assert.deepEqual(found.users, [{ key: "bea", name: "bea", avatar: null, relation: "none" }]);
  assert.equal((await s.get("/api/friend-search?q=ali", ali)).users.length, 0);
  assert.equal((await s.post("/api/friend-request", ali, { key: "ali" })).error, "friendSelf");
  assert.equal((await s.post("/api/friend-request", ali, { key: "ghost" })).error, "userNotFound");

  const both = await Promise.all([1, 2, 3].map(() => s.post("/api/friend-request", ali, { key: "bea" })));
  assert.equal(both.filter((r) => r.status === 200).length, 1, "only one request");
  let b = await s.get("/api/social", bea);
  assert.deepEqual([b.incoming.length, b.notes.length, unread(b), b.notes[0].from.name], [1, 1, 1, "ali"]);

  // rejected, asked again, accepted
  b = await s.post("/api/friend-respond", bea, { key: "ali", accept: false });
  assert.deepEqual([b.notes[0].state, unread(b), b.friends.length], ["rejected", 0, 0]);
  assert.equal((await s.post("/api/friend-respond", bea, { key: "ali", accept: true })).error, "requestGone");
  await s.post("/api/friend-request", ali, { key: "bea" });
  b = await s.post("/api/friend-respond", bea, { key: "ali", accept: true });
  assert.deepEqual([b.friends[0].key, b.notes.length, b.notes[0].state], ["ali", 1, "accepted"]);
  const a = await s.get("/api/social", ali);
  assert.deepEqual([a.friends[0].key, a.outgoing.length, a.notes[0].type], ["bea", 0, "friendAccepted"]);
  assert.equal((await s.post("/api/friend-request", bea, { key: "ali" })).error, "alreadyFriends");

  // cancelled: no trace left; asking each other makes friends
  await s.post("/api/friend-request", ali, { key: "cem" });
  await s.post("/api/friend-cancel", ali, { key: "cem" });
  assert.equal((await s.get("/api/social", cem)).notes.length, 0);
  await s.post("/api/friend-request", cem, { key: "bea" });
  assert.equal((await s.post("/api/friend-request", bea, { key: "cem" })).friends.length, 2);
});

test("sharing: own things, with friends, never more", async () => {
  const share = (token, body) => s.post("/api/share", token, body);
  assert.equal((await share(ali, { to: ["cem"], events: ["ali-e1"] })).error, "notFriends");
  assert.equal((await share(ali, { to: [], events: ["ali-e1"] })).error, "shareNobody");
  assert.equal((await share(ali, { to: ["bea"] })).error, "shareNothing");
  assert.equal((await share(bea, { to: ["ali"], events: ["ali-e1"] })).error, "shareMissing", "someone else's event");

  await share(ali, { to: ["bea"], events: ["ali-e1"], tasks: ["ali-t1"] });
  await share(ali, { to: ["bea"], events: ["ali-e1"], tasks: ["ali-t1"] });
  let b = await s.get("/api/social", bea);
  assert.equal(b.sharesIn.length, 2, "sharing twice does not duplicate");
  assert.equal(b.notes.filter((n) => n.type === "share").length, 1);
  const event = b.sharesIn.find((x) => x.kind === "event");
  assert.deepEqual([event.from.name, event.event], ["ali", { title: "ali gym", date: DAY, start: "09:00", end: "10:00", done: true }]);
  assert.doesNotMatch(b.text, /ali secret|example\.com|hash/);
  assert.equal((await s.get("/api/social", cem)).sharesIn.length, 0);
  assert.equal((await s.post("/api/sync", bea, { data: {} })).data.events.length, 0, "not mixed with the receiver's own");

  // only the two people involved can remove it
  assert.equal((await s.post("/api/share-remove", cem, { id: event.id })).status, 404);
  b = await s.post("/api/share-remove", bea, { id: event.id });
  assert.equal(b.sharesIn.length, 1);
  assert.equal((await s.post("/api/sync", ali, { data: {} })).data.events.length, 2, "the original stays");
});

test("the history of one day", async () => {
  const now = Date.UTC(2027, 0, 1, 9);
  const run = endSession(startRun(planRun([plan("ali").events[1]], DAY, now), now), now + 600000);
  await s.post("/api/sync", ali, { data: { runs: [run] } });
  assert.equal((await s.post("/api/share", ali, { to: ["bea"], history: "2020-01-01" })).error, "shareEmptyDay");
  await s.post("/api/share", ali, { to: ["bea"], history: DAY });
  const h = (await s.get("/api/social", bea)).sharesIn.find((x) => x.kind === "history").history;
  assert.deepEqual([h.date, h.events.length, h.tasks.length, h.runs[0].stoppedAt], [DAY, 1, 1, now + 600000]);
  // a copy: later changes of the sender don't rewrite it
  await s.post("/api/sync", ali, { data: { events: [{ ...plan("ali").events[0], title: "changed", updatedAt: 99 }] } });
  assert.equal((await s.get("/api/social", bea)).sharesIn.find((x) => x.kind === "history").history.events[0].title, "ali gym");
});

test("notifications: read, unread, and only your own", async () => {
  let b = await s.get("/api/social", bea);
  const note = b.notes.find((n) => !n.read);
  await s.post("/api/notes-read", cem, { ids: [note.id] });
  assert.equal(unread(await s.get("/api/social", bea)), unread(b));
  const before = unread(b);
  await s.post("/api/notes-read", bea, { ids: [note.id] });
  b = await s.get("/api/social", bea);
  assert.equal(unread(b), before - 1);
  b = await s.post("/api/notes-read", bea, { ids: "all" });
  assert.equal(unread(b), 0);
});

test("no longer friends: what was shared is hidden, nothing is deleted", async () => {
  let b = await s.post("/api/friend-remove", bea, { key: "ali" });
  assert.equal(b.sharesIn.length, 0);
  assert.ok(b.notes.filter((n) => n.type === "share").every((n) => n.shares.length === 0));
  assert.equal((await s.get("/api/social", ali)).friends.length, 0);
  assert.equal((await s.post("/api/share", ali, { to: ["bea"], tasks: ["ali-t1"] })).error, "notFriends");
  await s.post("/api/friend-request", ali, { key: "bea" });
  b = await s.post("/api/friend-respond", bea, { key: "ali", accept: true });
  assert.ok(b.sharesIn.length > 0);
});

test("permissions taken away by an administrator are enforced", async () => {
  const root = await s.join("root");
  await s.post("/api/admin-update", root, { key: "ali", denied: ["share", "friends"] });
  assert.equal((await s.post("/api/share", ali, { to: ["bea"], tasks: ["ali-t1"] })).error, "notAllowed");
  assert.equal((await s.get("/api/friend-search?q=cem", ali)).error, "notAllowed");
});

test("a paused session sends no push", () => {
  const now = Date.UTC(2027, 0, 1, 9);
  const run = startRun(planRun([plan("x").events[0]], DAY, now), now);
  const due = (r) => dueNotifications({ runs: [r] }, "UTC", now + 3601000).length;
  assert.deepEqual([due(run), due(pauseRun(run, now + 1000))], [1, 0]);
});

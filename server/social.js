// Friends, sharing and notifications.
//   set:friends:<id>   ids of friends (kept on both sides)
//   set:req-in:<id>, set:req-out:<id>   open friend requests
//   share:<share id>   one shared thing: a COPY of an event, a task or the history of one day
//   set:shares-in:<id>, set:shares-out:<id>   share ids, received and sent
//   note:<id>          the notifications of a user, newest first
import { cleanData } from "./clean.js";
import { allNames, isActive, loadUser, loadUsers, personView } from "./accounts.js";
import { apiError, limit, parse, sha256, withLock } from "./util.js";

const MAX_FRIENDS = 300;
const MAX_REQUESTS = 100;
const MAX_NOTES = 200;
const MAX_SHARES = 1000;
const MAX_TO = 10;
const MAX_ITEMS = 30;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const pair = (a, b) => `pair:${[a, b].sort().join("|")}`;
const allowed = (user, permission) => {
  if (user.denied?.includes(permission)) throw apiError(403, "notAllowed");
};

/* ---------- notifications ---------- */

const changeNotes = (store, id, change) =>
  withLock(store, `note:${id}`, async () => {
    const notes = parse(await store.get(`note:${id}`)) || [];
    await store.set(`note:${id}`, JSON.stringify(change(notes).slice(0, MAX_NOTES)));
  });
// the same id replaces the earlier notification, so there are never two about one thing
const addNote = (store, id, note) =>
  changeNotes(store, id, (notes) => [{ at: Date.now(), read: false, ...note }, ...notes.filter((n) => n.id !== note.id)]);
const answerNote = (store, id, from, state) =>
  changeNotes(store, id, (notes) => notes.map((n) => (n.id === `fr:${from}` ? { ...n, state, read: true } : n)));

/* ---------- everything the app shows, in one answer ---------- */

async function snapshot({ store, id }) {
  const [friends, incoming, outgoing, rawNotes, inIds, outIds] = await Promise.all([
    store.smembers(`set:friends:${id}`),
    store.smembers(`set:req-in:${id}`),
    store.smembers(`set:req-out:${id}`),
    store.get(`note:${id}`),
    store.smembers(`set:shares-in:${id}`),
    store.smembers(`set:shares-out:${id}`),
  ]);
  const ids = [...inIds, ...outIds];
  const raw = ids.length ? await store.mget(ids.map((s) => `share:${s}`)) : [];
  const shares = raw.map(parse).filter(Boolean);
  const notes = parse(rawNotes) || [];
  const users = await loadUsers(store, new Set([...friends, ...incoming, ...outgoing, ...notes.map((n) => n.from), ...shares.flatMap((s) => [s.from, s.to])]));
  const isFriend = new Set(friends);
  const person = (k) => personView(k, users.get(k), isFriend.has(k));
  const people = (list) => list.map(person).sort((a, b) => a.name.localeCompare(b.name));
  const newest = (a, b) => b.createdAt - a.createdAt;

  // what somebody shared is only visible while you are friends
  const sharesIn = shares.filter((s) => s.to === id && isFriend.has(s.from)).sort(newest).map((s) => ({ ...s, to: undefined, from: person(s.from) }));
  const visible = new Set(sharesIn.map((s) => s.id));
  return {
    friends: people(friends),
    incoming: people(incoming),
    outgoing: people(outgoing),
    sharesIn,
    sharesOut: shares
      .filter((s) => s.from === id)
      .sort(newest)
      .map((s) => ({ id: s.id, kind: s.kind, createdAt: s.createdAt, to: person(s.to), title: s.event?.title || s.task?.text || "", date: (s.event || s.task || s.history).date })),
    notes: notes.map((n) => ({ ...n, from: person(n.from), ...(n.type === "share" ? { shares: n.shares.filter((s) => visible.has(s)) } : {}) })),
  };
}

/* ---------- friends ---------- */

async function connect(store, a, b) {
  for (const x of [a, b]) {
    if ((await store.smembers(`set:friends:${x}`)).length >= MAX_FRIENDS) throw apiError(400, "tooManyFriends");
  }
  await store.sadd(`set:friends:${a}`, b);
  await store.sadd(`set:friends:${b}`, a);
  await dropRequests(store, a, b);
}
async function dropRequests(store, a, b) {
  await store.srem(`set:req-in:${a}`, b);
  await store.srem(`set:req-out:${b}`, a);
  await store.srem(`set:req-in:${b}`, a);
  await store.srem(`set:req-out:${a}`, b);
}

const other = async (ctx) => {
  const { key } = await ctx.body();
  if (typeof key !== "string" || !key) throw apiError(400, "badRequest");
  return key;
};

/* ---------- sharing ---------- */

// The content is read from the sender's OWN data on the server; the request only names it.
async function contentToShare({ store, id }, body) {
  const data = cleanData(parse(await store.get(`data:${id}`)) || {});
  const live = (k) => data[k].filter((x) => !x.deleted);
  const pick = (list, ids) => {
    const wanted = Array.isArray(ids) ? [...new Set(ids)] : [];
    const found = list.filter((x) => wanted.includes(x.id));
    if (found.length !== wanted.length) throw apiError(404, "shareMissing");
    return found;
  };
  const event = ({ title, date, start, end, done }) => ({ title, date, start, end, done });
  const task = ({ text, date, done, important }) => ({ text, date, done, important });

  if (body.history !== undefined) {
    if (!DATE_RE.test(body.history)) throw apiError(400, "badRequest");
    const date = body.history;
    const events = live("events").filter((e) => e.date === date && e.done).map(event);
    const tasks = live("tasks").filter((x) => x.date === date && x.done).map(task);
    const runs = live("runs").filter((r) => r.date === date && r.status !== "active");
    if (!events.length && !tasks.length && !runs.length) throw apiError(400, "shareEmptyDay");
    return [{ kind: "history", source: date, history: { date, events, tasks, runs } }];
  }
  const items = [
    ...pick(live("events"), body.events).map((e) => ({ kind: "event", source: e.id, event: event(e) })),
    ...pick(live("tasks"), body.tasks).map((x) => ({ kind: "task", source: x.id, task: task(x) })),
  ];
  if (!items.length) throw apiError(400, "shareNothing");
  if (items.length > MAX_ITEMS) throw apiError(400, "shareTooMany");
  return items;
}

/* ---------- the addresses (see accounts.js for ctx) ---------- */

export const socialRoutes = {
  "GET /api/social": snapshot,

  "GET /api/friend-search": async (ctx) => {
    const { store, id, user, query } = ctx;
    allowed(user, "friends");
    const q = (query.get("q") || "").normalize("NFC").trim().toLowerCase();
    if (q.length < 2) return { users: [] };
    await limit(store, `search:${id}`, 60, 60);
    const found = (await allNames(store))
      .filter((n) => n.id !== id && n.name.includes(q))
      .sort((a, b) => b.name.startsWith(q) - a.name.startsWith(q))
      .slice(0, 20);
    const [users, friends, incoming, outgoing] = await Promise.all([
      loadUsers(store, found.map((n) => n.id)),
      store.smembers(`set:friends:${id}`),
      store.smembers(`set:req-in:${id}`),
      store.smembers(`set:req-out:${id}`),
    ]);
    const relation = (k) => (friends.includes(k) ? "friend" : incoming.includes(k) ? "incoming" : outgoing.includes(k) ? "outgoing" : "none");
    return { users: [...users].filter(([, u]) => isActive(u)).map(([k, u]) => ({ ...personView(k, u), relation: relation(k) })) };
  },

  "POST /api/friend-request": async (ctx) => {
    const { store, id, user } = ctx;
    allowed(user, "friends");
    const to = await other(ctx);
    if (to === id) throw apiError(400, "friendSelf");
    const target = await loadUser(store, to);
    if (!target || !isActive(target)) throw apiError(404, "userNotFound");
    await limit(store, `friend:${id}`, 30, 600);
    await withLock(store, pair(id, to), async () => {
      if (await store.sismember(`set:friends:${id}`, to)) throw apiError(409, "alreadyFriends");
      if (await store.sismember(`set:req-out:${id}`, to)) throw apiError(409, "requestExists");
      if (await store.sismember(`set:req-in:${id}`, to)) {
        // they asked you first: you both want it
        await connect(store, id, to);
        await answerNote(store, id, to, "accepted");
        await addNote(store, to, { id: `fa:${id}`, type: "friendAccepted", from: id });
        return;
      }
      if ((await store.smembers(`set:req-out:${id}`)).length >= MAX_REQUESTS) throw apiError(400, "tooManyRequests");
      await store.sadd(`set:req-out:${id}`, to);
      await store.sadd(`set:req-in:${to}`, id);
      await addNote(store, to, { id: `fr:${id}`, type: "friendRequest", from: id, state: "pending" });
    });
    return snapshot(ctx);
  },

  "POST /api/friend-respond": async (ctx) => {
    const { store, id } = ctx;
    const from = await other(ctx);
    const accept = (await ctx.body()).accept === true;
    await withLock(store, pair(id, from), async () => {
      if (!(await store.sismember(`set:req-in:${id}`, from))) throw apiError(404, "requestGone");
      if (accept) await connect(store, id, from);
      else await dropRequests(store, id, from);
      await answerNote(store, id, from, accept ? "accepted" : "rejected");
      if (accept) await addNote(store, from, { id: `fa:${id}`, type: "friendAccepted", from: id });
    });
    return snapshot(ctx);
  },

  "POST /api/friend-cancel": async (ctx) => {
    const { store, id } = ctx;
    const to = await other(ctx);
    await withLock(store, pair(id, to), async () => {
      if (!(await store.sismember(`set:req-out:${id}`, to))) throw apiError(404, "requestGone");
      await dropRequests(store, id, to);
      await changeNotes(store, to, (notes) => notes.filter((n) => n.id !== `fr:${id}`));
    });
    return snapshot(ctx);
  },

  "POST /api/friend-remove": async (ctx) => {
    const { store, id } = ctx;
    const who = await other(ctx);
    await withLock(store, pair(id, who), async () => {
      await store.srem(`set:friends:${id}`, who);
      await store.srem(`set:friends:${who}`, id);
    });
    return snapshot(ctx);
  },

  // { to: [ids], events: [ids], tasks: [ids] }  or  { to: [ids], history: "2026-12-31" }
  "POST /api/share": async (ctx) => {
    const { store, id, user } = ctx;
    allowed(user, "share");
    const body = await ctx.body();
    const to = Array.isArray(body.to) ? [...new Set(body.to)] : [];
    if (!to.length) throw apiError(400, "shareNobody");
    if (to.length > MAX_TO) throw apiError(400, "shareTooMany");
    const friends = await store.smembers(`set:friends:${id}`);
    if (!to.every((k) => friends.includes(k))) throw apiError(403, "notFriends");
    await limit(store, `share:${id}`, 60, 600);
    const items = await contentToShare(ctx, body);

    for (const k of to) {
      if ((await store.smembers(`set:shares-in:${k}`)).length + items.length > MAX_SHARES) throw apiError(400, "shareFull");
      const createdAt = Date.now();
      // sharing the same thing with the same friend again refreshes the copy instead of adding one
      const made = items.map(({ source, ...item }) => ({ id: sha256(JSON.stringify([id, k, item.kind, source])).slice(0, 32), from: id, to: k, createdAt, ...item }));
      const ids = made.map((s) => s.id);
      await store.mset(Object.fromEntries(made.map((s) => [`share:${s.id}`, JSON.stringify(s)])));
      await store.sadd(`set:shares-in:${k}`, ...ids);
      await store.sadd(`set:shares-out:${id}`, ...ids);
      const first = made[0];
      await addNote(store, k, {
        id: `sh:${sha256([...ids].sort().join()).slice(0, 32)}`,
        type: "share",
        from: id,
        shares: ids,
        events: made.filter((s) => s.kind === "event").length,
        tasks: made.filter((s) => s.kind === "task").length,
        title: first.event?.title || first.task?.text || "",
        date: first.history?.date || null,
      });
    }
    return snapshot(ctx);
  },

  // the sender takes it back, or the receiver throws it away
  "POST /api/share-remove": async (ctx) => {
    const { store, id } = ctx;
    const shareId = (await ctx.body()).id;
    const s = typeof shareId === "string" ? parse(await store.get(`share:${shareId}`)) : null;
    if (!s || (s.from !== id && s.to !== id)) throw apiError(404, "notFound");
    await store.del(`share:${s.id}`);
    await store.srem(`set:shares-in:${s.to}`, s.id);
    await store.srem(`set:shares-out:${s.from}`, s.id);
    return snapshot(ctx);
  },

  // { ids: [..] | "all", read: true | false }
  "POST /api/notes-read": async (ctx) => {
    const { ids, read = true } = await ctx.body();
    if (ids !== "all" && !Array.isArray(ids)) throw apiError(400, "badRequest");
    await changeNotes(ctx.store, ctx.id, (notes) => notes.map((n) => (ids === "all" || ids.includes(n.id) ? { ...n, read: read === true } : n)));
    return snapshot(ctx);
  },
};

// The API of Planning (accounts + syncing). It works with plain Node
// request/response objects, so the same code runs in:
//   - server/app.js         (your own computer, or any Node host)
//   - api/[...path].js      (Vercel serverless function)
//
//   POST /api/register  { username, password }  -> { token, user }
//   POST /api/login     { username, password }  -> { token, user }
//   POST /api/logout                            (Bearer token)
//   GET  /api/me                                (Bearer token)
//   POST /api/sync      { data }                -> { data }  (merged copy)
import crypto from "node:crypto";
import { mergeData, stable } from "../src/lib/merge.js";
import { readSubs, runTick, safeTz, sendToUser } from "./push.js";

const MAX_BODY = 2 * 1024 * 1024;
const SESSION_SEC = 30 * 24 * 60 * 60;
const MAX_ITEMS = 4000; // per list; keeps one user's data well under 1 MB
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;
const SETTING_TYPES = {
  autoBreaks: "boolean",
  breakMinutes: "number",
  alarmStart: "boolean",
  alarmEnd: "boolean",
  remindBefore: "number",
  sound: "boolean",
  notifications: "boolean",
};

const RUN_STATUS = new Set(["active", "review", "complete"]);
const ITEM_STATUS = new Set(["pending", "running", "done", "skipped"]);
const PHASE_TYPE = new Set(["ready", "event", "break", "wait", "done"]);
const nul = (v) => (Number.isFinite(v) ? v : null);

const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hashPassword = (password, salt) =>
  new Promise((resolve, reject) =>
    crypto.scrypt(password, salt, 64, (err, key) => (err ? reject(err) : resolve(key.toString("hex")))),
  );
const safeEqual = (a, b) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

/* ---------- cleaning what the client sends ---------- */

const str = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v) => (Number.isFinite(v) ? v : 0);

function cleanItem(kind, it) {
  if (!it || typeof it.id !== "string" || it.id.length > 200) return null;
  const base = { id: it.id, updatedAt: num(it.updatedAt) };
  if (it.deleted === true) return { ...base, deleted: true };
  if (kind === "events") {
    if (!DATE_RE.test(it.date) || !TIME_RE.test(it.start) || !TIME_RE.test(it.end)) return null;
    return { ...base, title: str(it.title, 300), date: it.date, start: it.start, end: it.end, done: !!it.done };
  }
  if (kind === "tasks") {
    if (!DATE_RE.test(it.date)) return null;
    return { ...base, text: str(it.text, 300), date: it.date, done: !!it.done, important: !!it.important };
  }
  if (kind === "runs") return cleanRun(it, base);
  const out = { ...base, kind: it.kind === "task" ? "task" : "event", title: str(it.title, 300), uses: num(it.uses), lastUsed: num(it.lastUsed), suggestTime: it.suggestTime !== false };
  if (TIME_RE.test(it.start) && TIME_RE.test(it.end)) {
    out.start = it.start;
    out.end = it.end;
  }
  return out;
}

// a session ("run"): its events in order, what happened to each, and where it is now
function cleanRun(it, base) {
  if (!DATE_RE.test(it.date) || !RUN_STATUS.has(it.status) || !Array.isArray(it.items)) return null;
  const items = it.items.slice(0, 60).map((i) =>
    i && typeof i.eventId === "string" && TIME_RE.test(i.start) && TIME_RE.test(i.end) && ITEM_STATUS.has(i.status)
      ? { eventId: i.eventId.slice(0, 200), title: str(i.title, 300), start: i.start, end: i.end, durationSec: num(i.durationSec), status: i.status, startedAt: nul(i.startedAt), endedAt: nul(i.endedAt) }
      : null,
  );
  const ph = it.phase || {};
  if (items.some((x) => !x) || !PHASE_TYPE.has(ph.type)) return null;
  return {
    ...base,
    date: it.date,
    status: it.status,
    createdAt: num(it.createdAt),
    startedAt: nul(it.startedAt),
    endedAt: nul(it.endedAt),
    completedAt: nul(it.completedAt),
    items,
    phase: { type: ph.type, index: Math.max(0, Math.floor(num(ph.index))), startedAt: nul(ph.startedAt), endsAt: nul(ph.endsAt) },
    pausedAt: nul(it.pausedAt),
    pausedRemainingMs: nul(it.pausedRemainingMs),
    breaks: Array.isArray(it.breaks) ? it.breaks.slice(0, 100).filter((b) => b && Number.isFinite(b.startedAt)).map((b) => ({ startedAt: b.startedAt, plannedEndAt: nul(b.plannedEndAt), endedAt: nul(b.endedAt) })) : [],
  };
}

export function cleanData(d) {
  const list = (kind) =>
    (Array.isArray(d?.[kind]) ? d[kind] : [])
      .slice(0, kind === "runs" ? 500 : MAX_ITEMS)
      .map((it) => cleanItem(kind, it))
      .filter(Boolean);
  let settings = null;
  if (d?.settings && typeof d.settings === "object") {
    settings = {};
    for (const [k, type] of Object.entries(SETTING_TYPES)) {
      if (typeof d.settings[k] === type) settings[k] = d.settings[k];
    }
  }
  return { events: list("events"), tasks: list("tasks"), suggestions: list("suggestions"), runs: list("runs"), settings, settingsUpdatedAt: num(d?.settingsUpdatedAt) };
}

/* ---------- the handler ---------- */

// store: see store.js. A missing store (no database set up) answers "notConfigured".
export function createApiHandler({ store, pusher = null, cronSecret: rawSecret = "", corsOrigin = "", trustProxy = false } = {}) {
  // a secret pasted with spaces, a line break or quotes must still match
  const cronSecret = String(rawSecret ?? "").trim().replace(/^["']|["']$/g, "");
  const origins = corsOrigin.split(",").map((s) => s.trim()).filter(Boolean);

  function send(res, status, body) {
    res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
    res.end(JSON.stringify(body));
  }
  const fail = (res, status, error) => send(res, status, { error });
  const httpError = (status, message) => Object.assign(new Error(message), { status });

  async function readBody(req) {
    // Vercel has already read and parsed the body for us
    if (req.body !== undefined && req.body !== null && req.body !== "") {
      if (Buffer.isBuffer(req.body) || typeof req.body === "string") {
        try {
          return JSON.parse(req.body.toString());
        } catch {
          throw httpError(400, "bad json");
        }
      }
      return req.body;
    }
    if (req.readableEnded || (!req.headers["content-length"] && !req.headers["transfer-encoding"])) return {};
    return new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];
      req.on("data", (c) => {
        size += c.length;
        if (size > MAX_BODY) {
          reject(httpError(413, "too big"));
          req.destroy();
        } else chunks.push(c);
      });
      req.on("end", () => {
        try {
          resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {});
        } catch {
          reject(httpError(400, "bad json"));
        }
      });
      req.on("error", reject);
    });
  }

  // one sync at a time per user, so two devices syncing at once can't overwrite each other
  async function lock(key) {
    for (let i = 0; i < 30; i++) {
      if (await store.set(key, "1", { nx: true, px: 5000 })) return () => store.del(key);
      await sleep(100);
    }
    throw httpError(503, "busy");
  }

  async function route(req, res, pathname) {
    // Every address is ONE segment after /api (some hosts, e.g. Vercel's catch-all, do not pass
    // deeper ones to the function): /api/push-key, /api/push-subscribe, /api/push-unsubscribe,
    // /api/push-test, /api/push-tick, and the short /api/tick. The old /api/push/... still work.
    if (pathname === "/api/tick") pathname = "/api/push/tick";
    pathname = pathname.replace(/^\/api\/push-(\w+)$/, "/api/push/$1");
    if (req.method === "GET" && pathname === "/api/health") return send(res, 200, { ok: true, database: !!store });
    if (!store) return fail(res, 503, "notConfigured");

    if (req.method === "GET" && pathname === "/api/push/key") {
      if (!pusher) return fail(res, 503, "pushNotConfigured");
      return pusher.problem ? fail(res, 503, "pushBadKeys") : send(res, 200, { publicKey: pusher.publicKey });
    }

    // called every minute by a scheduler (see README): sends the alarms that are due
    if (pathname === "/api/push/tick" && (req.method === "GET" || req.method === "POST")) {
      if (!cronSecret || !pusher || pusher.problem) return fail(res, 503, pusher?.problem ? "pushBadKeys" : "pushNotConfigured");
      // the key may come in the address (?key=...), as "Authorization: Bearer ..." or as "x-cron-secret";
      // any one of them being right is enough
      const fromQuery = new URL(req.url, "http://localhost").searchParams.get("key");
      const given = [/^Bearer (\S+)$/.exec(req.headers.authorization || "")?.[1], fromQuery, fromQuery?.replace(/ /g, "+"), req.headers["x-cron-secret"]]
        .filter(Boolean)
        .map((v) => String(v).trim());
      if (!given.some((v) => safeEqual(v, cronSecret))) {
        console.warn(`push tick refused: ${given.length ? `key of length ${given.map((v) => v.length).join("/")}` : "no key"}, CRON_SECRET has length ${cronSecret.length}`);
        return send(res, 401, {
          error: "unauthorized",
          reason: given.length ? "the key in the address does not match CRON_SECRET" : "no key given: add ?key=YOUR_CRON_SECRET to the address",
        });
      }
      return send(res, 200, await runTick({ store, pusher }));
    }

    const ip = (trustProxy && String(req.headers["x-forwarded-for"] || "").split(",")[0].trim()) || req.socket?.remoteAddress || "?";

    if (req.method === "POST" && (pathname === "/api/register" || pathname === "/api/login")) {
      // 10 sign-in / sign-up attempts per 10 minutes for each address
      if ((await store.incr(`rl:${ip}`, 600)) > 10) return fail(res, 429, "tooMany");
      const body = await readBody(req);
      const password = typeof body.password === "string" ? body.password : "";
      const name = typeof body.username === "string" ? body.username.normalize("NFC").trim() : "";
      const key = name.toLowerCase();

      if (pathname === "/api/register") {
        if (name.length < 3) return fail(res, 400, "usernameShort");
        if (name.length > 32) return fail(res, 400, "usernameLong");
        if (/\s/.test(name)) return fail(res, 400, "usernameSpaces");
        if (password.length < 6 || password.length > 200) return fail(res, 400, "passwordShort");
        const salt = crypto.randomBytes(16).toString("hex");
        const user = { name, salt, hash: await hashPassword(password, salt), createdAt: Date.now() };
        if (!(await store.set(`user:${key}`, JSON.stringify(user), { nx: true }))) return fail(res, 409, "usernameTaken");
      } else {
        const raw = await store.get(`user:${key}`);
        const u = raw ? JSON.parse(raw) : null;
        // always do the same work, so timing doesn't reveal which usernames exist
        const hash = await hashPassword(password.slice(0, 200), u ? u.salt : "0".repeat(32));
        if (!u || !safeEqual(hash, u.hash)) return fail(res, 401, "wrongLogin");
      }
      const raw = await store.get(`user:${key}`);
      const token = crypto.randomBytes(32).toString("hex");
      await store.set(`sess:${sha256(token)}`, key, { ex: SESSION_SEC });
      return send(res, 200, { token, user: { key, name: JSON.parse(raw).name } });
    }

    // an address that does not exist is "not found", not "unauthorized"
    const KNOWN = ["/api/me", "/api/logout", "/api/sync", "/api/push/subscribe", "/api/push/unsubscribe", "/api/push/test"];
    if (!KNOWN.includes(pathname)) {
      return send(res, 404, { error: "notFound", ...(pathname.includes("tick") ? { hint: "the address is /api/tick?key=YOUR_CRON_SECRET" } : {}) });
    }

    const m = /^Bearer (\S+)$/.exec(req.headers.authorization || "");
    const sessKey = m ? `sess:${sha256(m[1])}` : null;
    const key = sessKey ? await store.get(sessKey) : null;
    if (!key) return fail(res, 401, "unauthorized");

    if (req.method === "GET" && pathname === "/api/me") {
      const raw = await store.get(`user:${key}`);
      if (!raw) return fail(res, 401, "unauthorized");
      return send(res, 200, { user: { key, name: JSON.parse(raw).name } });
    }
    if (req.method === "POST" && pathname === "/api/logout") {
      await store.del(sessKey);
      return send(res, 200, { ok: true });
    }
    if (pathname.startsWith("/api/push/") && req.method === "POST") {
      if (!pusher || pusher.problem) return fail(res, 503, pusher?.problem ? "pushBadKeys" : "pushNotConfigured");
      const body = await readBody(req);
      const subsKey = `push:${key}`;
      const subs = await readSubs(store, key);

      if (pathname === "/api/push/subscribe") {
        const sub = body.subscription;
        const ok = sub && typeof sub.endpoint === "string" && sub.endpoint.startsWith("https://") && sub.endpoint.length <= 1000 &&
          typeof sub.keys?.p256dh === "string" && typeof sub.keys?.auth === "string" && sub.keys.p256dh.length <= 200 && sub.keys.auth.length <= 200;
        if (!ok) return fail(res, 400, "badRequest");
        const record = {
          endpoint: sub.endpoint,
          subscription: { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } },
          tz: safeTz(str(body.tz, 64) || "UTC"),
          lang: body.lang === "fa" ? "fa" : "en",
        };
        await store.set(subsKey, JSON.stringify([record, ...subs.filter((x) => x.endpoint !== sub.endpoint)].slice(0, 10)));
        await store.sadd("set:push-users", key);
        return send(res, 200, { ok: true });
      }
      if (pathname === "/api/push/unsubscribe") {
        const left = subs.filter((x) => x.endpoint !== body.endpoint);
        if (left.length) await store.set(subsKey, JSON.stringify(left));
        else {
          await store.del(subsKey);
          await store.srem("set:push-users", key);
        }
        return send(res, 200, { ok: true });
      }
      if (pathname === "/api/push/test") {
        const r = await sendToUser(store, pusher, key, subs, (t) => t.test, { tag: "test", url: "/" });
        return send(res, 200, { sent: r.sent, devices: subs.length, error: r.error });
      }
      return fail(res, 404, "notFound");
    }
    if (req.method === "POST" && pathname === "/api/sync") {
      const incoming = cleanData((await readBody(req)).data);
      const dataKey = `data:${key}`;
      const read = async () => {
        const raw = await store.get(dataKey);
        return raw ? JSON.parse(raw) : cleanData({});
      };

      // most syncs only look for news: nothing to write, no lock needed
      let current = await read();
      let merged = mergeData(current, incoming);
      if (stable(merged) !== stable(current)) {
        const release = await lock(`lock:${key}`);
        try {
          current = await read();
          merged = mergeData(current, incoming);
          await store.set(dataKey, JSON.stringify(merged));
        } finally {
          await release();
        }
      }
      return send(res, 200, { data: merged, serverTime: Date.now() });
    }
    return fail(res, 404, "notFound");
  }

  return async function handle(req, res) {
    try {
      const origin = req.headers.origin;
      if (origin && (origins.includes("*") || origins.includes(origin))) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Vary", "Origin");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
        res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      }
      if (req.method === "OPTIONS") {
        res.writeHead(204);
        return res.end();
      }
      const { pathname } = new URL(req.url, "http://localhost");
      return await route(req, res, pathname);
    } catch (err) {
      if (!err.status) console.error(err);
      if (!res.headersSent) {
        const code = { 413: "tooBig", 400: "badRequest", 503: "busy" }[err.status] || "server";
        fail(res, err.status || 500, code);
      } else res.end();
    }
  };
}

// The API of Planning (accounts + syncing). It works with plain Node
// request/response objects, so the same code runs in:
//   - server/app.js         (your own computer, or any Node host)
//   - api/[...path].js      (Vercel serverless function)
//
//   POST /api/register  { username, email, password }  -> { token, user }
//   POST /api/login     { username, password }  -> { token, user }   (username or e-mail address)
//   POST /api/logout                            (Bearer token)
//   GET  /api/me                                (Bearer token)
//   POST /api/sync      { data }                -> { data }  (merged copy)
//   profile, picture and admin addresses: accounts.js; friends, sharing, notifications: social.js
import crypto from "node:crypto";
import { mergeData, stable } from "../src/lib/merge.js";
import { accountRoutes, isActive, loadUser, login, register, safeEqual, selfView, servePicture } from "./accounts.js";
import { cleanData } from "./clean.js";
import { readSubs, runTick, safeTz, sendToUser } from "./push.js";
import { socialRoutes } from "./social.js";
import { sha256, sleep } from "./util.js";

export { cleanData };

const MAX_BODY = 2 * 1024 * 1024;
const SESSION_SEC = 30 * 24 * 60 * 60;
const str = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
const ROUTES = { ...accountRoutes, ...socialRoutes };

/* ---------- the handler ---------- */

// store: see store.js. A missing store (no database set up) answers "notConfigured".
export function createApiHandler({ store, pusher = null, cronSecret: rawSecret = "", corsOrigin = "", trustProxy = false, admins: adminList = "" } = {}) {
  // ids of the accounts that are always administrators (ADMIN_USERNAMES)
  const admins = new Set(String(adminList ?? "").split(",").map((s) => s.normalize("NFC").trim().toLowerCase()).filter(Boolean));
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
      const { id, user } = await (pathname === "/api/register" ? register : login)(store, body);
      const token = crypto.randomBytes(32).toString("hex");
      await store.set(`sess:${sha256(token)}`, id, { ex: SESSION_SEC });
      return send(res, 200, { token, user: selfView(id, user, admins) });
    }

    const query = new URL(req.url, "http://localhost").searchParams;
    if (req.method === "GET" && pathname === "/api/avatar") return servePicture(store, res, query.get("id"));

    // an address that does not exist is "not found", not "unauthorized"
    const KNOWN = [...Object.keys(ROUTES).map((r) => r.split(" ")[1]), "/api/logout", "/api/sync", "/api/push/subscribe", "/api/push/unsubscribe", "/api/push/test"];
    if (!KNOWN.includes(pathname)) {
      return send(res, 404, { error: "notFound", ...(pathname.includes("tick") ? { hint: "the address is /api/tick?key=YOUR_CRON_SECRET" } : {}) });
    }

    const m = /^Bearer (\S+)$/.exec(req.headers.authorization || "");
    const sessKey = m ? `sess:${sha256(m[1])}` : null;
    const key = sessKey ? await store.get(sessKey) : null;
    const user = key ? await loadUser(store, key) : null;
    // a deactivated account is logged out everywhere at once
    if (!user || !isActive(user)) return fail(res, 401, "unauthorized");

    const run = ROUTES[`${req.method} ${pathname}`];
    if (run) {
      let body;
      return send(res, 200, await run({ store, admins, id: key, user, query, body: async () => (body ??= (await readBody(req)) || {}) }));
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
      // a code the app can explain, or a general one
      if (!res.headersSent) {
        const code = err.apiCode || { 413: "tooBig", 400: "badRequest", 503: "busy" }[err.status] || "server";
        fail(res, err.status || 500, code);
      } else res.end();
    }
  };
}

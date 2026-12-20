// Planning server: accounts + syncing of each user's data. No dependencies.
//   POST /api/register  { username, password }  -> { token, user }
//   POST /api/login     { username, password }  -> { token, user }
//   POST /api/logout                            (Bearer token)
//   GET  /api/me                                (Bearer token)
//   POST /api/sync      { data }                -> { data }  (merged copy)
// In production it also serves the built website from ../dist.
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { mergeData } from "../src/lib/merge.js";

const MAX_BODY = 2 * 1024 * 1024;
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_ITEMS = 20000;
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
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");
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
  const out = { ...base, kind: it.kind === "task" ? "task" : "event", title: str(it.title, 300), uses: num(it.uses), lastUsed: num(it.lastUsed) };
  if (TIME_RE.test(it.start) && TIME_RE.test(it.end)) {
    out.start = it.start;
    out.end = it.end;
  }
  return out;
}

function cleanData(d) {
  const list = (kind) =>
    (Array.isArray(d?.[kind]) ? d[kind] : [])
      .slice(0, MAX_ITEMS)
      .map((it) => cleanItem(kind, it))
      .filter(Boolean);
  let settings = null;
  if (d?.settings && typeof d.settings === "object") {
    settings = {};
    for (const [k, type] of Object.entries(SETTING_TYPES)) {
      if (typeof d.settings[k] === type) settings[k] = d.settings[k];
    }
  }
  return { events: list("events"), tasks: list("tasks"), suggestions: list("suggestions"), settings, settingsUpdatedAt: num(d?.settingsUpdatedAt) };
}

/* ---------- the app ---------- */

export function createApp({ dataFile, staticDir, corsOrigin = "", trustProxy = false } = {}) {
  let db = { users: {}, sessions: {} };
  try {
    const saved = JSON.parse(fs.readFileSync(dataFile, "utf8"));
    db = { users: saved.users || {}, sessions: saved.sessions || {} };
  } catch {
    /* first run */
  }

  let saveTimer = null;
  const saveNow = () => {
    if (!dataFile) return;
    fs.mkdirSync(path.dirname(dataFile), { recursive: true });
    const tmp = `${dataFile}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db));
    fs.renameSync(tmp, dataFile);
  };
  const scheduleSave = () => {
    if (saveTimer) return;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      saveNow();
    }, 150);
    saveTimer.unref?.();
  };

  // 10 sign-in / sign-up attempts per 10 minutes for each address
  const attempts = new Map();
  const limited = (ip) => {
    const now = Date.now();
    const list = (attempts.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
    list.push(now);
    attempts.set(ip, list);
    return list.length > 10;
  };

  const origins = corsOrigin.split(",").map((s) => s.trim()).filter(Boolean);

  function send(res, status, body) {
    res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
    res.end(JSON.stringify(body));
  }
  const fail = (res, status, error) => send(res, status, { error });

  function readBody(req) {
    return new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];
      req.on("data", (c) => {
        size += c.length;
        if (size > MAX_BODY) {
          reject(Object.assign(new Error("too big"), { status: 413 }));
          req.destroy();
        } else chunks.push(c);
      });
      req.on("end", () => {
        try {
          resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {});
        } catch {
          reject(Object.assign(new Error("bad json"), { status: 400 }));
        }
      });
      req.on("error", reject);
    });
  }

  function newSession(userKey) {
    const now = Date.now();
    for (const [h, s] of Object.entries(db.sessions)) if (s.expires < now) delete db.sessions[h];
    const token = crypto.randomBytes(32).toString("hex");
    db.sessions[sha256(token)] = { user: userKey, expires: now + SESSION_MS };
    return token;
  }

  function authUser(req) {
    const m = /^Bearer (\S+)$/.exec(req.headers.authorization || "");
    if (!m) return null;
    const s = db.sessions[sha256(m[1])];
    if (!s || s.expires < Date.now() || !db.users[s.user]) return null;
    return { key: s.user, user: db.users[s.user], hash: sha256(m[1]) };
  }

  async function handleApi(req, res, pathname) {
    const ip = (trustProxy && String(req.headers["x-forwarded-for"] || "").split(",")[0].trim()) || req.socket.remoteAddress || "?";

    if (req.method === "GET" && pathname === "/api/health") return send(res, 200, { ok: true });

    if (req.method === "POST" && (pathname === "/api/register" || pathname === "/api/login")) {
      if (limited(ip)) return fail(res, 429, "tooMany");
      const body = await readBody(req);
      const password = typeof body.password === "string" ? body.password : "";
      const name = typeof body.username === "string" ? body.username.normalize("NFC").trim() : "";
      const key = name.toLowerCase();

      if (pathname === "/api/register") {
        if (name.length < 3) return fail(res, 400, "usernameShort");
        if (name.length > 32) return fail(res, 400, "usernameLong");
        if (/\s/.test(name)) return fail(res, 400, "usernameSpaces");
        if (password.length < 6 || password.length > 200) return fail(res, 400, "passwordShort");
        if (db.users[key]) return fail(res, 409, "usernameTaken");
        const salt = crypto.randomBytes(16).toString("hex");
        db.users[key] = { name, salt, hash: await hashPassword(password, salt), createdAt: Date.now(), data: cleanData({}) };
      } else {
        const u = db.users[key];
        // always do the same work, so timing doesn't reveal which usernames exist
        const hash = await hashPassword(password.slice(0, 200), u ? u.salt : "0".repeat(32));
        if (!u || !safeEqual(hash, u.hash)) return fail(res, 401, "wrongLogin");
      }
      const token = newSession(key);
      scheduleSave();
      return send(res, 200, { token, user: { key, name: db.users[key].name } });
    }

    const auth = authUser(req);
    if (!auth) return fail(res, 401, "unauthorized");

    if (req.method === "GET" && pathname === "/api/me") return send(res, 200, { user: { key: auth.key, name: auth.user.name } });
    if (req.method === "POST" && pathname === "/api/logout") {
      delete db.sessions[auth.hash];
      scheduleSave();
      return send(res, 200, { ok: true });
    }
    if (req.method === "POST" && pathname === "/api/sync") {
      const body = await readBody(req);
      auth.user.data = mergeData(auth.user.data, cleanData(body.data));
      scheduleSave();
      return send(res, 200, { data: auth.user.data, serverTime: Date.now() });
    }
    return fail(res, 404, "notFound");
  }

  function serveStatic(req, res, pathname) {
    const root = staticDir && fs.existsSync(path.join(staticDir, "index.html")) ? path.resolve(staticDir) : null;
    if (!root) return fail(res, 404, "notFound");
    let file = path.join(root, path.normalize(decodeURIComponent(pathname)));
    if (!file.startsWith(root)) return fail(res, 403, "forbidden");
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, "index.html");
    const ext = path.extname(file);
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Cache-Control": file.includes(`${path.sep}assets${path.sep}`) ? "public, max-age=31536000, immutable" : "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    fs.createReadStream(file).pipe(res);
  }

  const server = http.createServer(async (req, res) => {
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
      if (pathname.startsWith("/api/")) return await handleApi(req, res, pathname);
      return serveStatic(req, res, pathname);
    } catch (err) {
      if (!res.headersSent) fail(res, err.status || 500, err.status === 413 ? "tooBig" : err.status === 400 ? "badRequest" : "server");
      else res.end();
    }
  });
  server.flush = () => {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = null;
    saveNow();
  };
  return server;
}

// Where accounts and data are kept. Two choices with the same interface:
//  - file store:  a JSON file, for your own computer (npm run dev / npm start)
//  - redis store: Upstash Redis over HTTPS, for Vercel (no files, no always-on server)
import fs from "node:fs";
import path from "node:path";

const durable = (k) => /^(user|data|sess|push|set):/.test(k);

export function createFileStore(file) {
  const map = new Map(); // key -> { v, exp }  (exp 0 = never)
  try {
    const saved = JSON.parse(fs.readFileSync(file, "utf8"));
    if (saved.users) {
      // database written by the first version of the server
      for (const [k, u] of Object.entries(saved.users)) {
        map.set(`user:${k}`, { v: JSON.stringify({ name: u.name, salt: u.salt, hash: u.hash, createdAt: u.createdAt }), exp: 0 });
        if (u.data) map.set(`data:${k}`, { v: JSON.stringify(u.data), exp: 0 });
      }
      for (const [h, s] of Object.entries(saved.sessions || {})) map.set(`sess:${h}`, { v: s.user, exp: s.expires });
    } else {
      for (const [k, e] of Object.entries(saved.entries || {})) map.set(k, e);
    }
  } catch {
    /* first run */
  }

  const alive = (k) => {
    const e = map.get(k);
    if (!e) return null;
    if (e.exp && e.exp < Date.now()) {
      map.delete(k);
      return null;
    }
    return e;
  };

  let timer = null;
  const saveNow = () => {
    if (!file) return;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const entries = {};
    for (const [k, e] of map) if (durable(k) && (!e.exp || e.exp > Date.now())) entries[k] = e;
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ entries }));
    fs.renameSync(tmp, file);
  };
  const persist = (k) => {
    if (!durable(k) || timer) return;
    timer = setTimeout(() => {
      timer = null;
      saveNow();
    }, 150);
    timer.unref?.();
  };

  return {
    async get(k) {
      return alive(k)?.v ?? null;
    },
    async set(k, v, { ex, px, nx } = {}) {
      if (nx && alive(k)) return false;
      const ms = px ?? (ex ? ex * 1000 : 0);
      map.set(k, { v: String(v), exp: ms ? Date.now() + ms : 0 });
      persist(k);
      return true;
    },
    async del(k) {
      map.delete(k);
      persist(k);
    },
    async incr(k, windowSec) {
      const e = alive(k);
      const n = (e ? Number(e.v) : 0) + 1;
      map.set(k, { v: String(n), exp: e ? e.exp : Date.now() + windowSec * 1000 });
      return n;
    },
    // small sets (the list of users that have push subscriptions)
    async sadd(k, m) {
      const list = JSON.parse(alive(k)?.v || "[]");
      if (!list.includes(m)) {
        map.set(k, { v: JSON.stringify([...list, m]), exp: 0 });
        persist(k);
      }
    },
    async srem(k, m) {
      const list = JSON.parse(alive(k)?.v || "[]");
      map.set(k, { v: JSON.stringify(list.filter((x) => x !== m)), exp: 0 });
      persist(k);
    },
    async smembers(k) {
      return JSON.parse(alive(k)?.v || "[]");
    },
    flush() {
      if (timer) clearTimeout(timer);
      timer = null;
      saveNow();
    },
  };
}

// Upstash Redis through its REST API (plain fetch, nothing to install)
export function createRedisStore(url, token) {
  const call = async (...cmd) => {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(cmd.map(String)),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || json?.error) throw new Error(`database: ${json?.error || res.status}`);
    return json.result;
  };
  return {
    get: (k) => call("GET", k),
    async set(k, v, { ex, px, nx } = {}) {
      const args = ["SET", k, v];
      if (ex) args.push("EX", ex);
      if (px) args.push("PX", px);
      if (nx) args.push("NX");
      return (await call(...args)) === "OK";
    },
    del: (k) => call("DEL", k),
    sadd: (k, m) => call("SADD", k, m),
    srem: (k, m) => call("SREM", k, m),
    smembers: async (k) => (await call("SMEMBERS", k)) || [],
    async incr(k, windowSec) {
      const n = await call("INCR", k);
      if (n === 1) await call("EXPIRE", k, windowSec);
      return n;
    },
  };
}

// Vercel's Upstash integration names the variables KV_REST_API_*; Upstash itself uses UPSTASH_REDIS_REST_*.
// Without a database: a file on your own computer, but never on Vercel (its disk is read-only).
export function storeFromEnv({ dataFile, allowFile = true } = {}) {
  const env = process.env;
  const url = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN;
  if (url && token) return createRedisStore(url, token);
  return allowFile && dataFile ? createFileStore(dataFile) : null;
}

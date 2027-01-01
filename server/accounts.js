// Accounts: names, e-mail addresses, profiles, pictures, roles and the admin panel.
//
// The ID of a user is the key in `user:<id>` (the lower-case name they registered with).
// It NEVER changes: all their data hangs on it. Everything here only ADDS to old accounts.
//   user:<id>      { name, salt, hash, createdAt, email?, role?, status?, denied?, profile?, avatar? }
//   alias:<name>   the id of a user who changed their name
//   mail:<email>   the id of the user with this address (makes addresses unique)
//   set:names      "<current name> <id>" of everyone, for searching
//   pic:<random>   a profile picture
//   audit:log      what administrators changed
import crypto from "node:crypto";
import { apiError, cleanText, limit, parse, withLock } from "./util.js";

export const PERMISSIONS = ["friends", "share"];
const EMAIL_RE = /^[^\s@<>"(),;:\\]+@[^\s@<>"(),;:\\]+\.[^\s@<>"(),;:\\.]{2,}$/;
const MAX_PICTURE = 300 * 1024;
const PAGE = 50;

export const hashPassword = (password, salt) =>
  new Promise((resolve, reject) =>
    crypto.scrypt(password, salt, 64, (err, key) => (err ? reject(err) : resolve(key.toString("hex")))),
  );
export const safeEqual = (a, b) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

export const loadUser = async (store, id) => parse(await store.get(`user:${id}`));
export async function loadUsers(store, ids) {
  const list = [...ids];
  const raw = list.length ? await store.mget(list.map((id) => `user:${id}`)) : [];
  return new Map(list.map((id, i) => [id, parse(raw[i])]).filter(([, u]) => u));
}

export const isActive = (u) => u?.status !== "disabled";
export const roleOf = (id, u, admins) => (admins.has(id) || u.role === "admin" ? "admin" : "user");

/* ---------- names and addresses ---------- */

const normalName = (v) => (typeof v === "string" ? v.normalize("NFC").trim() : "");
function checkName(name) {
  if (name.length < 3) throw apiError(400, "usernameShort");
  if (name.length > 32) throw apiError(400, "usernameLong");
  if (/\s/.test(name)) throw apiError(400, "usernameSpaces");
  // "@" would make a name look like somebody's e-mail address at login
  if (/[@\p{Cc}]/u.test(name)) throw apiError(400, "usernameChars");
}
function checkEmail(v) {
  const email = typeof v === "string" ? v.trim().toLowerCase() : "";
  if (!email) throw apiError(400, "emailRequired");
  if (email.length > 254 || !EMAIL_RE.test(email)) throw apiError(400, "emailInvalid");
  return email;
}

// what was typed at login (a name or an e-mail address) -> the id, or null
export async function findUserId(store, typed) {
  const name = normalName(typed).toLowerCase();
  if (!name) return null;
  const alias = await store.get(`alias:${name}`);
  if (alias) return alias;
  if (await store.get(`user:${name}`)) return name;
  return store.get(`mail:${name}`);
}

const indexEntry = (name, id) => `${name.toLowerCase()} ${id}`;

// Accounts from before the search index are added to it once. Nothing else is touched.
export async function ensureIndex(store, { force = false } = {}) {
  if (!force && (await store.get("meta:names"))) return 0;
  const ids = (await store.keys("user:")).map((k) => k.slice(5));
  let added = 0;
  for (let i = 0; i < ids.length; i += 100) {
    const users = await loadUsers(store, ids.slice(i, i + 100));
    const entries = [...users].map(([id, u]) => indexEntry(u.name, id));
    if (entries.length) await store.sadd("set:names", ...entries);
    added += entries.length;
  }
  await store.set("meta:names", String(Date.now()));
  return added;
}

// -> [{ name, id }] of everyone, sorted by name
export async function allNames(store) {
  await ensureIndex(store);
  return (await store.smembers("set:names"))
    .map((m) => ({ name: m.slice(0, m.indexOf(" ")), id: m.slice(m.indexOf(" ") + 1) }))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

export async function register(store, body) {
  await ensureIndex(store);
  const name = normalName(body.username);
  const password = typeof body.password === "string" ? body.password : "";
  checkName(name);
  const email = checkEmail(body.email);
  if (password.length < 6 || password.length > 200) throw apiError(400, "passwordShort");
  const id = name.toLowerCase();
  const salt = crypto.randomBytes(16).toString("hex");
  const user = { name, salt, hash: await hashPassword(password, salt), createdAt: Date.now(), email };

  await withLock(store, `name:${id}`, async () => {
    if ((await store.get(`alias:${id}`)) || (await store.get(`user:${id}`))) throw apiError(409, "usernameTaken");
    if (!(await store.set(`mail:${email}`, id, { nx: true }))) throw apiError(409, "emailTaken");
    if (!(await store.set(`user:${id}`, JSON.stringify(user), { nx: true }))) {
      await store.del(`mail:${email}`);
      throw apiError(409, "usernameTaken");
    }
    await store.sadd("set:names", indexEntry(name, id));
  });
  return { id, user };
}

export async function login(store, body) {
  const password = typeof body.password === "string" ? body.password : "";
  const id = await findUserId(store, body.username);
  const user = id ? await loadUser(store, id) : null;
  // always do the same work, so timing doesn't reveal which usernames exist
  const hash = await hashPassword(password.slice(0, 200), user ? user.salt : "0".repeat(32));
  if (!user || !safeEqual(hash, user.hash)) throw apiError(401, "wrongLogin");
  if (!isActive(user)) throw apiError(403, "accountDisabled");
  return { id, user };
}

/* ---------- what may be shown to whom ---------- */

// about yourself: kept in the browser, so no e-mail address here
export const selfView = (id, u, admins) => ({ key: id, name: u.name, role: roleOf(id, u, admins), avatar: u.avatar || null });

// about somebody else. Friends also see the full name and the bio; the address is never shown
export const personView = (id, u, friend = false) => ({
  key: id,
  name: u ? u.name : id,
  avatar: u?.avatar || null,
  ...(friend && u ? { fullName: u.profile?.fullName || "", bio: u.profile?.bio || "" } : {}),
});

const profileView = (id, u, admins) => ({
  ...selfView(id, u, admins),
  email: u.email || "",
  createdAt: u.createdAt || null,
  denied: u.denied || [],
  fullName: u.profile?.fullName || "",
  location: u.profile?.location || "",
  birthday: u.profile?.birthday || "",
  bio: u.profile?.bio || "",
});

const adminView = (id, u, admins) => ({
  ...selfView(id, u, admins),
  email: u.email || "",
  createdAt: u.createdAt || null,
  status: isActive(u) ? "active" : "disabled",
  denied: u.denied || [],
  fixed: admins.has(id), // named in ADMIN_USERNAMES: can only be changed on the server
});

// changes one user record; the record is read again inside the lock, so nothing gets lost
const changeUser = (store, id, change) =>
  withLock(store, `account:${id}`, async () => {
    const u = await loadUser(store, id);
    if (!u) throw apiError(404, "notFound");
    const next = await change(u);
    if (next !== u) await store.set(`user:${id}`, JSON.stringify(next));
    return next;
  });

/* ---------- pictures ---------- */

// looks at the bytes, not at what the sender claims
function pictureType(b) {
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 12 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  return null;
}

function readPicture(image) {
  const m = typeof image === "string" ? /^data:image\/(?:png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(image) : null;
  if (!m) throw apiError(400, "pictureType");
  const bytes = Buffer.from(m[1], "base64");
  if (bytes.length > MAX_PICTURE) throw apiError(413, "pictureSize");
  const type = pictureType(bytes);
  if (!type) throw apiError(400, "pictureType");
  return { type, data: bytes.toString("base64") };
}

// An <img> can't send a login, so a picture has an address nobody can guess instead.
export async function servePicture(store, res, id) {
  const pic = /^[0-9a-f]{32}$/.test(id || "") ? parse(await store.get(`pic:${id}`)) : null;
  if (!pic) throw apiError(404, "notFound");
  res.writeHead(200, {
    "Content-Type": pic.type,
    "Cache-Control": "private, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
  });
  res.end(Buffer.from(pic.data, "base64"));
}

/* ---------- administrators ---------- */

const requireAdmin = (ctx) => {
  if (roleOf(ctx.id, ctx.user, ctx.admins) !== "admin") throw apiError(403, "forbidden");
};

async function audit(store, entry) {
  const log = parse(await store.get("audit:log")) || [];
  await store.set("audit:log", JSON.stringify([{ at: Date.now(), ...entry }, ...log].slice(0, 500)));
}

/* ---------- the addresses: "METHOD /path" -> async (ctx) => answer ---------- */
// ctx: { store, admins, id, user, query, body() }. `id` comes from the login, never from the request.

export const accountRoutes = {
  "GET /api/me": async ({ id, user, admins }) => ({ user: selfView(id, user, admins) }),
  "GET /api/profile": async ({ id, user, admins }) => ({ profile: profileView(id, user, admins) }),

  "POST /api/profile": async ({ store, id, admins, body }) => {
    const b = await body();
    const birthday = typeof b.birthday === "string" ? b.birthday : "";
    if (birthday && (!/^\d{4}-\d{2}-\d{2}$/.test(birthday) || Number.isNaN(Date.parse(birthday)) || Date.parse(birthday) > Date.now())) throw apiError(400, "birthdayInvalid");
    const profile = { fullName: cleanText(b.fullName, 80).replace(/\n/g, " "), location: cleanText(b.location, 80).replace(/\n/g, " "), birthday, bio: cleanText(b.bio, 500) };
    const u = await changeUser(store, id, (cur) => ({ ...cur, profile }));
    return { profile: profileView(id, u, admins) };
  },

  // a new name; the id (and everything that belongs to it) stays the same
  "POST /api/profile-username": async ({ store, id, admins, body }) => {
    const name = normalName((await body()).username);
    checkName(name);
    const lower = name.toLowerCase();
    await limit(store, `rename:${id}`, 10, 3600);
    const u = await withLock(store, `name:${lower}`, () =>
      changeUser(store, id, async (cur) => {
        const old = cur.name.toLowerCase();
        if (lower !== old) {
          // your first name always stays yours (it is your id), so you can go back to it
          if (lower !== id) {
            if (await store.get(`user:${lower}`)) throw apiError(409, "usernameTaken");
            if (!(await store.set(`alias:${lower}`, id, { nx: true })) && (await store.get(`alias:${lower}`)) !== id) throw apiError(409, "usernameTaken");
          }
          await store.sadd("set:names", indexEntry(name, id));
          await store.srem("set:names", indexEntry(old, id));
          if (old !== id) await store.del(`alias:${old}`);
        }
        return { ...cur, name };
      }),
    );
    return { profile: profileView(id, u, admins) };
  },

  // Adds an e-mail address to the account you are logged in to (also to accounts made before
  // addresses existed). Only the field `email` of the same record changes.
  "POST /api/profile-email": async ({ store, id, admins, body }) => {
    const b = await body();
    const email = checkEmail(b.email);
    await limit(store, `email:${id}`, 10, 600);
    const u = await changeUser(store, id, async (cur) => {
      const hash = await hashPassword(String(b.password ?? "").slice(0, 200), cur.salt);
      if (!safeEqual(hash, cur.hash)) throw apiError(403, "wrongPassword");
      if (cur.email === email) return cur;
      if (!(await store.set(`mail:${email}`, id, { nx: true })) && (await store.get(`mail:${email}`)) !== id) throw apiError(409, "emailTaken");
      const next = { ...cur, email };
      await store.set(`user:${id}`, JSON.stringify(next));
      if (cur.email) await store.del(`mail:${cur.email}`);
      return next;
    });
    return { profile: profileView(id, u, admins) };
  },

  // { image: "data:image/..." } sets a picture, { image: null } removes it
  "POST /api/avatar": async ({ store, id, admins, body }) => {
    const { image } = await body();
    await limit(store, `pic:${id}`, 20, 600);
    let avatar = null;
    if (image !== null) {
      const pic = readPicture(image);
      avatar = crypto.randomBytes(16).toString("hex");
      await store.set(`pic:${avatar}`, JSON.stringify(pic));
    }
    let old = null;
    const u = await changeUser(store, id, (cur) => {
      old = cur.avatar;
      return { ...cur, avatar };
    });
    if (old) await store.del(`pic:${old}`);
    return { profile: profileView(id, u, admins) };
  },

  "GET /api/admin-users": async (ctx) => {
    requireAdmin(ctx);
    const { store, admins, query } = ctx;
    const q = (query.get("q") || "").trim().toLowerCase();
    const from = Math.max(0, Math.floor(Number(query.get("from"))) || 0);
    let names = await allNames(store);
    let users = null;
    if (q) {
      users = new Map();
      for (let i = 0; i < names.length; i += 200) {
        for (const [id, u] of await loadUsers(store, names.slice(i, i + 200).map((n) => n.id))) users.set(id, u);
      }
      names = names.filter((n) => n.name.includes(q) || users.get(n.id)?.email?.includes(q));
    }
    const page = names.slice(from, from + PAGE).map((n) => n.id);
    users ||= await loadUsers(store, page);
    return { total: names.length, from, pageSize: PAGE, users: page.filter((id) => users.has(id)).map((id) => adminView(id, users.get(id), admins)) };
  },

  // one user: numbers only, never what they wrote
  "GET /api/admin-user": async (ctx) => {
    requireAdmin(ctx);
    const { store, admins, query } = ctx;
    const id = query.get("key") || "";
    const u = await loadUser(store, id);
    if (!u) throw apiError(404, "notFound");
    const data = parse(await store.get(`data:${id}`)) || {};
    const count = (k) => (data[k] || []).filter((x) => !x.deleted).length;
    return {
      user: adminView(id, u, admins),
      self: id === ctx.id,
      counts: { events: count("events"), tasks: count("tasks"), runs: count("runs"), friends: (await store.smembers(`set:friends:${id}`)).length },
    };
  },

  "POST /api/admin-update": async (ctx) => {
    requireAdmin(ctx);
    const { store, admins, id: me } = ctx;
    const b = await ctx.body();
    const id = typeof b.key === "string" ? b.key : "";
    if (b.role !== undefined && !["user", "admin"].includes(b.role)) throw apiError(400, "badRequest");
    if (b.status !== undefined && !["active", "disabled"].includes(b.status)) throw apiError(400, "badRequest");
    if (b.denied !== undefined && !(Array.isArray(b.denied) && b.denied.every((p) => PERMISSIONS.includes(p)))) throw apiError(400, "badRequest");

    // One change at a time. Nobody can take away their OWN rights, and you must still be an
    // administrator at this very moment, so at least one active administrator always remains.
    return withLock(store, "admin", async () => {
      const actor = await loadUser(store, me);
      if (!actor || !isActive(actor) || roleOf(me, actor, admins) !== "admin") throw apiError(403, "forbidden");
      const changes = [];
      const next = await changeUser(store, id, (cur) => {
        const before = adminView(id, cur, admins);
        const role = b.role ?? before.role;
        const status = b.status ?? before.status;
        const denied = b.denied ? [...new Set(b.denied)].sort() : before.denied;
        if (id === me && (role !== "admin" || status !== "active")) throw apiError(400, "selfAdmin");
        if (before.fixed && (role !== "admin" || status !== "active")) throw apiError(400, "fixedAdmin");
        if (role !== before.role) changes.push({ what: "role", from: before.role, to: role });
        if (status !== before.status) changes.push({ what: "status", from: before.status, to: status });
        if (denied.join() !== [...before.denied].sort().join()) changes.push({ what: "denied", from: before.denied.join(", "), to: denied.join(", ") });
        if (!changes.length) return cur;
        return { ...cur, role: before.fixed ? cur.role : role, status, denied };
      });
      for (const c of changes) await audit(store, { by: me, byName: actor.name, user: id, userName: next.name, ...c });
      return { user: adminView(id, next, admins) };
    });
  },

  "GET /api/admin-audit": async (ctx) => {
    requireAdmin(ctx);
    return { log: (parse(await ctx.store.get("audit:log")) || []).slice(0, 100) };
  },
};

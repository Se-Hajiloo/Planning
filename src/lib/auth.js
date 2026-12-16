import { defaultSettings } from "./defaults.js";
import { readJSON, uid, writeJSON } from "./storage.js";
import { todayStr } from "./time.js";

const USERS_KEY = "planning-users";
const SESSION_KEY = "planning-session";
const LEGACY_KEY = "planning-data"; // the old single-user list of plans

export const dataKey = (userKey) => `planning-data:${userKey}`;

async function hashPassword(password, salt) {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const enc = new TextEncoder();
    const material = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: enc.encode(salt), iterations: 100000, hash: "SHA-256" },
      material,
      256,
    );
    return btoa(String.fromCharCode(...new Uint8Array(bits)));
  }
  // Very old / non-secure contexts have no crypto.subtle: weaker fallback
  return "plain:" + btoa(encodeURIComponent(salt + password));
}

// Plans saved by the old single-user version become the first account's data
function importLegacy(userKey) {
  const legacy = readJSON(LEGACY_KEY, null);
  if (!Array.isArray(legacy) || legacy.length === 0) return;
  const date = todayStr();
  const events = [];
  const tasks = [];
  legacy.forEach((p) => {
    if (!p || !p.title) return;
    if (p.startTime && p.endTime) {
      events.push({ id: p.id || uid(), title: p.title, date, start: p.startTime, end: p.endTime, done: !!p.done });
    } else {
      tasks.push({ id: p.id || uid(), text: p.title, date, done: !!p.done, important: false });
    }
  });
  writeJSON(dataKey(userKey), { events, tasks, settings: defaultSettings });
  try {
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    /* ignore */
  }
}

export function getSessionUser() {
  try {
    const key = localStorage.getItem(SESSION_KEY);
    const users = readJSON(USERS_KEY, {});
    return key && users[key] ? { key, name: users[key].name } : null;
  } catch {
    return null;
  }
}

export function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

function setSession(key) {
  try {
    localStorage.setItem(SESSION_KEY, key);
  } catch {
    /* ignore */
  }
}

export async function registerUser(username, password) {
  const name = username.trim();
  const key = name.toLowerCase();
  if (name.length < 3) return { ok: false, error: "Username must be at least 3 characters." };
  if (/\s/.test(name)) return { ok: false, error: "Username cannot contain spaces." };
  if (password.length < 6) return { ok: false, error: "Password must be at least 6 characters." };

  const users = readJSON(USERS_KEY, {});
  if (users[key]) return { ok: false, error: "This username is already taken." };

  const salt = uid();
  const hash = await hashPassword(password, salt);
  const isFirst = Object.keys(users).length === 0;
  users[key] = { name, salt, hash, createdAt: Date.now() };
  writeJSON(USERS_KEY, users);
  if (isFirst) importLegacy(key);
  setSession(key);
  return { ok: true, user: { key, name } };
}

export async function loginUser(username, password) {
  const key = username.trim().toLowerCase();
  const users = readJSON(USERS_KEY, {});
  const u = users[key];
  const wrong = { ok: false, error: "Wrong username or password." };
  if (!u) return wrong;
  const hash = await hashPassword(password, u.salt);
  if (hash !== u.hash) return wrong;
  setSession(key);
  return { ok: true, user: { key, name: u.name } };
}

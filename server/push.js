// Web Push: notifications that arrive even when Planning is closed or you are in
// another app. A scheduler (runTick) looks at every subscribed user's data and sends
// the alarms that are due: before / start / end of events, and the end of an event
// or of a break inside a session ("run").
//   - on your own computer / a Node host it runs by itself every 30 seconds (server/index.js)
//   - on Vercel something has to call  /api/push/tick?key=CRON_SECRET  every minute
import { defaultSettings } from "../src/lib/defaults.js";
import { toMin } from "../src/lib/time.js";

const pad = (n) => String(n).padStart(2, "0");

/* ---------- time zones: "10:00 on 2026-12-24 in Asia/Tehran" -> a moment in time ---------- */

const formats = new Map();
export function safeTz(tz) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return "UTC";
  }
}
function parts(epoch, tz) {
  let f = formats.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    formats.set(tz, f);
  }
  const p = Object.fromEntries(f.formatToParts(new Date(epoch)).map((x) => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour % 24, mi: +p.minute, s: +p.second };
}
export function dateIn(epoch, tz) {
  const p = parts(epoch, tz);
  return `${p.y}-${pad(p.m)}-${pad(p.d)}`;
}
export function zonedEpoch(date, minutes, tz) {
  const [y, m, d] = date.split("-").map(Number);
  const wall = Date.UTC(y, m - 1, d, 0, minutes); // the clock reading, pretending it is UTC
  let guess = wall;
  for (let i = 0; i < 2; i++) {
    const p = parts(guess, tz);
    guess += wall - Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s);
  }
  return guess;
}

/* ---------- texts (the language of the device that subscribed) ---------- */

const MSG = {
  en: {
    before: (e, n) => ({ title: `Starting soon: ${e.title}`, body: `Starts in ${n} min (${e.start})` }),
    start: (e) => ({ title: `Time to start: ${e.title}`, body: `It's ${e.start}. Time to begin.` }),
    end: (e, s) => ({ title: `Time is up: ${e.title}`, body: s.autoBreaks && s.breakMinutes > 0 ? `Finished. Take a ${s.breakMinutes}-minute break.` : `Scheduled to end at ${e.end}.` }),
    eventEnd: (i, hasNext) => ({ title: `Event finished: ${i.title}`, body: hasNext ? "Time for your break." : "That was the last one. Your session is complete." }),
    breakEnd: (next) => ({ title: "Break is over", body: `Next: ${next.title}. Start it, or rest 5 more minutes.` }),
    test: { title: "Planning", body: "Notifications work on this device." },
  },
  fa: {
    before: (e, n) => ({ title: `به‌زودی شروع می‌شود: ${e.title}`, body: `${n} دقیقه‌ی دیگر شروع می‌شود (${e.start})` }),
    start: (e) => ({ title: `وقت شروع: ${e.title}`, body: `ساعت ${e.start} است. شروع کنید.` }),
    end: (e, s) => ({ title: `زمان تمام شد: ${e.title}`, body: s.autoBreaks && s.breakMinutes > 0 ? `تمام شد. ${s.breakMinutes} دقیقه استراحت کنید.` : `قرار بود ساعت ${e.end} تمام شود.` }),
    eventEnd: (i, hasNext) => ({ title: `رویداد تمام شد: ${i.title}`, body: hasNext ? "وقت استراحت است." : "این آخرین رویداد بود. جلسه‌ی شما تمام شد." }),
    breakEnd: (next) => ({ title: "استراحت تمام شد", body: `بعدی: ${next.title}. شروعش کنید یا ۵ دقیقه‌ی دیگر استراحت کنید.` }),
    test: { title: "برنامه‌ریزی", body: "اعلان‌ها روی این دستگاه کار می‌کنند." },
  },
};
export const textsFor = (lang) => MSG[lang] || MSG.en;

/* ---------- what is due right now ---------- */

// [{ key, url, make(texts) -> { title, body } }]. `key` is also the notification "tag",
// so the app (if open) and the push show ONE notification, not two.
export function dueNotifications(data, tz, now = Date.now(), windowMs = 150000) {
  const settings = { ...defaultSettings, ...(data.settings || {}) };
  const due = (at) => at <= now && now - at <= windowMs;
  const out = [];
  const runs = (data.runs || []).filter((r) => !r.deleted && r.status === "active");
  const inRun = new Set(runs.flatMap((r) => (r.items || []).map((i) => i.eventId)));
  const dates = new Set([dateIn(now, tz), dateIn(now + 24 * 3600 * 1000, tz)]); // today, and tomorrow (a reminder just after midnight)

  for (const ev of data.events || []) {
    if (ev.deleted || ev.done || !dates.has(ev.date) || inRun.has(ev.id)) continue; // events in a running session are handled by the session
    const start = zonedEpoch(ev.date, toMin(ev.start), tz);
    const end = zonedEpoch(ev.date, toMin(ev.end), tz);
    const remind = settings.remindBefore;
    if (settings.alarmStart && remind > 0 && now < start && due(start - remind * 60000)) {
      out.push({ key: `${ev.date}|${ev.id}|before`, make: (t) => t.before(ev, Math.max(1, Math.round((start - now) / 60000))) });
    }
    if (settings.alarmStart && due(start)) out.push({ key: `${ev.date}|${ev.id}|start`, make: (t) => t.start(ev) });
    if (settings.alarmEnd && due(end)) out.push({ key: `${ev.date}|${ev.id}|end`, make: (t) => t.end(ev, settings) });
  }

  for (const run of runs) {
    const ph = run.phase;
    if (!ph || run.pausedAt || !ph.endsAt || !due(ph.endsAt)) continue; // a paused session has no end
    const item = run.items?.[ph.index];
    if (!item) continue;
    if (ph.type === "event") {
      out.push({ key: `run|${run.id}|${ph.index}|event|${ph.endsAt}`, url: "/#/run", make: (t) => t.eventEnd(item, ph.index + 1 < run.items.length) });
    } else if (ph.type === "break") {
      out.push({ key: `run|${run.id}|${ph.index}|break|${ph.endsAt}`, url: "/#/run", make: (t) => t.breakEnd(item) });
    }
  }
  return out;
}

/* ---------- sending ---------- */

const bytes = (b64url) => Buffer.from(String(b64url).replace(/-/g, "+").replace(/_/g, "/"), "base64");

export function createPusher({ publicKey, privateKey, subject, send }) {
  // a wrong key is the most common mistake: say exactly what is wrong instead of failing later
  let problem = "";
  if (!publicKey || !privateKey) problem = "Both VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY are needed.";
  else if (bytes(publicKey).length !== 65 || bytes(publicKey)[0] !== 4) problem = "VAPID_PUBLIC_KEY is not a valid public key. Copy the whole 'Public Key' value from `npm run vapid`.";
  else if (bytes(privateKey).length !== 32) problem = "VAPID_PRIVATE_KEY is not a valid private key. Copy the whole 'Private Key' value from `npm run vapid`.";

  let ready = false;
  const real = async (subscription, payload) => {
    const mod = await import("web-push");
    const webpush = mod.default || mod;
    if (!ready) {
      webpush.setVapidDetails(subject, publicKey, privateKey);
      ready = true;
    }
    return webpush.sendNotification(subscription, JSON.stringify(payload), { TTL: 3600, urgency: "high" });
  };
  return { enabled: !problem, problem, publicKey, send: send || real };
}

// Reads the VAPID_* variables. Values pasted with spaces, line breaks or quotes are cleaned up,
// and an e-mail address without "mailto:" is accepted.
export function pusherFromEnv(env = process.env) {
  const clean = (v) => String(v ?? "").trim().replace(/^["']|["']$/g, "").replace(/\s+/g, "");
  const publicKey = clean(env.VAPID_PUBLIC_KEY);
  const privateKey = clean(env.VAPID_PRIVATE_KEY);
  if (!publicKey && !privateKey) return null;
  let subject = String(env.VAPID_SUBJECT ?? "").trim().replace(/^["']|["']$/g, "");
  if (!subject) subject = "mailto:admin@example.com";
  else if (/^[^@\s:]+@[^@\s]+$/.test(subject)) subject = `mailto:${subject}`;
  const pusher = createPusher({ publicKey, privateKey, subject });
  if (pusher.problem) console.warn("Push notifications are OFF:", pusher.problem);
  return pusher;
}

export async function readSubs(store, userKey) {
  const raw = await store.get(`push:${userKey}`);
  try {
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

// sends one notification to every device of a user; devices that unsubscribed are forgotten
export async function sendToUser(store, pusher, userKey, subs, make, extra = {}) {
  let sent = 0;
  let error = null; // the last reason a send failed (shown in the app's "Send a test")
  const dead = new Set();
  for (const sub of subs) {
    const { title, body } = make(textsFor(sub.lang));
    try {
      await pusher.send(sub.subscription, { title, body, tag: extra.tag, url: extra.url || "/" });
      sent++;
    } catch (err) {
      if (err?.statusCode === 404 || err?.statusCode === 410) dead.add(sub.endpoint);
      else error = `${err?.statusCode ? `${err.statusCode}: ` : ""}${String(err?.body || err?.message || err).slice(0, 200)}`;
    }
  }
  if (dead.size) {
    const left = subs.filter((s) => !dead.has(s.endpoint));
    if (left.length) await store.set(`push:${userKey}`, JSON.stringify(left));
    else {
      await store.del(`push:${userKey}`);
      await store.srem("set:push-users", userKey);
    }
  }
  return { sent, error };
}

export async function runTick({ store, pusher, now = Date.now() }) {
  if (!pusher?.enabled) return { users: 0, sent: 0 };
  let sent = 0;
  const users = await store.smembers("set:push-users");
  for (const key of users) {
    const subs = await readSubs(store, key);
    if (subs.length === 0) {
      await store.srem("set:push-users", key);
      continue;
    }
    const [raw, account] = await store.mget([`data:${key}`, `user:${key}`]);
    if (!raw || !account || JSON.parse(account).status === "disabled") continue;
    const data = JSON.parse(raw);
    for (const n of dueNotifications(data, safeTz(subs[0].tz), now)) {
      if (!(await store.set(`fired:${key}:${n.key}`, "1", { nx: true, ex: 172800 }))) continue; // already sent
      const r = await sendToUser(store, pusher, key, subs, n.make, { tag: n.key, url: n.url });
      sent += r.sent;
      if (r.error) console.warn("push failed:", r.error);
    }
  }
  return { users: users.length, sent };
}

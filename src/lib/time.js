export const MAX_MIN = 24 * 60 - 1;

export const pad = (n) => String(n).padStart(2, "0");

// "09:30" -> 570   (empty / invalid -> null)
export function toMin(t) {
  if (!t || !/^\d{1,2}:\d{2}$/.test(t)) return null;
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

// 570 -> "09:30"
export const fromMin = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;

// Date -> "2026-12-16" (local time)
export const todayStr = (d = new Date()) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const nowMin = (d = new Date()) => d.getHours() * 60 + d.getMinutes();

// a moment (ms) -> "09:30" on this device
export const hhmm = (ms) => {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return todayStr(new Date(y, m - 1, d + n));
}

export function formatDate(dateStr, lang = "en", withYear = false) {
  const [y, m, d] = dateStr.split("-").map(Number);
  // Persian uses the Persian (Jalali) calendar with Persian digits
  return new Date(y, m - 1, d).toLocaleDateString(lang === "fa" ? "fa-IR" : "en-GB", {
    ...(withYear ? { year: "numeric" } : { weekday: "long" }),
    day: "numeric",
    month: "long",
  });
}

// 90 -> "1h 30m"
export function durationLabel(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h && m) return `${h}h ${m}m`;
  return h ? `${h}h` : `${m}m`;
}

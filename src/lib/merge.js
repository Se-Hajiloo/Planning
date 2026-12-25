// Merging of two copies of a user's data (used by the app AND the server).
// Every event / task / suggestion has an id and an `updatedAt` time. When both
// copies have the same item, the newer one wins. A deleted item stays as a
// small tombstone ({ id, deleted: true, updatedAt }) so the deletion reaches
// the other devices too.

const DAY = 24 * 60 * 60 * 1000;
export const TOMBSTONE_TTL = 60 * DAY;

function mergeList(a = [], b = [], now) {
  const map = new Map();
  for (const item of [...a, ...b]) {
    if (!item || typeof item.id !== "string") continue;
    const cur = map.get(item.id);
    if (!cur || (item.updatedAt || 0) > (cur.updatedAt || 0)) map.set(item.id, item);
  }
  return [...map.values()]
    .filter((item) => !(item.deleted && now - (item.updatedAt || 0) > TOMBSTONE_TTL))
    .sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
}

export function mergeData(a, b, now = Date.now()) {
  const aTime = a?.settingsUpdatedAt || 0;
  const bTime = b?.settingsUpdatedAt || 0;
  const settings = (bTime > aTime ? b?.settings : a?.settings) ?? b?.settings ?? a?.settings ?? null;
  return {
    events: mergeList(a?.events, b?.events, now),
    tasks: mergeList(a?.tasks, b?.tasks, now),
    suggestions: mergeList(a?.suggestions, b?.suggestions, now),
    runs: mergeList(a?.runs, b?.runs, now),
    settings,
    settingsUpdatedAt: Math.max(aTime, bTime),
  };
}

// JSON with sorted keys, so two equal data sets always compare equal
export function stable(value) {
  return JSON.stringify(value, (key, val) =>
    val && typeof val === "object" && !Array.isArray(val)
      ? Object.fromEntries(Object.entries(val).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0)))
      : val,
  );
}

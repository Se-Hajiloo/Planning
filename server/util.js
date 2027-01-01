// Small helpers shared by the API modules.
import crypto from "node:crypto";

export const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const parse = (raw) => (raw ? JSON.parse(raw) : null);

// an error the client understands: shown as "err.<code>" in the app
export const apiError = (status, code) => Object.assign(new Error(code), { status, apiCode: code });

// control characters never belong in names, bios ...
export const cleanText = (v, max) =>
  typeof v === "string" ? v.normalize("NFC").replace(/[\p{Cc}]/gu, (c) => (c === "\n" ? c : "")).trim().slice(0, max) : "";

// runs fn while nobody else holds the same lock (there are no transactions in a key-value store)
export async function withLock(store, name, fn) {
  const key = `lock:${name}`;
  for (let i = 0; i < 50; i++) {
    if (await store.set(key, "1", { nx: true, px: 5000 })) {
      try {
        return await fn();
      } finally {
        await store.del(key);
      }
    }
    await sleep(60);
  }
  throw apiError(503, "busy");
}

export async function limit(store, name, max, seconds) {
  if ((await store.incr(`rl:${name}`, seconds)) > max) throw apiError(429, "tooMany");
}

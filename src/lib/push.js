// Background notifications (Web Push) from the browser's side:
// the service worker (public/sw.js) shows them, the server (server/push.js) sends them.
import { api } from "./api.js";

export const pushSupported = () =>
  typeof navigator !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

function keyBytes(base64url) {
  const padded = base64url + "=".repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export async function currentSubscription() {
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? reg.pushManager.getSubscription() : null;
}

// "off" | "on" | "blocked" | "unsupported" | "notConfigured" | "badKeys" | "noServer"
export async function pushStatus() {
  if (!pushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  try {
    await api("/api/push-key");
  } catch (e) {
    if (e.code === "pushNotConfigured") return "notConfigured";
    if (e.code === "pushBadKeys") return "badKeys";
    if (e.code === "noServer") return "noServer"; // the website has no /api at all
  }
  return (await currentSubscription()) && Notification.permission === "granted" ? "on" : "off";
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// an error with a code the Settings page can explain, and the browser's own words as `detail`
const problem = (code, e) =>
  Object.assign(new Error(code), {
    code,
    detail: e ? `${e.name || e.code || "Error"}: ${e.message || e.status || ""}${e.request ? ` (${e.request} → ${e.status || "no answer"})` : ""}`.trim() : "",
  });

const sameKey = (buffer, bytes) => {
  if (!buffer || buffer.byteLength !== bytes.length) return false;
  const a = new Uint8Array(buffer);
  return bytes.every((b, i) => a[i] === b);
};

const keyProblem = (e) => problem(["pushNotConfigured", "pushBadKeys"].includes(e.code) ? e.code : e.code === "network" ? "network" : "server", e);

// Turns background notifications on for THIS device. Every step that can fail says which one it was.
export async function enablePush(token, lang) {
  if ((await Notification.requestPermission()) !== "granted") throw problem("denied");

  let reg;
  try {
    // the service worker (public/sw.js) must be running: give it a few seconds
    reg = await Promise.race([navigator.serviceWorker.ready, wait(8000).then(() => Promise.reject(new Error("the service worker did not start")))]);
  } catch (e) {
    throw problem("swNotReady", e);
  }

  let publicKey;
  try {
    ({ publicKey } = await api("/api/push-key"));
  } catch (e) {
    throw keyProblem(e);
  }
  let key;
  try {
    key = keyBytes(publicKey);
  } catch (e) {
    throw problem("pushBadKeys", e);
  }

  let sub = await reg.pushManager.getSubscription();
  // a subscription made earlier with other keys can never work with these: replace it
  if (sub && !sameKey(sub.options?.applicationServerKey, key)) {
    await sub.unsubscribe().catch(() => {});
    sub = null;
  }
  if (!sub) {
    try {
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    } catch (e) {
      if (e.name === "NotAllowedError") throw problem("denied", e);
      throw problem("subscribeFailed", e);
    }
  }

  try {
    await api("/api/push-subscribe", { method: "POST", token, body: { subscription: sub.toJSON(), tz: timezone(), lang } });
  } catch (e) {
    throw keyProblem(e);
  }
}

export async function disablePush(token) {
  const sub = await currentSubscription();
  if (!sub) return;
  await api("/api/push-unsubscribe", { method: "POST", token, body: { endpoint: sub.endpoint } }).catch(() => {});
  await sub.unsubscribe();
}

// every time the app opens: tell the server this device still belongs to you
// (also keeps the time zone and language up to date)
export async function refreshPush(token, lang) {
  try {
    if (!pushSupported() || Notification.permission !== "granted") return;
    const sub = await currentSubscription();
    if (sub) await api("/api/push-subscribe", { method: "POST", token, body: { subscription: sub.toJSON(), tz: timezone(), lang } });
  } catch {
    /* offline or not configured: nothing to do */
  }
}

export const sendTestPush = (token) => api("/api/push-test", { method: "POST", token });

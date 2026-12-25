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

// "off" | "on" | "blocked" | "unsupported" | "notConfigured"
export async function pushStatus() {
  if (!pushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  try {
    await api("/api/push/key");
  } catch (e) {
    if (e.code === "pushNotConfigured") return "notConfigured";
  }
  return (await currentSubscription()) && Notification.permission === "granted" ? "on" : "off";
}

export async function enablePush(token, lang) {
  if ((await Notification.requestPermission()) !== "granted") throw Object.assign(new Error("denied"), { code: "denied" });
  const reg = await navigator.serviceWorker.ready;
  const { publicKey } = await api("/api/push/key");
  const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
  await api("/api/push/subscribe", { method: "POST", token, body: { subscription: sub.toJSON(), tz: timezone(), lang } });
}

export async function disablePush(token) {
  const sub = await currentSubscription();
  if (!sub) return;
  await api("/api/push/unsubscribe", { method: "POST", token, body: { endpoint: sub.endpoint } }).catch(() => {});
  await sub.unsubscribe();
}

// every time the app opens: tell the server this device still belongs to you
// (also keeps the time zone and language up to date)
export async function refreshPush(token, lang) {
  try {
    if (!pushSupported() || Notification.permission !== "granted") return;
    const sub = await currentSubscription();
    if (sub) await api("/api/push/subscribe", { method: "POST", token, body: { subscription: sub.toJSON(), tz: timezone(), lang } });
  } catch {
    /* offline or not configured: nothing to do */
  }
}

export const sendTestPush = (token) => api("/api/push/test", { method: "POST", token });

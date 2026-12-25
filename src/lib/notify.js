// A system notification. It goes through the service worker when there is one (that is
// the only way phones allow it), and falls back to a plain Notification.
export async function showLocalNotification({ title, body, tag, url = "/" }) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const base = import.meta.env.BASE_URL;
  const options = { body, tag, icon: `${base}icon-192.png`, badge: `${base}icon-192.png`, data: { url } };
  try {
    const reg = await navigator.serviceWorker?.getRegistration?.();
    if (reg?.showNotification) {
      await reg.showNotification(title, options);
      return;
    }
  } catch {
    /* fall back below */
  }
  try {
    new Notification(title, options);
  } catch {
    /* not allowed here */
  }
}

// Planning service worker: shows push notifications and opens the app when you tap one.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Planning", body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    (async () => {
      // when the app is open and visible it rings by itself: no second notification
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      if (windows.some((w) => w.visibilityState === "visible")) return;
      const icon = new URL("icon-192.png", self.registration.scope).href;
      await self.registration.showNotification(data.title || "Planning", {
        body: data.body || "",
        tag: data.tag, // the same tag replaces an earlier notification instead of stacking
        icon,
        badge: icon,
        data: { url: data.url || "/" },
      });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.registration.scope).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const w of windows) {
        if ("focus" in w) {
          await w.focus();
          try {
            await w.navigate(target);
          } catch {
            /* the open page stays as it is */
          }
          return;
        }
      }
      await self.clients.openWindow(target);
    })(),
  );
});

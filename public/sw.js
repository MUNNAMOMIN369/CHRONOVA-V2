/*
 * Chronova service worker.
 *
 * Does two things: opens the app offline, and handles the buttons on alarm
 * notifications. It does not schedule alarms. Browsers only wake a service
 * worker for events such as a push or a click, never at a chosen time.
 */
const CACHE = "chronova-v2";
const SHELL = ["/", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png", "/apple-touch-icon.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  // The page itself: always try for the newest version, fall back to the saved one.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE).then((cache) => cache.put("/", copy)));
          }
          return response;
        })
        .catch(() => caches.match("/")),
    );
    return;
  }

  event.respondWith(caches.match(request).then((saved) => saved ?? fetch(request)));
});

self.addEventListener("notificationclick", (event) => {
  const { action, notification } = event;
  const ringId = notification.data?.ringId;
  notification.close();

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (windows) => {
      if (ringId && (action === "snooze" || action === "dismiss")) {
        for (const client of windows) client.postMessage({ type: "chronova:alarm-action", action, ringId });
        return;
      }
      if (windows.length > 0) await windows[0].focus();
      else await self.clients.openWindow("/");
    }),
  );
});

const CACHE_NAME = "nicole-gift-v9";
const APP_FILES = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./config.js",
  "./prediction-engine.mjs",
  "./special-days.mjs",
  "./notes-engine.js",
  "./ai-notes.js",
  "./update-notice.js",
  "./notes.json",
  "./manifest.json",
  "./assets/rose-mark.svg",
  "./assets/favicon.svg",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/icon-maskable-512.png",
  "./assets/apple-touch-icon-180.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_FILES)));
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((names) => Promise.all(
    names.filter((name) => name.startsWith("nicole-gift-") && name !== CACHE_NAME).map((name) => caches.delete(name)),
  )).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  const notesUrl = new URL("./notes.json", self.registration.scope).href;
  if (url.href === notesUrl) {
    event.respondWith(fetch(request, { cache: "no-store" }).then(async (response) => {
      if (response.ok) {
        await (await caches.open(CACHE_NAME)).put(notesUrl, response.clone());
        return response;
      }
      return (await caches.match(notesUrl)) || response;
    }).catch(async () => (await caches.match(notesUrl)) || Response.error()));
    return;
  }
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy));
      }
      return response;
    }).catch(async () => (await caches.match("./index.html")) || Response.error()));
    return;
  }
  event.respondWith(caches.match(request).then((cached) => {
    if (cached) return cached;
    return fetch(request).then((response) => {
      if (response.ok && response.type === "basic") {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
      }
      return response;
    });
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
    const appClient = clients.find((client) => client.url.startsWith(self.registration.scope));
    if (appClient) return appClient.focus();
    return self.clients.openWindow(new URL("./", self.registration.scope).href);
  }));
});

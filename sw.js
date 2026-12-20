const CACHE = "stardust-pwa-v124";
const FILES = ["./", "./index.html", "./install.html", "./manifest.webmanifest", "./icon-192.webp", "./icon-512.webp", "./loading-screen.jpg", "./assets/mood-illustrations.svg", "./music-sync-policy.mjs", "./music-local-library.mjs", "./music-tab.mjs?v=113", "./thought-category-policy.mjs?v=114", "./stats-analytics.mjs?v=123", "./habit-weekly-rewards.js?v=124"];
self.addEventListener("install", event => { event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", event => { event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))); self.clients.claim(); });
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  if (event.request.mode === "navigate") {
    event.respondWith(fetch(event.request).then(response => {
      const copy = response.clone();
      caches.open(CACHE).then(cache => cache.put("./index.html", copy));
      return response;
    }).catch(() => caches.match("./index.html")));
    return;
  }
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request).then(response => {
    const copy = response.clone();
    caches.open(CACHE).then(cache => cache.put(event.request, copy));
    return response;
  }).catch(() => caches.match("./index.html"))));
});
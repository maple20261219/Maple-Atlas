/* Lightweight Service Worker for instant repeat loads & local caching of atlases/chunks */
const CACHE_NAME = "maple-atlas-20261222183921";
const CORE_SHELL = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./favicon.svg",
  "./data/index.json",
  "./data/atlas/mob_00.webp",
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_SHELL)).catch(() => {})
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith("maple-atlas-") && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const p = url.pathname;
  const isHeavyStatic =
    p.includes("/data/atlas/") ||
    p.includes("/data/worldmaps/") ||
    p.includes("/data/map_chunks/") ||
    p.includes("/data/quest_chunks/");

  if (isHeavyStatic) {
    // Cache-First for WebP sprite/minimap atlases & detail chunks
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(req).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((netRes) => {
            if (netRes && netRes.ok) {
              cache.put(req, netRes.clone()).catch(() => {});
            }
            return netRes;
          });
        })
      )
    );
    return;
  }

  // Stale-While-Revalidate for shell & index JSONs: instant open + background refresh
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(req).then((cached) => {
        const netFetch = fetch(req)
          .then((netRes) => {
            if (netRes && netRes.ok) {
              cache.put(req, netRes.clone()).catch(() => {});
            }
            return netRes;
          })
          .catch(() => cached);
        return cached || netFetch;
      })
    )
  );
});

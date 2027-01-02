/* Lightweight Service Worker for instant repeat loads & local caching of atlases/chunks */
const CACHE_NAME = "maple-atlas-20270102135458";
const CORE_SHELL = [
  "./favicon.svg",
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

function openCacheSafe() {
  try {
    return caches.open(CACHE_NAME).catch(() => null);
  } catch {
    return Promise.resolve(null);
  }
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Never serve cached or pollute cache for explicit cache-busting retry requests (?t=...)
  if (url.searchParams.has("t")) return;

  const p = url.pathname;
  const isHeavyStatic =
    p.includes("/data/atlas/") ||
    (p.includes("/data/worldmaps/") && p.endsWith(".webp")) ||
    p.includes("/data/map_chunks/") ||
    p.includes("/data/quest_chunks/");

  if (isHeavyStatic) {
    // Cache-First for heavy WebP sprite/minimap/worldmap images & detail chunks
    event.respondWith(
      openCacheSafe().then((cache) => {
        if (!cache) return fetch(req);
        return cache.match(req).then((cached) => {
          if (cached) return cached;
          return fetch(req)
            .then((netRes) => {
              if (netRes && netRes.status === 200) {
                cache.put(req, netRes.clone()).catch(() => {});
              }
              return netRes;
            })
            .catch(() => Response.error());
        });
      })
    );
    return;
  }

  // Network-First for HTML/JS/CSS/JSON indexes so updates appear immediately on refresh (cache fallback if offline)
  const isNav = req.mode === "navigate";
  const netFetch = () => (isNav ? fetch(req, { cache: "no-cache" }) : fetch(req));
  event.respondWith(
    openCacheSafe().then((cache) =>
      netFetch()
        .then((netRes) => {
          if (cache && netRes && netRes.status === 200) {
            cache.put(req, netRes.clone()).catch(() => {});
          }
          return netRes;
        })
        .catch(() => {
          if (!cache) return Response.error();
          return cache
            .match(req, isNav ? { ignoreSearch: true } : undefined)
            .then((cached) => cached || Response.error());
        })
    )
  );
});

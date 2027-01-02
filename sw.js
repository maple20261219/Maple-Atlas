/* Lightweight Service Worker for instant repeat loads & local caching of atlases/chunks */
const CACHE_NAME = "maple-atlas-20270102155103";
const CORE_SHELL = [
  "./favicon.svg",
];

function openCacheSafe() {
  try {
    if (typeof caches === "undefined") return Promise.resolve(null);
    return caches.open(CACHE_NAME).catch(() => null);
  } catch {
    return Promise.resolve(null);
  }
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    openCacheSafe().then((cache) => (cache ? cache.addAll(CORE_SHELL).catch(() => {}) : undefined))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    Promise.resolve()
      .then(() => {
        if (typeof caches === "undefined") return;
        return caches.keys().then((keys) =>
          Promise.all(
            keys
              .filter((k) => k.startsWith("maple-atlas-") && k !== CACHE_NAME)
              .map((k) => caches.delete(k).catch(() => false))
          )
        );
      })
      .catch(() => {})
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  if (req.cache === "only-if-cached" && req.mode !== "same-origin") return;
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
        return cache
          .match(req)
          .catch(() => null)
          .then((cached) => {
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
  const netFetch = () => (
    isNav
      ? fetch(new Request(req.url, { cache: "no-cache", credentials: "same-origin", redirect: "manual" }))
      : fetch(req)
  );
  const navShellKey = isNav ? new Request(new URL("./", self.location.href).href) : null;
  event.respondWith(
    openCacheSafe().then((cache) =>
      netFetch()
        .then((netRes) => {
          if (cache && netRes && netRes.status === 200 && !netRes.redirected && netRes.type === "basic") {
            if (isNav) {
              const ct = (netRes.headers.get("content-type") || "").toLowerCase();
              if (ct.includes("text/html")) {
                cache.put(navShellKey, netRes.clone()).catch(() => {});
              }
            } else {
              cache.put(req, netRes.clone()).catch(() => {});
            }
          }
          return netRes;
        })
        .catch(() => {
          if (!cache) return Response.error();
          if (isNav) {
            return cache
              .match(navShellKey)
              .then((c) => c || cache.match(req, { ignoreSearch: true }))
              .then((c) => c || cache.match(new URL("./index.html", self.location.href).href))
              .then((c) => c || Response.error())
              .catch(() => Response.error());
          }
          return cache
            .match(req)
            .then((cached) => cached || Response.error())
            .catch(() => Response.error());
        })
    )
  );
});

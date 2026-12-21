/*
 * ShopNear service worker (spec 007).
 *
 * What it caches: only things that are the same for everyone and never go stale:
 *   - the offline page and the app icons (on install)
 *   - content-hashed build files under /_next/static (scripts, styles, fonts), on first use
 *
 * What it never touches: /api/* (personal data, live offers), non-GET requests, other sites
 * (map tiles, Google Maps) and Next.js RSC/prefetch requests. Page HTML always comes from the
 * network; the cached offline page is shown only when the network fails.
 *
 * Bump VERSION when these rules or the pre-cached files change; old caches are deleted on activate.
 */
const VERSION = "v1";
const CACHE = `shopnear-static-${VERSION}`;
const OFFLINE_URL = "/offline";
const PRECACHE = [
  OFFLINE_URL,
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/maskable-512.png",
  "/icons/apple-touch-icon.png",
];

/** Store the offline page plus the scripts, styles and fonts it links, so it renders fully offline. */
async function precache() {
  const cache = await caches.open(CACHE);
  // `reload` skips the HTTP cache so the stored offline page is the current build's.
  await cache.addAll(PRECACHE.map((url) => new Request(url, { cache: "reload" })));
  const page = await cache.match(OFFLINE_URL);
  if (!page) return;
  const html = await page.text();
  const assets = [...new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) ?? [])];
  // Best effort: a missing chunk must not stop the worker from installing.
  await Promise.all(assets.map((asset) => cache.add(asset).catch(() => undefined)));
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("shopnear-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function isRscRequest(request, url) {
  return request.headers.get("RSC") === "1" || url.searchParams.has("_rsc");
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  if (isRscRequest(request, url)) return;

  // Pages: always the network; the offline page only when there is no connection.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => (await caches.match(OFFLINE_URL)) ?? Response.error()),
    );
    return;
  }

  // Hashed build files and icons: cache first, store on first use.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) cache.put(request, response.clone());
        return response;
      }),
    );
  }
});

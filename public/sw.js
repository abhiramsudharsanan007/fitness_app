// Service worker: lets the installed web app open without a connection and
// load instantly on later visits. Registered from app/+html.tsx in
// production builds only (never on the dev server, whose files change).
//
// - Pages: network first, so you always get the newest version when online;
//   the last copy is used when offline.
// - Built scripts are cache-first except for Metro's current route loaders.
//   Expo can rewrite their lazy bundle paths after generating their filenames.
// - Fonts, icons and images: shown from the cache, refreshed in the background.
// - API calls (/api/...) and other sites are never cached: your data and the
//   AI always come fresh from the server.
const VERSION = "v6";
const PAGES = `pages-${VERSION}`;
const STATIC = `static-${VERSION}`;
const ASSETS = `assets-${VERSION}`;

// The folder the app is served from: "/" on its own server, "/fitness_app/" on GitHub Pages.
const BASE = new URL("./", self.location).pathname;
const PRECACHE = ["", "manifest.webmanifest", "fonts/manrope-var-latin.woff2", "fonts/ionicons-subset.woff2", "icon-192.png"].map((p) => BASE + p);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(PAGES)
      .then((cache) => cache.addAll(PRECACHE.map((path) => new Request(path, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  const keep = new Set([PAGES, STATIC, ASSETS]);
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => /^(pages|static|assets)-v\d+$/.test(n) && !keep.has(n)).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (req.mode === "navigate") {
    event.respondWith(networkFirst(req, PAGES));
  } else if (url.pathname.startsWith(`${BASE}_expo/static/`) && /\/(?:entry|train|WorkoutGuide)-[\da-f]+\.js$/i.test(url.pathname)) {
    event.respondWith(networkFirst(req, STATIC));
  } else if (url.pathname.startsWith(`${BASE}_expo/static/`)) {
    event.respondWith(cacheFirst(req, STATIC));
  } else {
    event.respondWith(staleWhileRevalidate(req, ASSETS));
  }
});

async function networkFirst(req, bucket) {
  const cache = await caches.open(bucket);
  try {
    const res = await fetch(req, { cache: "reload" });
    if (bucket === STATIC && !isStaticAsset(res)) return (await cache.match(req)) || Response.error();
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    // Offline: this page as last seen, else the app's start page (the app
    // routes on the device, so any page can start from there).
    return (await cache.match(req)) || (bucket === PAGES && await cache.match(BASE)) || Response.error();
  }
}

async function cacheFirst(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req, { cache: "reload" });
  // A static host can return its HTML fallback when a bundle is missing.
  // Keeping that response under the bundle URL would break future visits.
  if (isStaticAsset(res)) cache.put(req, res.clone());
  return res;
}

function isStaticAsset(res) {
  return res.ok && !(res.headers.get("content-type") || "").includes("text/html");
}

async function staleWhileRevalidate(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  const fresh = fetch(req)
    .then((res) => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    })
    .catch(() => hit || Response.error());
  return hit || fresh;
}

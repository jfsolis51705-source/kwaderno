// Offline support: keep the app's own files on the device. Scans never go through here.
const CACHE = "kwscan-v240";
const FILES = ["./", "index.html", "styles.css", "app.js", "manifest.webmanifest", "vendor/zxing-library-0.21.3.min.js", "app/gs1/ph.json", "app/gs1/id.json",
  "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png"];

self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// network first for everything (so a new version shows right away), the saved copy only when offline
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  // app downloads (store, Demo, Super Admin APKs, desktop installers) go straight to the network, never through the offline copy:
  // only /apk/ was skipped before, so the Demo and Super Admin APKs were copied into the cache on the way and could fail on phones
  const path = new URL(req.url).pathname; if (/(^|\/)(apk|demo-apk|admin-apk)\/|\.(apk|exe|bat|sh)$|latest\.json$|update\.json$/.test(path)) return;
  // each page is saved under its own address (the Photo Finder must never replace the scanner's offline copy)
  e.respondWith(fetch(req).then((r) => { if (r.ok && !r.redirected) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return r; })
    .catch(() => caches.match(req, { ignoreSearch: req.mode === "navigate" }).then((hit) => hit || (req.mode === "navigate" ? caches.match("index.html") : undefined))));
});

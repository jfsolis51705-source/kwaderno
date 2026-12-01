/*
 * KWADERNO service worker — offline app shell.
 * - Static build assets: cache-first (they are content-hashed).
 * - Pages: network-first; on failure serve the last cached copy, else /offline.
 * - API calls are NEVER cached (offline writes go through the IndexedDB queue instead).
 */
const VERSION = "kw-v1";
// On-device AI library (smart mode), pinned version from the CDN: cache-first so it loads offline.
// Model weights are cached by the library itself in the browser's Cache Storage.
const AI_LIB_CACHE = "kw-ai-lib-v1";
const AI_LIB_PREFIX = "https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@";
const SHELL = ["/offline", "/manifest.webmanifest", "/icon.svg", "/icon-maskable.svg"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== AI_LIB_CACHE && !k.startsWith("webllm")).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (req.url.startsWith(AI_LIB_PREFIX)) {
    e.respondWith(
      caches.open(AI_LIB_CACHE).then((c) =>
        c.match(req).then((hit) => hit || fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; })),
      ),
    );
    return;
  }
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (url.pathname.startsWith("/_next/static/") || SHELL.includes(url.pathname)) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) caches.open(VERSION).then((c) => c.put(req, res.clone()));
            return res;
          }),
      ),
    );
    return;
  }

  if (req.mode === "navigate" || (req.headers.get("accept") || "").includes("text/x-component") || req.headers.has("rsc")) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          // Only cache successful, non-redirected app pages (never login responses with errors).
          if (res.ok && !res.redirected) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(async () => (await caches.match(req)) || (req.mode === "navigate" ? caches.match("/offline") : Response.error())),
    );
  }
});

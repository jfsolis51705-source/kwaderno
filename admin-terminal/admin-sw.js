// KELSON Super Admin terminal: keeps the terminal page so the installed app opens fast. Network first, so it is
// always the newest page when online. Only this folder's own files; sign-in and data calls are never cached.
const CACHE = "kw-admin-v13", SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("kw-admin-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith(new URL("./v1/", self.registration.scope).pathname)) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok && SHELL.some((p) => new URL(p, self.registration.scope).pathname === u.pathname)) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then((m) => m || caches.match("./index.html"))));
});

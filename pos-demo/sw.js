// KELSON offline edition: keep every file the app needs on the phone, so it opens with no signal.
const CACHE = "kelson-pos-demo-5a63225301";
const FILES = ["./", "index.html", "shim.js", "ai-bridge.js", "manifest.webmanifest", "seed.json", "edition.js", "ai/kelson-meaning.json", "ai/kelson-owner.json", "cdn/@tesseract.js-data/eng@1.0.0/4.0.0_best_int/eng.traineddata.gz", "cdn/@zxing/library@0.21.3/LICENSE", "cdn/@zxing/library@0.21.3/umd/index.min.js", "gs1/id.json", "gs1/ph-skus.json", "gs1/ph.json", "ocr/core/tesseract-core-lstm.wasm.js", "ocr/core/tesseract-core-simd-lstm.wasm.js", "ocr/tesseract.min.js", "ocr/worker.min.js", "tf/tf.min.js", "../icons/icon-192.png", "../icons/icon-512.png", "../icons/maskable-512.png", "../icons/apple-touch-icon.png"];
// install: every file fresh from the site (cache: "reload"), never the browser's web cache, so a new version never keeps old files
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("kelson-pos-demo-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const req = e.request; if (req.method !== "GET") return;
  const url = new URL(req.url), same = url.origin === location.origin, fonts = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!same && !fonts) return;
  if (/\/learn\//.test(url.pathname)) return; // KELSON's learning pack: always the newest from the site (the app keeps its own copy)
  // the phone's copy first (fast, offline), then refresh it in the background when online
  e.respondWith(caches.open(CACHE).then((c) => c.match(req, { ignoreSearch: req.mode === "navigate" }).then((hit) => {
    const net = fetch(req).then((r) => { if (r && (r.ok || r.type === "opaque")) c.put(req, r.clone()); return r; }).catch(() => hit || (req.mode === "navigate" ? c.match("index.html") : undefined));
    return hit || net;
  })));
});

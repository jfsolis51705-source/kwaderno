// KELSON handwriting study: read every sample with the app's own offline reader, the way Text Scan does
// (Tesseract.js from the app's ocr/ folder, grey contrast-stretched photo at the phone's size, page mode 6, stray lines joined).
// Usage: [PREP=old|floor|guard] NODE_PATH=$(npm root -g) node read_tesseract.js <app dir with ocr/ and cdn/npm/> <samples dir> <out.json> [photoMax]
const fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const [appDir, setDir, outFile, maxArg] = process.argv.slice(2);
const MAX = Number(maxArg || 1600); // a mid phone (DEV.photoMax: high 2200, mid 1600, light 1200)
const TYPES = { ".js": "text/javascript", ".wasm": "application/wasm", ".jpg": "image/jpeg", ".gz": "application/gzip", ".html": "text/html", ".json": "application/json" };
const PREP = process.env.PREP || "floor"; // "floor" is what Text Scan uses now
const PAGE = `<!doctype html><meta charset=utf-8><script src="/app/ocr/tesseract.min.js"></script><script>const PREP = ${JSON.stringify(PREP)};
// the same steps as the app (prepImage with bw=false, then joinStrayLines)
async function prep(url, max) { const bmp = await createImageBitmap(await (await fetch(url)).blob());
  const k = Math.min(2, max / Math.max(bmp.width, bmp.height)), W = Math.round(bmp.width * k), H = Math.round(bmp.height * k);
  const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(bmp, 0, 0, W, H);
  const im = x.getImageData(0, 0, W, H), d = im.data, g = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  const s = Float32Array.from(g).sort(), hi = s[Math.floor(g.length * 0.98)];
  // PREP=old: the stretch the app used before the study; PREP=floor: dark point at 0.5 %, never stretch less than 64 grey levels;
  // PREP=guard (tried, worse): the old stretch, unless it would stretch less than 64 grey levels (little ink): then "floor"
  let lo = s[Math.floor(g.length * (PREP === "floor" ? 0.005 : 0.02))], span = Math.max(1, hi - lo);
  if (PREP === "floor" || (PREP === "guard" && span < 64)) { lo = s[Math.floor(g.length * 0.005)]; span = Math.max(64, hi - lo); }
  for (let i = 0; i < W * H; i++) { const v = Math.max(0, Math.min(255, ((g[i] - lo) / span) * 255)); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  x.putImageData(im, 0, 0); return c; }
function joinStrayLines(t) { const out = [];
  for (const raw of t.split("\\n")) { const l = raw.replace(/\\s+/g, " ").trim(); if (!l) continue;
    if (out.length && (/^\\d{1,3}$/.test(l) || l.replace(/[^\\p{L}\\p{N}]/gu, "").length <= 2)) { if (/\\d/.test(l)) out[out.length - 1] += " " + l.replace(/[^\\d]/g, ""); continue; }
    out.push(l); }
  return out.join("\\n"); }
let w; async function start() { w = await Tesseract.createWorker("eng", 1, { workerPath: "/app/ocr/worker.min.js", corePath: location.origin + "/app/ocr/core", langPath: location.origin + "/app/cdn/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int" });
  await w.setParameters({ tessedit_pageseg_mode: "6", preserve_interword_spaces: "1" }); return true; }
async function readOne(url, max) { const t0 = performance.now(); const { data } = await w.recognize(await prep(url, max)); return { text: joinStrayLines(String(data.text || "")), ms: Math.round(performance.now() - t0) }; }
</script>`;
(async () => {
  const b = await chromium.launch().catch(() => chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--headless", "--no-sandbox"] })), p = await b.newPage();
  await p.route("http://kw.test/**", (r) => { const u = new URL(r.request().url()); if (u.pathname === "/") return r.fulfill({ body: PAGE, contentType: "text/html" });
    const [, root, ...rest] = u.pathname.split("/"), base = root === "app" ? appDir : root === "set" ? setDir : null, f = base && path.join(base, decodeURIComponent(rest.join("/")));
    if (!f || !fs.existsSync(f)) return r.fulfill({ status: 404, body: "" });
    r.fulfill({ body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || "application/octet-stream" }); });
  await p.goto("http://kw.test/"); await p.evaluate(() => start());
  const truth = JSON.parse(fs.readFileSync(path.join(setDir, "truth.json"), "utf8")), out = [];
  for (const s of truth) { const r = await p.evaluate(([u, m]) => readOne(u, m), ["/set/" + s.file, MAX]); out.push({ file: s.file, ...r }); process.stdout.write("."); }
  fs.writeFileSync(outFile, JSON.stringify(out, null, 1)); console.log("\nread", out.length); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

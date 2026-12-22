// Web editions update by themselves (owner, 2026-12-23). Needs the gh-pages checkout served on :8799 and its path as argv[2].
// 1) idle app: a new publish is picked up and reloaded with the NEW files (not the web cache's old ones);
// 2) busy app (a sale in the cart): no reload, the "New version ready · Update" bar shows instead.
const { chromium } = require("playwright"); const fs = require("fs"), path = require("path");
const GH = process.argv[2], DIR = path.join(GH, "demo"), BASE = "http://127.0.0.1:8799/demo/";
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
const keep = { i: fs.readFileSync(path.join(DIR, "index.html"), "utf8"), s: fs.readFileSync(path.join(DIR, "sw.js"), "utf8") };
const publish = (tag) => { fs.writeFileSync(path.join(DIR, "index.html"), keep.i + `<script>window.__kwVer=${JSON.stringify(tag)}</script>`); fs.writeFileSync(path.join(DIR, "sw.js"), keep.s.replace(/kelson-demo-[0-9a-f]+/, "kelson-demo-" + tag)); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext(); await ctx.addInitScript(() => { window.__kwUpdIdle = 1500; });
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  try {
    await p.goto(BASE); await p.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 30000 });
    await p.waitForFunction(() => window.__kwCheckUpdate, null, { timeout: 15000 });
    ok(true, "first open: offline copy installed");
    publish("v2"); await p.evaluate(() => { window.__mark = 1; window.__kwCheckUpdate(); });
    await p.waitForFunction(() => !window.__mark, null, { timeout: 30000 }).catch(() => {});
    ok(await p.evaluate(() => !window.__mark), "idle: reloaded by itself after a publish");
    await p.waitForTimeout(1500);
    ok(await p.evaluate(() => window.__kwVer === "v2"), "the new version's own files are shown (not old cached ones)");
    await p.waitForFunction(() => window.__kwCheckUpdate, null, { timeout: 15000 });
    publish("v3"); await p.evaluate(() => { window.__mark = 1; window.__kwBusy = () => true; window.__kwCheckUpdate(); });
    await p.waitForSelector("#kwUpd", { timeout: 30000 }).catch(() => {});
    await p.waitForTimeout(4000);
    ok(await p.evaluate(() => window.__mark === 1), "busy (sale in progress): no reload");
    ok(await p.isVisible("#kwUpd"), "busy: 'New version ready · Update' bar shown");
    await p.screenshot({ path: path.join(require("os").tmpdir(), "autoupdate.png") });
    await p.click("#kwUpd button"); await p.waitForTimeout(2500);
    ok(await p.evaluate(() => window.__kwVer === "v3"), "Update button loads the new version");
    ok(errs.length === 0, "no page errors " + errs.slice(0, 2).join(" | "));
  } finally { fs.writeFileSync(path.join(DIR, "index.html"), keep.i); fs.writeFileSync(path.join(DIR, "sw.js"), keep.s); await b.close(); }
  console.log(fail ? fail + " FAILED" : "ALL PASSED"); process.exit(fail ? 1 : 0);
})();

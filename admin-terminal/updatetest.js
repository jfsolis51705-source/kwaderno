// Fast update (owner, 2026-12-26: "make it fast update"): the terminal checks the site every 2 minutes and moves to a new version by itself when idle,
// never during a GS1 run (then "Use it now"). Mocked hub. Usage: serve a folder with admin/index.html = admin-terminal/index.html on :8791, then
// node admin-terminal/updatetest.js http://127.0.0.1:8791/admin/index.html
const { chromium } = require("playwright"); const fs = require("fs"), path = require("path");
const URL0 = process.argv[2]; let ok = 0, bad = 0; const t = (n, c, x) => { c ? ok++ : bad++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : " | " + String(x || "").slice(0, 300))); };
const page = fs.readFileSync(path.join(__dirname, "index.html"), "utf8"); let site = page;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1400, height: 900 } }); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.route("http://127.0.0.1:8080/**", (r) => r.abort());
  await p.route(/\/admin\/index\.html\?t=/, (r) => r.fulfill({ contentType: "text/html", body: site }));
  await p.route("**/auth/v1/token**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ access_token: "JWT_ADMIN", refresh_token: "rt", expires_in: 3600, user: { email: "admin@example.com" } }) }));
  await p.route("**/rest/v1/rpc/kw_admin_overview", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ accounts: 1, phones: 1, phones_active_7d: 1, reports_7d: 0, hub_stores: 1, credit_waiting: 0, reads_today: 0, reads_ok_today: 0, claude_on: false }) }));
  await p.route("**/rest/v1/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await p.route("**/functions/v1/**", (r) => r.fulfill({ status: 503, contentType: "application/json", body: '{"error":"off"}' }));
  await p.route(/openfoodfacts|ph-skus|tf\.min|pf4/, (r) => r.abort());
  await p.goto(URL0); await p.fill("#siEmail", "admin@example.com"); await p.fill("#siPass", "password123"); await p.click("#siBtn"); await p.waitForSelector("#tiles .tile"); await p.waitForTimeout(2500); // the check right after loading (a refresh takes the newest version) is done
  await p.evaluate(() => window.__kwTermUpd.check()); await p.waitForTimeout(800);
  t("same version: nothing happens", !(await p.$("#kwTermUpd")) && (await p.evaluate(() => !window.__newMark)));
  site = page.replace("</body>", "<script>window.__newMark = 1</script></body>");
  await p.evaluate(() => { window.__kwIdleMs = 60000; window.__kwTermUpd.check(); }); await p.waitForTimeout(800);
  t("new version while the Super Admin is busy: the banner, not a reload", !!(await p.$("#kwTermUpd")) && (await p.evaluate(() => !window.__newMark)));
  await p.evaluate(() => { window.__kwIdleMs = 0; document.activeElement?.blur(); window.__kwTermUpd.check(); }); await p.waitForTimeout(2500);
  t("idle: it moves to the new version by itself", await p.evaluate(() => window.__newMark === 1));
  await p.waitForSelector("#tiles .tile", { timeout: 15000 }).catch(() => {});
  await p.evaluate(() => { window.__kwIdleMs = 0; window.__kwTermUpd.check(); }); await p.waitForTimeout(1500);
  t("after moving, the same new version is not applied again", await p.evaluate(() => window.__newMark === 1 && !document.getElementById("kwTermUpd")));
  site = page.replace("</body>", "<script>window.__newMark = 2</script></body>");
  await p.evaluate(() => { window.__kwIdleMs = 999999; }); await p.click("#refreshBtn"); await p.waitForTimeout(2500);
  t("⟳ takes the newest version at once, even while busy", await p.evaluate(() => window.__newMark === 2));
  await p.waitForSelector("#tiles .tile", { timeout: 15000 }).catch(() => {});
  t("still signed in after the move", !!(await p.$("#tiles .tile")));
  // owner, 2026-12-27: "fast update when i refresh": a browser refresh takes the newest version within seconds, even while busy
  site = page.replace("</body>", "<script>window.__newMark = 3</script></body>");
  await p.evaluate(() => { window.__kwIdleMs = 999999; }); const t0 = Date.now(); await p.reload(); await p.waitForFunction(() => window.__newMark === 3, null, { timeout: 10000 }).catch(() => {});
  t("a refresh takes the newest version at once", await p.evaluate(() => window.__newMark === 3), Date.now() - t0 + " ms");
  console.log("refresh → newest in", Date.now() - t0, "ms");
  await p.waitForSelector("#tiles .tile", { timeout: 15000 }).catch(() => {});
  // the desktop kit (127.0.0.1:8080): the new page is written in place; the old page's timers must not write it in again and again
  // (owner's video, 2026-12-26: "Updated to the newest terminal version" every 20 s, Overview and Accounts empty)
  { const c2 = await b.newContext({ viewport: { width: 1400, height: 900 } }), q = await c2.newPage(); q.on("pageerror", (e) => errs.push("kit: " + e.message));
    let kitSite = page.replace("</body>", "<script>window.__writes = (window.__writes || 0) + 1</script></body>");
    await q.route("http://127.0.0.1:8080/**", (r) => { const u = new URL(r.request().url()); if (u.pathname === "/" || u.pathname === "/index.html") return r.fulfill({ contentType: "text/html", body: page }); return r.abort(); });
    await q.route(/github\.io\/kwaderno\/admin\/index\.html/, (r) => r.fulfill({ contentType: "text/html", body: kitSite }));
    await q.route("**/auth/v1/token**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ access_token: "JWT_ADMIN", refresh_token: "rt", expires_in: 3600, user: { email: "admin@example.com" } }) }));
    await q.route("**/rest/v1/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
    await q.route("**/functions/v1/**", (r) => r.fulfill({ status: 503, contentType: "application/json", body: '{"error":"off"}' }));
    await q.route(/openfoodfacts|ph-skus|tf\.min|pf4|workers\.dev/, (r) => r.abort());
    await q.goto("http://127.0.0.1:8080/"); await q.evaluate(() => { window.__kwIdleMs = 0; window.__kwTermUpd.check(); }); await q.waitForTimeout(2000);
    const w1 = await q.evaluate(() => window.__writes || 0); await q.waitForTimeout(47000); const w2 = await q.evaluate(() => window.__writes || 0);
    t("desktop kit: the new version is written in once, and the old page never writes it again (47 s, 2 checks)", w1 === 1 && w2 === 1, w1 + " → " + w2);
    await c2.close(); }
  t("no page errors", !errs.length, errs.join(" | "));
  console.log(bad ? `${bad} FAILED` : `ALL PASS (${ok})`); b.close().catch(() => {}); process.exit(bad ? 1 : 0); })();

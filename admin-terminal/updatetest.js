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
  await p.goto(URL0); await p.fill("#siEmail", "admin@example.com"); await p.fill("#siPass", "password123"); await p.click("#siBtn"); await p.waitForSelector("#tiles .tile");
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
  t("no page errors", !errs.length, errs.join(" | "));
  console.log(bad ? `${bad} FAILED` : `ALL PASS (${ok})`); b.close().catch(() => {}); process.exit(bad ? 1 : 0); })();

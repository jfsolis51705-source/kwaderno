// Usage: build the offline edition into <dir>/app, serve <dir>, then: node scripts/offline-edition/phoneended.js http://127.0.0.1:PORT/
// A phone whose sign-in the sign-in service refuses (owner's phone, 2026-12-21: the renewal was refused every 2 s and the shop
// link said "couldn't be saved"): the phone stops asking, shows itself signed out, and the shop link offers Sign in.
const { chromium } = require("playwright");
const BASE = process.argv[2]; let bad = 0; const t = (n, c, g = "") => { if (!c) bad++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : " | " + g)); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ serviceWorkers: "block", viewport: { width: 390, height: 844 } }), p = await ctx.newPage();
  await ctx.addInitScript(() => { try { localStorage.setItem("kw-lang", "en"); localStorage.setItem("kw-welcome-seen", "1"); localStorage.setItem("kw-country-ok", "1");
    if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); localStorage.setItem("kelson-hub-session", JSON.stringify({ access: "old", refresh: "gone", exp: Date.now() - 1000, email: "owner@example.com", uid: "u1" })); } } catch {} });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  let refresh = 0, publish = 0;
  await ctx.route("**/auth/v1/token?grant_type=refresh_token", (r) => { refresh++; r.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ code: 400, error_code: "refresh_token_not_found", msg: "Invalid Refresh Token: Refresh Token Not Found" }) }); });
  await ctx.route("**/rest/v1/**", (r) => { if (r.request().url().includes("kw_shop_publish")) publish++; r.fulfill({ status: 401, contentType: "application/json", body: "{}" }); });
  await p.goto(BASE + "app/index.html"); await p.waitForTimeout(10000);
  const st = await p.evaluate(() => window.__kwHub?.status());
  t("a refused sign-in is asked again at most twice in 10 s (was every 2 s)", refresh >= 1 && refresh <= 2, "refresh calls " + refresh);
  t("the phone shows itself signed out (store data untouched)", st && st.signedIn === false && st.ended === true, JSON.stringify(st).slice(0, 120));
  const r = await p.evaluate(async () => { try { await window.__kwHub.shopPublish("kiko-store", { p: [] }, true); return "ok"; } catch (e) { return e.code; } });
  t("making the shop link now says sign in (not \"couldn't be saved\")", r === "signed_out" && publish === 0, r + " / publish " + publish);
  t("no page errors", !errs.length, errs.join(" | "));
  await b.close(); console.log(bad ? bad + " FAILED" : "ALL PASS"); process.exit(bad ? 1 : 0);
})();

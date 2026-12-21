// Usage: build the offline edition into <dir>/app, copy reset.html to <dir>/reset/index.html, serve <dir>, then:
//   node scripts/offline-edition/accounttest.js http://127.0.0.1:PORT/
// Mock-based (no real sign-in service): "Create account" with an email that already has an account says so (no false
// "check your email"); Sign in → "Forgot password?" asks for a reset link that opens /reset/; the reset page saves a new password.
const { chromium } = require("playwright");
const BASE = process.argv[2]; let ok = 0, bad = 0; const t = (n, c, g = "") => { c ? ok++ : bad++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : " | " + g)); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ serviceWorkers: "block", viewport: { width: 390, height: 844 } }), p = await ctx.newPage();
  await ctx.addInitScript(() => { try { localStorage.setItem("kw-lang", "en"); localStorage.setItem("kw-welcome-seen", "1"); localStorage.setItem("kw-country-ok", "1"); } catch {} });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const seen = [];
  await ctx.route("**/functions/v1/kw-signup", (r) => r.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ error: "confirm_needed" }) }));
  await ctx.route("**/auth/v1/**", (r) => { const q = r.request(), u = q.url(); seen.push({ u, m: q.method(), body: q.postData() || "", auth: q.headers()["authorization"] || "" });
    if (/\/signup/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "x", email: "owner@example.com", identities: [] }) }); // repeat sign-up: no email
    if (/\/recover/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    if (/\/user$/.test(u) && q.method() === "PUT") return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "x", email: "owner@example.com" }) });
    if (/\/user$/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "x", email: "owner@example.com" }) });
    if (/\/token/.test(u)) return r.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error_code: "invalid_credentials", msg: "Invalid login credentials" }) });
    r.fulfill({ status: 200, contentType: "application/json", body: "{}" }); });
  await ctx.route("**/rest/v1/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await p.goto(BASE + "app/index.html"); await p.waitForFunction(() => window.__kwHub, null, { timeout: 30000 }); await p.waitForTimeout(2500);
  // 1) repeat sign-up of an existing account
  const su = await p.evaluate(async () => { try { await window.__kwHub.signUp("owner@example.com", "Abcdefgh1"); return "no error"; } catch (e) { return e.code; } });
  t("Create account with an existing email: 'exists', not 'check your email'", su === "exists", su);
  // 2) Forgot password in the sign-in dialog
  const opened = await p.evaluate(() => { const bt = [...document.querySelectorAll("button")].find((x) => /sign in/i.test(x.textContent)); if (bt) { bt.click(); return bt.textContent; } return null; });
  await p.waitForTimeout(600);
  if (!(await p.locator("#hubForgot").count())) { const bt = p.getByRole("button", { name: /I have an account/ }); if (await bt.count()) { await bt.click(); await p.waitForTimeout(500); } }
  t("Sign in shows 'Forgot password?'", await p.locator("#hubForgot").isVisible(), String(opened));
  await p.click("#hubForgot"); await p.waitForTimeout(300);
  t("without an email it asks for the email first", /email first/i.test(await p.locator("#hubMsg").innerText()));
  await p.fill("#hubEmail", "Owner@Example.com"); await p.click("#hubForgot"); await p.waitForTimeout(800);
  const rec = seen.find((x) => /\/recover/.test(x.u));
  t("reset link asked for, opening the site's /reset/ page", !!rec && /redirect_to=https%3A%2F%2F[^&]*%2Freset%2F/.test(rec.u) && JSON.parse(rec.body).email === "owner@example.com", rec && rec.u);
  t("tells the owner to check the email (code or link) and about the old backup", /Check owner@example\.com[\s\S]*6-digit code/.test(await p.locator("#hubMsg").innerText()) && /old backup/.test(await p.locator("#hubCodeBox").innerText()));
  await p.screenshot({ path: (process.env.SHOTS || ".") + "/forgot.png" });
  // 3) the reset page
  const r2 = await ctx.newPage(); r2.on("pageerror", (e) => errs.push(e.message));
  await r2.goto(BASE + "reset/#access_token=TOKEN_TEST&expires_in=3600&refresh_token=r&token_type=bearer&type=recovery");
  await r2.waitForSelector("#p1");
  t("reset page takes the key out of the address", !/access_token/.test(r2.url()));
  await r2.fill("#p1", "short"); await r2.fill("#p2", "short"); await r2.click("#go");
  t("too-short password refused", !seen.some((x) => x.m === "PUT") && await r2.locator("#f").isVisible());
  await r2.fill("#p1", "NewPass2026"); await r2.fill("#p2", "NewPass2026"); await r2.click("#go"); await r2.waitForTimeout(600);
  const put = seen.find((x) => x.m === "PUT");
  t("new password saved with the link's key", !!put && put.auth === "Bearer TOKEN_TEST" && JSON.parse(put.body).password === "NewPass2026");
  t("says it is saved", /Saved/.test(await r2.locator("#msg").innerText()));
  await r2.goto(BASE + "reset/"); await r2.waitForTimeout(300);
  t("opened without a link: explains where to start", /Forgot password/.test(await r2.locator("#msg").innerText()) && await r2.locator("#f").isHidden());
  t("no page errors", !errs.length, errs.join(" | "));
  console.log(`${ok} pass, ${bad} fail`); await b.close(); process.exit(bad ? 1 : 0);
})();

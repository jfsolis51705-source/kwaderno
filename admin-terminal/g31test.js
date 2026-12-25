// Google's Gemma 4 31B first in the Super Admin terminal (owner, 2026-12-25): mocked hub + mocked kw-admin-gemma, no Gemma 4 on this computer.
// Usage: serve admin-terminal/ on any port except 8080 (e.g. python3 -m http.server 8790), then node admin-terminal/g31test.js http://127.0.0.1:8790/index.html
const { chromium } = require("playwright");
const URL0 = process.argv[2]; let ok = 0, bad = 0; const t = (n, c, x) => { c ? ok++ : bad++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : " | " + String(x || "").slice(0, 400))); };
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1400, height: 900 } }); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  let asked = null, mode = "ok", calls = 0;
  await p.route("http://127.0.0.1:8080/**", (r) => r.abort()); // no Gemma 4 on this computer
  await p.route("**/auth/v1/token**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ access_token: "JWT_ADMIN", refresh_token: "rt", expires_in: 3600, user: { email: "admin@example.com" } }) }));
  await p.route("**/rest/v1/rpc/kw_admin_overview", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ accounts: 12, phones: 9, phones_active_7d: 6, reports_7d: 0, hub_stores: 3, credit_waiting: 0, reads_today: 14, reads_ok_today: 13, tokens_30d: 0, claude_on: false, at: new Date().toISOString() }) }));
  await p.route("**/rest/v1/rpc/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await p.route("**/rest/v1/kw_docs**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await p.route("**/rest/v1/kw_owners**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await p.route("**/functions/v1/kw-admin-ai", (r) => r.fulfill({ status: 503, contentType: "application/json", body: '{"error":"off"}' }));
  await p.route("**/functions/v1/kw-admin-gemma", (r) => { calls++; asked = JSON.parse(r.request().postData()); const auth = r.request().headers().authorization;
    if (mode === "busy") return r.fulfill({ status: 503, contentType: "application/json", body: '{"error":"busy"}' });
    r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ text: auth === "Bearer JWT_ADMIN" ? "Fourteen photo reads today, thirteen OK." : "no token", model: "gemma-4-31b-it", ms: 4200 }) }); });
  await p.goto(URL0);
  await p.fill("#siEmail", "admin@example.com"); await p.fill("#siPass", "password123"); await p.click("#siBtn");
  await p.waitForSelector("#tiles .tile"); await p.waitForTimeout(3500);
  t("Gemma 4 panel: Google's 31B switch, on by default", await p.isChecked("#g31On"), await p.textContent("#gemmaBody"));
  t("with no Gemma 4 on this computer, the terminal still runs on Google's 31B", /running on Google \(smartest first\)/.test(await p.textContent("#gemmaState")), await p.textContent("#gemmaState"));
  t("the panel says questions go to Google and what happens when busy", /go to Google/.test(await p.textContent("#g31Box")) && /this computer's Gemma 4/.test(await p.textContent("#g31Box")));
  await p.fill("#cmd", "How many photo reads today?"); await p.press("#cmd", "Enter");
  await p.waitForFunction(() => /Fourteen photo reads today/.test(document.body.innerText), null, { timeout: 20000 }).catch(() => {});
  t("typed question answered by Google's Gemma 4 31B, with the Super Admin's sign-in", /Fourteen photo reads today/.test(await p.evaluate(() => document.body.innerText)) && calls >= 1, "calls " + calls);
  t("the request carries the chat (a user message last)", asked && Array.isArray(asked.messages) && asked.messages.at(-1).role === "user", JSON.stringify(asked || {}).slice(0, 300));
  mode = "busy"; const before = calls;
  await p.fill("#cmd", "Which area has the most stores?"); await p.press("#cmd", "Enter"); await p.waitForTimeout(4000);
  t("Google busy: says so and falls back to this computer's Gemma 4", /Google's Gemma 4 is busy/.test(await p.evaluate(() => document.body.innerText)) && calls > before);
  await p.uncheck("#g31On"); await p.waitForTimeout(300);
  t("switch off: kept, says nothing goes to Google", (await p.evaluate(() => localStorage.getItem("kw-admin-g31"))) === '"off"' && /nothing goes to Google/.test(await p.evaluate(() => document.body.innerText)));
  t("no page errors", !errs.length, errs.join(" | "));
  console.log(`${ok} passed, ${bad} failed`); await b.close(); process.exit(bad ? 1 : 0); })();

// 🧠 Shared learning (owner, 2026-12-25: "i have 1000 stores can we combine there questions to train the neuro network?"): the terminal reads
// learned.chat from the store summaries, groups the same question in different words (most stores first), and ✓ Approve saves it to
// network/answers with every wording (qs). Mocked hub, no Gemma 4.
// Usage: serve admin-terminal/ (python3 -m http.server 8790), then node admin-terminal/sharedlearntest.js http://127.0.0.1:8790/index.html
const { chromium } = require("playwright");
const URL0 = process.argv[2]; let ok = 0, bad = 0; const t = (n, c, x) => { c ? ok++ : bad++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : " | " + String(x || "").slice(0, 400))); };
const CONS = "Consignment means the supplier leaves goods and you pay for what sells.";
const stores = [
  { path: "stores/s1", chat: [["what does consignment mean in business", CONS, "en"], ["how to price cigarettes per stick", "Divide the pack price and add a small margin.", "en"]] },
  { path: "stores/s2", chat: [["consignment meaning for my store", CONS, "en"], ["paano mag consignment sa supplier", "Ang consignment ay iiwan ng supplier ang paninda.", "tl"]] },
  { path: "stores/s3", chat: [["explain consignment business", CONS, "en"], ["call me at 09171234567 about loans", "Call 09171234567", "en"]] },
  { path: "stores/s4", chat: null }];
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1400, height: 1000 } }); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  let mem = [], wrote = null;
  await p.route("http://127.0.0.1:8080/**", (r) => r.abort());
  await p.route("**/auth/v1/token**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ access_token: "JWT_ADMIN", refresh_token: "rt", expires_in: 3600, user: { email: "admin@example.com" } }) }));
  await p.route("**/rest/v1/rpc/kw_admin_overview", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ accounts: 4, phones: 4, phones_active_7d: 4, reports_7d: 0, hub_stores: 4, credit_waiting: 0, reads_today: 0, reads_ok_today: 0, tokens_30d: 0, claude_on: false, at: new Date().toISOString() }) }));
  await p.route("**/rest/v1/rpc/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await p.route("**/rest/v1/kw_docs**", (r) => { const u = r.request().url(), m = r.request().method();
    if (m === "POST") { const d = JSON.parse(r.request().postData()); if (d.path === "network/answers") { wrote = d.data; mem = d.data.items; } return r.fulfill({ status: 201, body: "" }); }
    if (/path=eq\.network\/answers/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([{ data: { items: mem } }]) });
    if (/learned-%3Echat|learned->chat/.test(decodeURIComponent(u))) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(stores) });
    r.fulfill({ status: 200, contentType: "application/json", body: "[]" }); });
  await p.route("**/rest/v1/kw_owners**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await p.route("**/functions/v1/**", (r) => r.fulfill({ status: 503, contentType: "application/json", body: '{"error":"off"}' }));
  await p.goto(URL0);
  await p.fill("#siEmail", "admin@example.com"); await p.fill("#siPass", "password123"); await p.click("#siBtn");
  await p.waitForSelector("#tiles .tile"); await p.waitForTimeout(3000);
  const txt = await p.textContent("#slPanel");
  t("panel lists lessons from the stores that shared", /lessons from 3 stores/.test(txt), txt.slice(0, 300));
  const first = await p.locator("#sl .rep").first().innerText();
  t("the same question in different words is one group, most stores first", /Asked by 3 stores · 3 wordings/.test(first) && /consignment/i.test(first), first.slice(0, 300));
  t("a lesson with a phone number never shows", !/09171234567/.test(txt));
  const grp = await p.evaluate(() => window.__kwSL.group([{ q: "how to price cigarettes per stick", sid: 1 }, { q: "cigarettes per stick price", sid: 2 }, { q: "what is cash flow", sid: 3 }]));
  t("grouping: same words any order together, different question apart", grp.length === 2 && grp[0].n === 2, JSON.stringify(grp));
  await p.locator("#sl .rep").first().locator("button", { hasText: "Approve" }).click(); await p.waitForTimeout(1200);
  const it = (wrote?.items || [])[0] || {};
  t("✓ Approve saves it for all stores with every wording", /consignment/i.test(it.q) && (it.qs || []).length === 2 && it.a === CONS && it.shared === 3, JSON.stringify(it).slice(0, 400));
  const after = await p.textContent("#slPanel");
  t("an approved question leaves the list", !/Asked by 3 stores/.test(after), after.slice(0, 300));
  await p.locator("#sl .rep").first().locator("button", { hasText: "Don't use" }).click(); await p.waitForTimeout(400);
  t("✕ Don't use hides a group on this computer", (await p.locator("#sl .rep").count()) >= 0 && JSON.parse(await p.evaluate(() => localStorage.getItem("kw-admin-sl-skip") || "[]")).length === 1);
  t("no page errors", !errs.length, errs.join(" | "));
  console.log(`${ok} passed, ${bad} failed`); await b.close(); process.exit(bad ? 1 : 0); })();

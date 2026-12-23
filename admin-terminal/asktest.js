// Store chat questions in the Super Admin terminal: real Gemma 4 on this computer (run start.sh first) + mocked KELSON hub.
// A waiting question from a store's chat is answered by Gemma 4 and written back to that store's reports doc.
// Usage: node admin-terminal/asktest.js http://127.0.0.1:8080/
const { chromium } = require("playwright");
const URL0 = process.argv[2]; let ok = 0, bad = 0; const t = (n, c, x) => { c ? ok++ : bad++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : " | " + String(x || "").slice(0, 300))); };
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  let patched = null; const reports = { items: [
    { id: "r1", at: "2026-12-12T09:00:00Z", text: "Hindi gumagana ang scanner", status: "open", store: "Tindahan Demo" },
    { id: "q1", at: "2026-12-14T09:00:00Z", kind: "ask", text: "ano permit need para mag tayo barber shop?", status: "open", lang: "tl", helper: "Capricorn" },
    { id: "q2", at: "2026-12-14T09:01:00Z", kind: "ask", text: "Potek", status: "open", lang: "en", helper: "Capricorn" },
    { id: "q3", at: "2026-12-14T09:02:00Z", kind: "ask", text: "how do I fix a leaking roof gutter", status: "open", lang: "en", helper: "Capricorn" }] };
  const wikiReqs = []; // internet research is mocked here (the test machine has no internet)
  let claudeCalls = 0;
  // shared answer memory: one answer saved 120 days ago (must be marked "check again")
  let mem = [{ id: "m1", q: "magkano ang barangay clearance", a: "Depende sa barangay, karaniwan 50 hanggang 200 piso.", lang: "tl", at: new Date(Date.now() - 120 * 864e5).toISOString() }];
  const J = (r, body) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  await p.route("**/auth/v1/token**", (r) => J(r, { access_token: "JWT_ADMIN", refresh_token: "rt", expires_in: 3600, user: { email: "admin@example.com" } }));
  await p.route("**/auth/v1/settings", (r) => J(r, { external: { google: false } }));
  await p.route("**/rest/v1/rpc/kw_admin_overview", (r) => J(r, { accounts: 1, phones: 1, claude_on: true, at: new Date().toISOString() })); // Claude switch ON: chat questions must still go to Gemma 4
  await p.route("**/rest/v1/rpc/area_report", (r) => J(r, []));
  await p.route("**/rest/v1/rpc/kw_read_usage", (r) => J(r, []));
  await p.route("**/rest/v1/kw_docs**", async (r) => { const q = r.request();
    if (q.method() === "PATCH") { patched = JSON.parse(q.postData()); reports.items = patched.data.items; return r.fulfill({ status: 204, body: "" }); }
    if (/path=eq\.network\/answers/.test(q.url())) return J(r, [{ data: { items: mem } }]);
    if (q.method() === "POST" && /network\/answers/.test(q.postData() || "")) { mem = JSON.parse(q.postData()).data.items; return r.fulfill({ status: 201, body: "" }); }
    if (/select=data&path=eq/.test(q.url())) return J(r, [{ data: reports }]);
    J(r, [{ path: "reports/dev-abc123", data: reports, updated_at: "2026-12-14T09:00:00Z" }]); });
  await p.route(/wikipedia\.org\/w\/api\.php/, (r) => { const u = r.request().url(); wikiReqs.push(u);
    if (/list=search/.test(u)) return J(r, { query: { search: [{ pageid: 101, title: "Business license" }] } });
    J(r, { query: { pages: { 101: { pageid: 101, title: "Business license", fullurl: "https://en.wikipedia.org/wiki/Business_license", extract: "A business license is a permit issued by a government agency that allows a person to conduct business within its area. In the Philippines a barangay business clearance and a mayor's permit from the city or municipal hall are required, after registering the business name with the DTI." } } } }); });
  await p.route("**/functions/v1/kw-admin-ai", (r) => { claudeCalls++; r.fulfill({ status: 500, body: "{}" }); });
  // THINK=1: full power (Gemma 4 thinks before answering, slower); default: fast mode, so the speed check below holds
  const THINK = process.env.THINK === "1";
  await p.addInitScript((th) => { localStorage.setItem("kw-admin-autoask", "false"); localStorage.setItem("kw-admin-think", th ? "true" : "false"); localStorage.setItem("kw-admin-thinkmode", th ? '"always"' : '"fast"');
    // history on this computer: the same question asked twice, not saved for all stores yet
    const H = {}; for (const i of [1, 2]) H["reports/dev-x" + i + "|h" + i] = { q: "Paano magpresyo ng bigas sa tindahan?", a: "Tingnan ang puhunan at dagdagan ng 10 hanggang 15 porsyento.", by: "Gemma 4", lang: "tl", at: "2026-12-1" + i + "T09:00:00Z", ans: "2026-12-1" + i + "T09:00:20Z", ms: 9000 + i * 1000, th: i === 2, path: "reports/dev-x" + i, src: [] };
    if (!localStorage.getItem("kw-admin-history")) localStorage.setItem("kw-admin-history", JSON.stringify(H)); }, THINK);
  await p.goto(URL0);
  await p.fill("#siEmail", "admin@example.com"); await p.fill("#siPass", "password123"); await p.click("#siBtn");
  await p.waitForSelector("#tiles .tile");
  t("chat question listed as waiting, apart from reports", /3 waiting/.test(await p.textContent("#askCount")) && /barber shop/.test(await p.textContent("#asks")) && !/barber shop/.test(await p.textContent("#reports")), await p.textContent("#asks"));
  await p.waitForFunction(() => /running/.test(document.querySelector("#gemmaState").textContent), null, { timeout: 120000 });
  t("Gemma 4 panel: ⚡ full power on this computer, model, memory and the 🧠 think switch", await p.locator("#gFull").isVisible() && /Gemma 4 E2B/.test(await p.textContent("#gFull")) && (await p.locator("#gThink").isChecked()) === THINK, await p.textContent("#gemmaBody"));
  await p.waitForSelector("#qualBox", { timeout: 15000 }).catch(() => {});
  const qual = await p.textContent("#histQual").catch(() => "");
  t("📊 answer quality: a question asked twice and not saved yet is offered for all stores", /2× “Paano magpresyo ng bigas/.test(qual) && /thought through 🧠/.test(qual) && /Slowest: 11 s/.test(qual), qual);
  await p.locator(".qual-often button").first().click(); t("“Check + save for all” fills the shared answer box", /magpresyo/.test(await p.inputValue("#memQ")) && /puhunan/.test(await p.inputValue("#memA")));
  await p.fill("#memQ", ""); await p.fill("#memA", "");
  t("shared answers older than 90 days are marked to check again", /⏳ 1 to check again/.test(await p.textContent("#memCount")) && await p.locator(".memok").count() === 1, await p.textContent("#memCount"));
  await p.locator(".memok").click(); await p.waitForTimeout(800);
  t("✓ Still right renews the date for all stores", mem.length === 1 && Date.now() - Date.parse(mem[0].at) < 60000 && !/to check again/.test(await p.textContent("#memCount")), JSON.stringify(mem));
  const t0 = Date.now(); await p.click("#askNow");
  await p.waitForFunction(() => /0 waiting/.test(document.querySelector("#askCount").textContent), null, { timeout: 300000 }).catch(() => {});
  const secs = Math.round((Date.now() - t0) / 1000), it = patched?.data?.items?.find((x) => x.id === "q1"), rep = patched?.data?.items?.find((x) => x.id === "r1");
  console.log(`Gemma 4 answered in ${secs} s:\n${it?.reply}`);
  t("Gemma 4 on this computer answered the question", it && it.status === "answered" && /^Gemma 4/.test(it.by || "") && (it.reply || "").length > 20, JSON.stringify(it));
  t("answer is in Tagalog-ish and talks about permits", /permit|barangay|clearance|DTI|BIR|munisipyo/i.test(it?.reply || ""), it?.reply);
  t("answer names no AI vendor", !/claude|anthropic|gemma|google/i.test(it?.reply || ""), it?.reply);
  t("the store report next to it is untouched", rep && rep.status === "open" && !rep.reply, JSON.stringify(rep));
  const q2 = patched?.data?.items?.find((x) => x.id === "q2");
  t("a bad expression (\"Potek\") is closed with no answer", q2 && q2.status === "closed" && !q2.reply, JSON.stringify(q2));
  t("Claude is never used for store chat questions, even with the Claude AI switch on", claudeCalls === 0, claudeCalls);
  if (THINK) { t("full power: the answer was thought through (🧠) within 150 s", it?.thought === true && secs <= 150, secs + " s " + JSON.stringify(it)); }
  else t("fast: Gemma 4 answered all three within 45 s (with research)", secs <= 45 && !it?.thought, secs + " s");
  t("speed of the last answer shows in the panel", /words-pieces\/s/.test(await p.textContent("#gSpeed").catch(() => "")), await p.textContent("#gSpeed").catch(() => ""));
  t("business question → researched on the internet, sources kept for the Super Admin", it?.by === "Gemma 4 + research" && it?.research?.sources?.[0]?.url?.includes("wikipedia.org"), JSON.stringify(it?.research));
  t("only a short search query went out (no store name, question doc or numbers)", wikiReqs.length > 0 && wikiReqs.every((u) => !/Tindahan|Capricorn|dev-abc|reports/i.test(decodeURIComponent(u))), wikiReqs.join(" | ").slice(0, 300));
  const q3 = patched?.data?.items?.find((x) => x.id === "q3");
  t("non-business question → answered by Gemma 4 without research", q3?.status === "answered" && q3?.by === "Gemma 4" && !q3?.research, JSON.stringify(q3));
  t("reply reads like a person (no lists, no AI name)", !/^\s*[-*•]|\n\s*[-*•]|\bAI\b/m.test(it?.reply || ""), it?.reply);
  t("panel shows it answered", /answered by Gemma 4/.test(await p.textContent("#asks")));
  console.log(bad ? `${bad} FAILED, ${ok} passed` : `ALL PASSED (${ok})`); await b.close(); process.exit(bad ? 1 : 0); })();

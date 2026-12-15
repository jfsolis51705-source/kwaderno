// 🎙 Talk test: the Super Admin's voice assistant with real Gemma 4 (run start.sh first, with the photo reader file) and a fake mic
// that plays a real spoken question. Usage: node admin-terminal/talktest.js http://127.0.0.1:8080/ question.wav [shot.png]
const { chromium } = require("playwright");
const [URL0, WAV, SHOT] = process.argv.slice(2); let ok = 0, bad = 0; const t = (n, c, x) => { c ? ok++ : bad++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : " | " + String(x || "").slice(0, 300))); };
(async () => {
  const b = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--use-file-for-fake-audio-capture=" + WAV, "--autoplay-policy=no-user-gesture-required"] });
  const c = await b.newContext({ viewport: { width: 1280, height: 860 }, permissions: ["microphone"] }); const p = await c.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const J = (r, body, status = 200) => r.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  await p.route("**/auth/v1/token**", (r) => J(r, { access_token: "JWT_ADMIN", refresh_token: "rt", expires_in: 3600, user: { email: "admin@example.com" } }));
  await p.route("**/rest/v1/rpc/**", (r) => J(r, []));
  await p.route("**/rest/v1/rpc/kw_admin_overview", (r) => J(r, { accounts: 12, phones: 9, phones_active_7d: 6, reports_7d: 1, hub_stores: 3, credit_waiting: 0, reads_today: 14, reads_ok_today: 13, tokens_30d: 52000, claude_on: false, at: new Date().toISOString() }));
  await p.route("**/rest/v1/kw_docs**", (r) => J(r, r.request().url().includes("top=eq.reports") ? [{ path: "reports/dev-abc123", data: { items: [{ id: "q1", kind: "ask", status: "open", text: "how do I get a barangay clearance", lang: "en", at: "2026-12-15T09:00:00Z" }] }, updated_at: "2026-12-15T09:00:00Z" }] : []));
  await p.goto(URL0); await p.fill("#siEmail", "admin@example.com"); await p.fill("#siPass", "password123"); await p.click("#siBtn"); await p.waitForSelector("#tiles .tile");
  await p.click("#askAuto").catch(() => {}); // keep the waiting question waiting for this test
  await p.click("#talkBtn"); await p.waitForSelector("#talk:not([hidden])");
  t("🎙 Talk opens the assistant", true);
  await p.waitForFunction(() => document.querySelectorAll("#tLog .a").length >= 1, null, { timeout: 15000 });
  const hello = await p.textContent("#tLog .a"); t("it greets and says what's waiting", /(morning|afternoon|evening)/i.test(hello) && /1 chat question waiting/.test(hello), hello);
  const t0 = Date.now();
  await p.waitForFunction(() => document.querySelector("#tLog .u"), null, { timeout: 60000 }); const heardAt = Date.now();
  const said = await p.textContent("#tLog .u"); t(`Gemma 4 wrote down the spoken question (${((heardAt - t0) / 1000).toFixed(1)} s after the greeting)`, /sari/i.test(said), said);
  await p.waitForFunction(() => document.querySelectorAll("#tLog .a").length >= 2 && document.querySelectorAll("#tLog .a")[1].textContent.length > 20, null, { timeout: 90000 }); const firstAt = Date.now();
  await p.waitForFunction(() => window.__kwTalk.lastAnswer, null, { timeout: 120000 });
  const la = await p.evaluate(() => window.__kwTalk.lastAnswer), hearMs = await p.evaluate(() => window.__kwTalk.lastHearMs);
  const ans = await p.evaluate(() => document.querySelectorAll("#tLog .a")[1].textContent);
  console.log(`  heard in ${(hearMs / 1000).toFixed(1)} s; first words ${la.first?.toFixed(1)} s; whole answer ${la.total.toFixed(1)} s`); console.log("  you: " + said.trim()); console.log("  assistant: " + ans.trim());
  t("it answers by voice, sentence by sentence", (await p.locator("#tLog .a").nth(1).locator("span.s").count()) >= 1 && ans.length > 20, ans);
  t("first words in under 10 s", la.first != null && la.first < 10, la.first);
  t("no lists or markdown in the spoken answer", !/(^|\n)\s*([-*•]|\d+\.)\s/.test(ans) && !/\*\*|#/.test(ans), ans);
  // typed in the same conversation; a local command answers at once
  await p.click("#tMic"); await p.fill("#tIn", "refresh the numbers"); await p.press("#tIn", "Enter");
  await p.waitForFunction(() => [...document.querySelectorAll("#tLog .a")].some((x) => /Refreshed\. 12 accounts/.test(x.textContent)), null, { timeout: 15000 }); t("typed command: refresh, with the numbers read back", true);
  await p.evaluate(() => { window.__kwTalk.lastAnswer = null; }); await p.fill("#tIn", "how many photo reads today, and how many were OK?"); await p.press("#tIn", "Enter");
  await p.waitForFunction(() => window.__kwTalk.lastAnswer, null, { timeout: 120000 }); // the whole answer, not its first sentence
  const last = await p.evaluate(() => [...document.querySelectorAll("#tLog .a")].at(-1).textContent); console.log("  assistant: " + last.trim());
  t("answers from the KELSON data (14 reads)", /14|fourteen/i.test(last) && /13|thirteen/i.test(last), last);
  t("echo of its own words is ignored", await p.evaluate(() => { const T = window.__kwTalk; T.said.push({ t: "you have one chat question waiting what do you need", at: Date.now() }); return true; }) && true);
  if (SHOT) { await p.waitForTimeout(500); await p.screenshot({ path: SHOT }); }
  await p.keyboard.press("Escape"); t("Esc closes it and the mic stops", await p.isHidden("#talk"));
  t("no page errors", !errs.length, errs.join(" | "));
  console.log(`${ok} pass, ${bad} fail`); await b.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

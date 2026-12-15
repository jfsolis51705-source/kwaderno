// 🎙 The assistant runs the terminal: typed (or spoken) commands with real Gemma 4 for answers and loose phrasing.
// Usage: node admin-terminal/ostest.js http://127.0.0.1:8080/ silence.wav [shot.png]
// (start.sh first; the wav is any quiet recording so the fake mic stays silent)
const { chromium } = require("playwright");
const [URL0, WAV, SHOT] = process.argv.slice(2); let ok = 0, bad = 0; const t = (n, c, x) => { c ? ok++ : bad++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : " | " + String(x || "").slice(0, 300))); };
(async () => {
  const b = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--use-file-for-fake-audio-capture=" + WAV, "--autoplay-policy=no-user-gesture-required"] });
  const c = await b.newContext({ viewport: { width: 1280, height: 860 }, permissions: ["microphone"] }); const p = await c.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const J = (r, body, status = 200) => r.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  const writes = []; let ask = { id: "q1", kind: "ask", status: "open", text: "how do I get a barangay clearance", lang: "en", at: "2026-12-15T09:00:00Z" };
  let ask2 = null; const rep = { id: "r1", status: "open", store: "Store A", text: "The stock count shows minus 2 for rice", at: "2026-12-15T08:00:00Z" };
  await p.route("**/auth/v1/token**", (r) => J(r, { access_token: "JWT_ADMIN", refresh_token: "rt", expires_in: 3600, user: { email: "admin@example.com" } }));
  await p.route("**/rest/v1/rpc/**", (r) => { if (r.request().url().includes("kw_set_claude")) writes.push({ claude: r.request().postData() }); return J(r, []); });
  await p.route("**/rest/v1/rpc/kw_admin_overview", (r) => J(r, { accounts: 12, phones: 9, phones_active_7d: 6, reports_7d: 1, hub_stores: 3, credit_waiting: 0, reads_today: 14, reads_ok_today: 13, claude_on: false, at: new Date().toISOString() }));
  await p.route("**/rest/v1/kw_docs**", (r) => { const q = r.request(), u = q.url();
    if (q.method() !== "GET") { const body = JSON.parse(q.postData() || "{}"); writes.push({ m: q.method(), u, body });
      if (u.includes("reports")) { const it = (body.data?.items || []).find((x) => x.id === "q1"); if (it) ask = it; const i2 = (body.data?.items || []).find((x) => x.id === "q2"); if (i2) ask2 = i2; } return r.fulfill({ status: 204, body: "" }); }
    if (u.includes("network/answers")) return J(r, []);
    return J(r, [{ path: "reports/dev-abc123", data: { items: [ask, rep, ...(ask2 ? [ask2] : [])] }, updated_at: "2026-12-15T09:00:00Z" }]); });
  await p.goto(URL0); await p.fill("#siEmail", "admin@example.com"); await p.fill("#siPass", "password123"); await p.click("#siBtn"); await p.waitForSelector("#tiles .tile");
  if (await p.isChecked("#askAuto")) await p.click("#askAuto"); // the waiting question stays waiting for this test
  await p.click("#talkBtn"); await p.waitForSelector("#talk:not([hidden])"); await p.waitForFunction(() => document.querySelectorAll("#tLog .a").length >= 1);
  await p.click("#tMic"); // typed only
  const say = async (text, re, ms = 90000) => { const n0 = await p.locator("#tLog .a").count(); await p.evaluate(() => { window.__kwTalk.lastAnswer = null; });
    await p.fill("#tIn", text); await p.press("#tIn", "Enter"); const t0 = Date.now();
    try { await p.waitForFunction(([n0, src]) => { const a = [...document.querySelectorAll("#tLog .a")].slice(n0); return a.some((x) => new RegExp(src, "i").test(x.textContent)); }, [n0, re.source], { timeout: ms }); } catch { /* checked below */ }
    const got = await p.evaluate((n0) => [...document.querySelectorAll("#tLog .a")].slice(n0).map((x) => x.textContent).join(" / "), n0);
    console.log(`  you: ${text}\n  assistant (${((Date.now() - t0) / 1000).toFixed(1)} s): ${got.trim().slice(0, 260)}`); return got; };
  let a = await say("what can you do", /answer USER1/); t("help: says what it can do", /answer USER1/.test(a), a);
  a = await say("read the questions", /USER1 asked: how do I get a barangay clearance/); t("reads the waiting question with its device label", /USER1 asked/.test(a) && /answer/.test(a), a);
  t("the assistant moves to the side and shows the questions panel", await p.evaluate(() => document.querySelector("#talk").classList.contains("dock")));
  a = await say("yes", /I'd answer:[^]*Send it/); t("yes: Gemma 4 writes the answer and reads it back first", /I'd answer:/.test(a), a);
  t("…and it is in the question's answer box", (await p.inputValue("#asks textarea")).length > 20);
  t("nothing was sent before the Super Admin said so", !writes.length, JSON.stringify(writes));
  a = await say("make it shorter", /How's this/); t("make it shorter: rewritten and read back", /How's this/.test(a), a);
  a = await say("send and save for all stores", /Sent, and saved/); const pw = writes.find((w) => w.m === "PATCH" && w.u.includes("reports")), mw = writes.find((w) => w.u.includes("on_conflict") || JSON.stringify(w.body).includes("network/answers"));
  t("send + save: the store gets the answer", /Sent, and saved/.test(a) && pw && pw.body.data.items.find((x) => x.id === "q1").status === "answered", a + JSON.stringify(writes).slice(0, 200));
  t("…and it is saved in the shared memory for all stores", !!mw, JSON.stringify(writes.map((w) => w.u)));
  a = await say("any reports?", /Number 1, from Store A/); t("reads the open store reports", /1 open report/.test(a), a);
  const nw = writes.length; a = await say("reply to report 1 saying thanks, fixed in the next update", /Reply to report 1[^]*mark it fixed/);
  t("reply to a report is read back first", /Reply to report 1/.test(a) && writes.length === nw, a);
  a = await say("yes", /Done\. They'll see it/); const fw = writes.slice(nw).find((w) => w.m === "PATCH"); t("yes: report replied and marked fixed", fw && JSON.stringify(fw.body).includes('"status":"fixed"') && JSON.stringify(fw.body).includes("thanks, fixed in the next update"), a);
  a = await say("turn claude on", /Turn Claude AI on\?/); a = await say("no", /Okay, I won't/); t("Claude AI switch asks first; 'no' changes nothing", /won't/.test(a) && !writes.some((w) => w.claude), a);
  a = await say("rename user 1 to Tita store", /USER1 is now Tita store/); t("renames a device (this computer only)", /now Tita store/.test(a) && (await p.textContent("#asks")).includes("Tita store"), a);
  const kid = await p.evaluate(() => document.querySelector("#asks .kwid").textContent.trim()); a = await say("find " + kid.replace(/-/g, " "), /Found 1 question/); t("finds a phone by its KELSON ID", /Found 1/.test(a), a);
  a = await say("clear the search", /Search cleared/); t("clears the search", /cleared/.test(a), a);
  a = await say("save an answer for all stores", /What's the question/); a = await say("how do I get a mayor's permit", /And the answer/);
  a = await say("Bring your barangay clearance and business name papers to the municipal business permit office.", /Save it\?/); const mw0 = writes.length;
  a = await say("yes", /Saved\. Every store/); t("guided: question, answer, read back, saved for all stores", /Saved/.test(a) && writes.length > mw0, a);
  a = await say("repeat that", /Saved\. Every store/); t("repeat: says the last thing again", /Saved/.test(a), a);
  a = await say("show me the overview", /12 accounts/); t("overview by voice, panel shown", /12 accounts/.test(a) && /14 photo reads/.test(a), a);
  // loose phrasing goes to Gemma 4, which answers with an ACTION line
  a = await say("can you pull up the usage of the photo reading for me", /photo read|Photo reading/); const act = await p.evaluate(() => window.__kwTalk.lastAnswer?.action);
  t(`loose phrasing: Gemma 4 picks the action (${act || "none"})`, act === "show" || /No photo reads yet/.test(a), a);
  await p.evaluate(() => { window.__kwTalk.lastAnswer = null; }); a = await say("what's a good price markup for coffee sachets?", /^$/, 1); await p.waitForFunction(() => window.__kwTalk.lastAnswer, null, { timeout: 90000 }); const qa = await p.evaluate(() => window.__kwTalk.lastAnswer); a = await p.evaluate(() => [...document.querySelectorAll("#tLog .a")].at(-1).textContent); console.log("  assistant: " + a.slice(0, 200));
  t("a plain question is still answered in words, not as an action", !qa.action && !/ACTION/.test(a), a);
  // history: every answered question is kept on this computer
  a = await say("show the history", /answered so far/); t("history by voice: count and the latest answer", /1 answered so far, 1 by Gemma 4/.test(a), a);
  t("history panel lists the question, its answer and who answered", await p.evaluate(() => { const h = document.querySelector("#hist .hist"); return !!h && /barangay clearance/.test(h.textContent) && /by Gemma 4/.test(h.textContent); }));
  await p.fill("#histFind", "mayor"); t("history search", /No|Nothing matches/.test(await p.textContent("#hist"))); await p.fill("#histFind", "");
  // auto-answer on: a new question is answered and sent by itself, and the assistant says what it answered
  ask2 = { id: "q2", kind: "ask", status: "open", text: "paano mag-ipon para sa tindahan", lang: "tl", at: "2026-12-15T10:00:00Z" };
  await p.evaluate(() => { window.__kwTalk.lastAnswer = null; }); await p.check("#askAuto"); const n2 = await p.locator("#tLog .a").count();
  await p.waitForFunction((n) => [...document.querySelectorAll("#tLog .a")].slice(n).some((x) => /USER1 asked: paano mag-ipon[^]*answered:/.test(x.textContent)), n2, { timeout: 120000 }).catch(() => {});
  const an = await p.evaluate((n) => [...document.querySelectorAll("#tLog .a")].slice(n).map((x) => x.textContent).join(" / "), n2); console.log("  assistant: " + an.slice(0, 300));
  t("auto-answer: Gemma 4 answers a new question by itself and the assistant says it", /I (looked it up and )?answered:/.test(an) && ask2.status === "answered" && ask2.gemmaMs > 0, an + JSON.stringify(ask2).slice(0, 200));
  await p.waitForFunction(() => /paano mag-ipon/.test(document.querySelector("#hist").textContent), null, { timeout: 20000 }).catch(() => {});
  t("…and it shows in the history with Gemma 4's time", await p.evaluate(() => /paano mag-ipon[^]*by Gemma 4[^]*\d\.\d s/.test(document.querySelector("#hist").textContent)));
  if (SHOT) { await p.waitForTimeout(400); await p.screenshot({ path: SHOT }); }
  t("no page errors", !errs.length, errs.join(" | "));
  console.log(`${ok} pass, ${bad} fail`); await b.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

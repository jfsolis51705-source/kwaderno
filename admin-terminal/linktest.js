// Gemma 4 link test: the Super Admin app on a phone uses the desktop's Gemma 4 while the desktop terminal is open, and its own
// Gemma 4 (KELSON AI on the phone) when the desktop is off. Two pages share one stand-in KELSON hub; both Gemmas are the real pinned
// Gemma 4 E2B (llama-server, started by start.sh). Usage: node admin-terminal/linktest.js http://127.0.0.1:8080/ [shot-dir]
const { chromium } = require("playwright");
const [URL0, SHOTS] = process.argv.slice(2); let ok = 0, bad = 0; const t = (n, c, x) => { c ? ok++ : bad++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : " | " + String(x || "").slice(0, 300))); };
(async () => {
  const b = await chromium.launch(); const docs = new Map(); let phoneAsks = 0;
  docs.set("reports/dev-abc123", { items: [] });
  const J = (r, body, status = 200) => r.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  async function open(name, phone) {
    const c = await b.newContext({ viewport: phone ? { width: 412, height: 915 } : { width: 1280, height: 860 }, isMobile: phone, hasTouch: phone }); const p = await c.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.errs = errs;
    if (phone) { await p.exposeFunction("__gemmaPhone", async (sys, user, max) => { phoneAsks++; // the phone's own Gemma 4: the same pinned model, called like the phone reader (no system turn when it is empty, kelson_reader.cpp)
        const r = await fetch(URL0 + "v1/chat/completions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages: [...(sys ? [{ role: "system", content: sys }] : []), { role: "user", content: user }], max_tokens: max, temperature: 0.4, chat_template_kwargs: { enable_thinking: false } }) });
        return String((await r.json()).choices?.[0]?.message?.content || "").trim(); });
      await c.addInitScript(() => { let ready = true; window.__phoneGemma = (v) => { ready = v; };
        window.kwAI = { ready: () => ready, capable: () => true, status: () => ({ state: ready ? "ready" : "none", size: 3.2e9 }), hears: () => true, on: () => () => {}, download: () => {},
          ask: async ({ system, user, max, onText }) => { const a = await window.__gemmaPhone(system, user, max); onText?.(a); return a; } }; }); }
    await p.route("**/auth/v1/**", (r) => J(r, { access_token: "JWT_ADMIN", refresh_token: "rt", expires_in: 3600, user: { email: "admin@example.com" } }));
    await p.route("**/rest/v1/rpc/**", (r) => J(r, []));
    await p.route("**/rest/v1/rpc/kw_admin_overview", (r) => J(r, { accounts: 318, phones: 402, phones_active_7d: 287, reports_7d: 2, hub_stores: 221, credit_waiting: 0, reads_today: 14, reads_ok_today: 13, claude_on: false, at: new Date().toISOString() }));
    await p.route("**/rest/v1/kw_docs**", (r) => { const q = r.request(), u = new URL(q.url()), path = (u.searchParams.get("path") || "").replace(/^eq\./, "");
      if (q.method() === "GET") { if (u.searchParams.get("top") === "eq.reports") return J(r, [...docs].filter(([k]) => k.startsWith("reports/")).map(([k, v]) => ({ path: k, data: v, updated_at: new Date().toISOString() })));
        const d = docs.get(path); return J(r, d ? [{ data: d, updated_at: new Date().toISOString() }] : []); }
      const body = JSON.parse(q.postData() || "{}"); if (q.method() === "POST") docs.set(body.path, body.data); else if (path) docs.set(path, body.data); return r.fulfill({ status: 204, body: "" }); });
    await p.goto(URL0); await p.fill("#siEmail", "admin@example.com"); await p.fill("#siPass", "password123"); await p.click("#siBtn"); await p.waitForSelector("#tiles .tile");
    if (await p.isChecked("#askAuto")) await p.click("#askAuto"); return p; }
  const desk = await open("desk", false); const phone = await open("phone", true);
  await desk.waitForFunction(() => /on this computer/.test(document.querySelector("#gemmaState").textContent), null, { timeout: 15000 }); t("desktop terminal: Gemma 4 running on this computer", true);
  await phone.waitForFunction(() => /linked/.test(document.querySelector("#gemmaState").textContent), null, { timeout: 30000 }).catch(() => {});
  t("Super Admin app: linked to the desktop", /linked/.test(await phone.textContent("#gemmaState")), await phone.textContent("#gemmaState"));
  if (SHOTS) await phone.screenshot({ path: SHOTS + "/link-1-phone-linked.png" });
  const ask = async (p, q, re) => { const n = await p.locator("#log .ai").count(), t0 = Date.now(); await p.fill("#cmd", "/ask " + q); await p.press("#cmd", "Enter");
    await p.waitForFunction(([n, src]) => { const a = [...document.querySelectorAll("#log .ai")].slice(n).map((x) => x.textContent).join(" "); return new RegExp(src).test(a); }, [n, re.source], { timeout: 150000 }).catch(() => {});
    const a = await p.evaluate((n) => [...document.querySelectorAll("#log .ai")].slice(n).map((x) => x.textContent).join(" ").replace(/\s+/g, " "), n); return { a, s: (Date.now() - t0) / 1000 }; };
  let x = await ask(phone, "How many photo reads were there today? One short sentence.", /answered in/); const deskSaw = /Answered a request from your Super Admin app/.test(await desk.textContent("#log"));
  console.log(`   phone (desktop's Gemma 4), ${x.s.toFixed(1)} s: ${x.a.slice(0, 200)}`);
  t("the phone's question is answered by the desktop's Gemma 4", deskSaw && phoneAsks === 0 && /14|fourteen/i.test(x.a), x.a);
  // talk assistant on the phone, through the desktop
  await phone.click("#talkBtn"); await phone.waitForFunction(() => document.querySelectorAll("#tLog .a").length >= 1); await phone.click("#tMic").catch(() => {});
  await phone.evaluate(() => { window.__kwTalk.lastAnswer = null; }); await phone.fill("#tIn", "what's a quick tip to sell more coffee sachets?"); await phone.press("#tIn", "Enter");
  await phone.waitForFunction(() => window.__kwTalk.lastAnswer, null, { timeout: 150000 }).catch(() => {}); const ta = await phone.evaluate(() => [...document.querySelectorAll("#tLog .a")].at(-1).textContent);
  console.log("   phone assistant (desktop's Gemma 4): " + ta.slice(0, 200)); t("phone assistant talks with the desktop's Gemma 4", ta.length > 20 && phoneAsks === 0 && !/couldn't/.test(ta), ta);
  if (SHOTS) await phone.screenshot({ path: SHOTS + "/link-2-phone-talk.png" });
  await phone.keyboard.press("Escape");
  // desktop turned off: its heartbeat goes stale; the phone's own Gemma 4 takes over by itself
  await desk.close(); const d = docs.get("admin/link-desk"); docs.set("admin/link-desk", { ...d, at: new Date(Date.now() - 120000).toISOString() });
  await phone.waitForFunction(() => /on this phone/.test(document.querySelector("#gemmaState").textContent), null, { timeout: 40000 }).catch(() => {});
  t("desktop off: the app switches to Gemma 4 on the phone", /on this phone/.test(await phone.textContent("#gemmaState")), await phone.textContent("#gemmaState"));
  x = await ask(phone, "How many photo reads were OK today? One short sentence.", /answered in/); console.log(`   phone (its own Gemma 4), ${x.s.toFixed(1)} s: ${x.a.slice(0, 200)}`);
  t("…and the phone's own Gemma 4 answers", phoneAsks > 0 && /13|thirteen/i.test(x.a), x.a);
  // with the desktop off, the phone also answers the stores' questions by itself
  docs.set("reports/dev-abc123", { items: [{ id: "q9", kind: "ask", status: "open", text: "paano mag-ipon para sa tindahan", lang: "tl", at: new Date().toISOString() }] });
  const n0 = phoneAsks; await phone.check("#askAuto");
  await phone.waitForFunction(() => /paano mag-ipon/.test(document.querySelector("#hist")?.textContent || ""), null, { timeout: 150000 }).catch(() => {});
  const it = docs.get("reports/dev-abc123").items[0]; console.log("   store answer (phone's Gemma 4): " + String(it.reply || "").slice(0, 160));
  t("desktop off: the phone auto-answers a store question with its own Gemma 4", it.status === "answered" && phoneAsks > n0 && /gemma 4/i.test(it.by), JSON.stringify(it).slice(0, 200));
  if (SHOTS) await phone.screenshot({ path: SHOTS + "/link-3-phone-own.png" });
  // desktop back on: the phone goes back to it
  const desk2 = await open("desk", false); await phone.uncheck("#askAuto");
  await phone.waitForFunction(() => /linked/.test(document.querySelector("#gemmaState").textContent), null, { timeout: 45000 }).catch(() => {});
  t("desktop on again: the app links back to it by itself", /linked/.test(await phone.textContent("#gemmaState")), await phone.textContent("#gemmaState"));
  t("the link docs are admin-only paths and carry no store data", [...docs.keys()].filter((k) => k.startsWith("admin/")).every((k) => /^admin\/link-(desk|phone)$/.test(k)) && !/password|JWT/.test(JSON.stringify(docs.get("admin/link-desk"))));
  t("no page errors", !phone.errs.length && !desk2.errs.length, phone.errs.concat(desk2.errs).join(" | "));
  console.log(`${ok} pass, ${bad} fail`); await b.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

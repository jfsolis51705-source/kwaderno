// 💬 Support chats + ⭐ Saved replies (FAQ) in the Super Admin terminal, with a mocked KELSON hub and a mocked Gemma 4.
// Usage: node admin-terminal/supporttest.js http://127.0.0.1:<port>/   (serve admin-terminal/ on any port but 8080)
const { chromium } = require("playwright");
const URL0 = process.argv[2]; let ok = 0, bad = 0; const t = (n, c, x) => { c ? ok++ : bad++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : " | " + String(x || "").slice(0, 300))); };
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1400, height: 900 } }); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const now = Date.now(), iso = (ms) => new Date(now - ms).toISOString();
  const reports = { items: [
    { id: "q1", at: iso(9e5), kind: "ask", text: "how do I fix a leaking roof gutter", status: "answered", reply: "…", lang: "en" },
    { id: "s1", at: iso(6e4), kind: "support", text: "Paano mag-reset ng PIN?", status: "open", lang: "tl" },
    { id: "s2", at: iso(3e4), kind: "support", text: "hindi ko na maalala ang PIN ko", status: "open", lang: "tl" }] };
  const docs = {}; let gemmaReq = null, gemmaN = 0;
  await p.route("**/auth/v1/token**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ access_token: "JWT_ADMIN", refresh_token: "rt", expires_in: 3600, user: { email: "admin@example.com" } }) }));
  await p.route("**/rest/v1/rpc/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: /overview/.test(r.request().url()) ? JSON.stringify({ accounts: 1, phones: 1, claude_on: false, at: new Date().toISOString() }) : "[]" }));
  await p.route("**/rest/v1/kw_owners**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await p.route("**/rest/v1/kw_docs**", async (r) => { const q = r.request(), u = decodeURIComponent(q.url());
    if (q.method() === "PATCH") { reports.items = JSON.parse(q.postData()).data.items; return r.fulfill({ status: 204, body: "" }); }
    if (q.method() === "POST") { const d = JSON.parse(q.postData()); docs[d.path] = d.data; return r.fulfill({ status: 201, body: "" }); }
    const m = u.match(/path=eq\.([^&]+)/); if (m && !/^reports/.test(m[1])) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(docs[m[1]] ? [{ data: docs[m[1]] }] : []) });
    if (/top=eq\.stores/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([{ path: "reports/dev-abc123", data: reports, updated_at: new Date().toISOString() }]) }); });
  await p.route("http://127.0.0.1:8080/**", async (r) => { const u = r.request().url();
    if (/chat\/completions/.test(u)) { gemmaReq = JSON.parse(r.request().postData()); gemmaN++;
      if (/9 different ways/.test(gemmaReq.messages[0].content)) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ choices: [{ message: { content: [2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `${n}. Paraan ${n}: pumunta sa Settings → Backup.`).join("\n") } }] }) });
      return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ choices: [{ message: { content: "Sa PIN screen, pindutin ang Forgot PIN? at i-scan ang owner QR card mo." } }] }) }); }
    r.fulfill({ status: 200, contentType: "application/json", body: "{}" }); });
  await p.goto(URL0);
  await p.fill("#siEmail", "admin@example.com"); await p.fill("#siPass", "password123"); await p.click("#siBtn");
  await p.waitForSelector("#tiles .tile"); await p.waitForTimeout(800);
  t("support panel: 2 waiting in 1 chat, the chat-helper question stays in its own panel", /2 waiting · 1 chat/.test(await p.textContent("#supCount")) && !(await p.textContent("#sups")).includes("roof gutter"), await p.textContent("#supCount"));
  t("both store messages show in the thread with the device label and KELSON ID", /Paano mag-reset/.test(await p.textContent("#sups")) && /hindi ko na maalala/.test(await p.textContent("#sups")) && /K-/.test(await p.textContent("#sups")));
  t("support messages are not listed as store reports", !(await p.textContent("#reports")).includes("PIN"));
  await p.click("#faqStarter"); await p.waitForFunction(() => /8 saved/.test(document.querySelector("#faqCount").textContent));
  t("8 starter saved replies, kept for the Super Admin only (admin/replies)", docs["admin/replies"]?.items?.length === 8 && !docs["network/answers"]);
  await p.locator("#faqs .faq", { hasText: "I forgot my owner PIN" }).getByRole("button", { name: "Edit" }).click();
  await p.fill("#faqA", "Pindutin ang Forgot PIN? sa PIN screen, tapos i-scan ang owner QR card mo."); await p.click("#faqSave"); await p.waitForTimeout(400);
  const ed = docs["admin/replies"].items.find((x) => x.q === "I forgot my owner PIN");
  t("Edit changes the saved reply in place (still 8)", docs["admin/replies"].items.length === 8 && /Pindutin ang Forgot PIN/.test(ed?.a), JSON.stringify(ed));
  await p.waitForFunction(() => document.querySelectorAll("#sups select option").length >= 9);
  await p.selectOption("#sups select", { label: "I forgot my owner PIN" });
  t("⭐ a saved reply goes into the reply box with one tap", /Pindutin ang Forgot PIN/.test(await p.inputValue("#sups textarea")));
  await p.fill("#sups textarea", ""); await p.locator("#sups").getByRole("button", { name: "✨ Gemma 4" }).click();
  await p.waitForFunction(() => /owner QR card/.test(document.querySelector("#sups textarea").value));
  const sys = gemmaReq?.messages?.[0]?.content || "", users = (gemmaReq?.messages || []).filter((m) => m.role === "user").map((m) => m.content);
  t("✨ Gemma 4 drafts from the whole thread and the saved replies", /saved replies/.test(sys) && /Pindutin ang Forgot PIN/.test(sys) && users.includes("Paano mag-reset ng PIN?") && users.includes("hindi ko na maalala ang PIN ko") && /Tagalog/.test(sys), JSON.stringify(gemmaReq?.messages?.map((m) => m.role)));
  t("the draft never asks for PINs or passwords and names no AI (prompt rules)", /Never ask for passwords, PINs/.test(sys) && /Never mention Gemma, Claude/.test(sys));
  await p.locator("#sups").getByRole("button", { name: "Send reply" }).click(); await p.waitForFunction(() => /0 waiting/.test(document.querySelector("#supCount").textContent), null, { timeout: 8000 }).catch(() => {});
  const s1 = reports.items.find((x) => x.id === "s1"), s2 = reports.items.find((x) => x.id === "s2");
  t("Send answers the waiting messages: the reply on the last one, the earlier one linked to it", s2?.status === "answered" && /owner QR card/.test(s2.reply) && s2.by === "Gemma 4" && s1?.status === "answered" && s1.replyOn === "s2" && !s1.reply, JSON.stringify([s1, s2]));
  t("the chat-helper question was left alone", reports.items.find((x) => x.id === "q1")?.reply === "…");
  await p.locator("#faqs .faq", { hasText: "I forgot my owner PIN" }).getByRole("button", { name: "Teach all stores' chat" }).click(); await p.waitForTimeout(500);
  t("Teach all stores' chat puts it in the shared answer memory", (docs["network/answers"]?.items || []).some((x) => x.q === "I forgot my owner PIN" && /Forgot PIN/.test(x.a)) && docs["admin/replies"].items.find((x) => x.q === "I forgot my owner PIN")?.shared === true);
  // auto: Gemma 4 replies by itself after 2 minutes
  reports.items.push({ id: "s3", at: iso(15e4), kind: "support", text: "salamat, gumana na. paano mag-backup?", status: "open", lang: "tl" });
  await p.check("#supAuto"); const n0 = gemmaN;
  await p.waitForFunction(() => true); await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector("#askNow").blur());
  for (let i = 0; i < 30 && reports.items.find((x) => x.id === "s3")?.status === "open"; i++) await p.waitForTimeout(1000);
  const s3 = reports.items.find((x) => x.id === "s3");
  t("auto-reply on: a message waiting 2+ minutes is answered by Gemma 4", s3?.status === "answered" && s3.by === "Gemma 4" && gemmaN > n0, JSON.stringify(s3));
  reports.items.push({ id: "s4", at: iso(1e4), kind: "support", text: "isa pa pong tanong", status: "open", lang: "tl" }); await p.waitForTimeout(9000);
  t("auto-reply waits: a fresh message (under 2 minutes) is left for the Super Admin", reports.items.find((x) => x.id === "s4")?.status === "open");
  // 🔟 up to 10 answers for one saved question (owner, 2026-12-22: "box answer 1,2,…10")
  t("shared answer memory shows 10 answer boxes", (await p.$$("#memAs textarea")).length === 10);
  await p.fill("#memQ", "paano mag-backup"); await p.fill("#memA", "Buksan ang Settings → Backup."); await p.click("#memGemma10");
  await p.waitForFunction(() => document.querySelector("#memA10").value.length > 3);
  await p.click("#memSave"); await p.waitForTimeout(500);
  const mb = (docs["network/answers"]?.items || []).find((x) => x.q === "paano mag-backup");
  t("✨ Fill 2–10 writes 9 more ways; Save keeps all 10, Answer 1 first", mb?.alts?.length === 10 && mb.a === "Buksan ang Settings → Backup." && mb.alts[9].includes("Paraan 10"), JSON.stringify(mb));
  await p.locator("#mem .rep", { hasText: "paano mag-backup" }).getByRole("button", { name: "Edit" }).click();
  t("Edit loads all 10 answers back into the boxes", (await p.inputValue("#memA10")).includes("Paraan 10") && (await p.inputValue("#memA")) === "Buksan ang Settings → Backup.");
  t("no page errors", !errs.length, errs.join(" / "));
  const pm = await b.newPage({ viewport: { width: 390, height: 844 } }); await pm.goto(URL0);
  t("phone width: no sideways scroll", await pm.evaluate(() => document.documentElement.scrollWidth <= 390));
  t("header links the claude.ai Super Admin screens", await p.locator("#mvpAdminBtn").isVisible() && (await p.locator("#mvpAdminBtn").getAttribute("href")) === "https://claude.ai/artifact/8JVsaCApj6gs8P2kSzpASY#admin");
  console.log(`\n${ok} pass, ${bad} fail`); await b.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });

// Usage: build the offline edition, serve it, then: node scripts/offline-edition/desktest.js http://127.0.0.1:PORT/app/index.html
// Text Scan read by Gemma 4 on the Super Admin's own computer (mocked KELSON hub; the test plays the computer).
const { chromium } = require("playwright");
const URL0 = process.argv[2]; let ok = 0, bad = 0; const t = (n, c, x) => { c ? ok++ : bad++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : " | " + (x || ""))); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ serviceWorkers: "block" }), p = await ctx.newPage(), errs = [];
  p.on("pageerror", (e) => errs.push(String(e)));
  const calls = []; let online = true, job = null, polls = 0;
  await ctx.route("**/functions/v1/kw-read", (r) => r.fulfill({ status: 503, contentType: "application/json", body: '{"error":"not_set"}' }));
  await ctx.route("**/rest/v1/**", (r) => { const u = r.request().url(), body = JSON.parse(r.request().postData() || "{}"), name = (u.match(/rpc\/(kw_desk_\w+)/) || [])[1];
    const J = (s, v) => r.fulfill({ status: s, contentType: "application/json", body: JSON.stringify(v) });
    if (!name) return J(200, []);
    calls.push({ name, body });
    if (name === "kw_desk_state") return J(200, { online });
    if (name === "kw_desk_ask") { if (!online) return J(400, { message: "desk_off" }); job = { id: "j1", ...body }; polls = 0; return J(200, "j1"); }
    if (name === "kw_desk_result") { polls++; return J(200, polls < 2 ? { status: "busy", text: null } : { status: "done", text: "555 Tuna Adobo 8\n555 Tuna Afritada 2" }); }
    return J(200, null); });
  await p.goto(URL0); await p.waitForFunction(() => window.kwDesk && window.claude, null, { timeout: 30000 });
  t("signed out: not offered, nothing asked", !(await p.evaluate(() => kwDesk.ready())) && calls.length === 0);
  await p.evaluate(() => localStorage.setItem("kelson-hub-session", JSON.stringify({ access: "JWT", refresh: "r", exp: Date.now() + 3600e3, email: "t@example.com", uid: "u1", stores: [] })));
  await p.reload(); await p.waitForFunction(() => window.kwDesk, null, { timeout: 30000 });
  t("store owner (not Super Admin): not offered, nothing asked", !(await p.evaluate(() => kwDesk.ready())) && calls.length === 0);
  // set the store up like a person would, then sign in as the Super Admin
  await p.goto(URL0 + "#home-settings"); await p.reload(); await p.waitForSelector("#su-name", { timeout: 15000 });
  await p.fill("#su-name", "Test store"); await p.check("#su-consent"); await p.selectOption("#bdMonth", "08"); await p.selectOption("#bdDay", "05");
  await p.click("form.card button[type=submit]"); await p.waitForTimeout(1500);
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem("kelson-hub-session")); s.admin = true; localStorage.setItem("kelson-hub-session", JSON.stringify(s)); });
  await p.goto(URL0 + "#home"); await p.reload(); await p.waitForFunction(() => window.kwDesk, null, { timeout: 30000 });
  t("Super Admin with the computer on: offered", await p.evaluate(() => kwDesk.ready()));
  await p.locator(".app", { hasText: "Scanner" }).click(); await p.waitForSelector("#scText");
  const png = await p.screenshot({ clip: { x: 0, y: 0, width: 300, height: 200 } }); require("fs").writeFileSync("/tmp/desk-note.png", png);
  const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.click("#scText")]); await fc.setFiles("/tmp/desk-note.png");
  await p.waitForSelector("#tsDeskWait", { timeout: 15000 }).then(() => t("wait note while the computer reads", true)).catch((e) => t("wait note while the computer reads", false, e.message));
  await p.waitForSelector("#tsFull", { timeout: 60000 }).catch(() => {});
  const view = await p.locator(".view").first().innerText().catch(() => "");
  const full = await p.inputValue("#tsFull").catch(() => p.textContent("#tsFull").catch(() => ""));
  t("text from the computer shown, labelled", /Tuna Adobo/.test(full + view) && /Read by KELSON AI on your computer|Binasa ng KELSON AI sa computer mo/.test(view), view.slice(0, 300));
  t("photo sent once as a shrunk JPEG, with the reading instruction", !!job && job.p_mime === "image/jpeg" && job.p_image.length > 100 && job.p_image.length < 800000 && /text only/i.test(job.p_prompt));
  t("no online reading server or Claude used for the note", !calls.some((c) => c.name === "kw-read"));
  // the computer goes away: the phone's own reader takes over
  online = false; await p.evaluate(() => { location.hash = "home"; }); await p.reload(); await p.waitForFunction(() => window.kwDesk, null, { timeout: 30000 });
  t("computer off: not offered", !(await p.evaluate(() => kwDesk.ready())));
  t("no page errors", errs.length === 0, errs.join(" | "));
  console.log(`\n${ok} pass, ${bad} fail`); await b.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });

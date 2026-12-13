// Usage: build the offline edition, serve it, then: node scripts/offline-edition/servertest.js http://127.0.0.1:PORT/app/index.html
// Mock-based check of the KELSON reading server path in the phone app (no real server, no real key).
const { chromium } = require("playwright");
const URL0 = process.argv[2]; let ok = 0, bad = 0; const t = (n, c) => { c ? ok++ : bad++; console.log((c ? "PASS " : "FAIL ") + n); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ serviceWorkers: "block" }), p = await ctx.newPage();
  const seen = []; let mode = "ready";
  await ctx.route("**/functions/v1/kw-read", async (r) => { const q = r.request(), body = JSON.parse(q.postData() || "{}");
    seen.push({ auth: q.headers()["authorization"], body });
    if (mode === "not_set") return r.fulfill({ status: 503, contentType: "application/json", body: '{"error":"not_set"}' });
    if (!body.images?.length) return r.fulfill({ status: 400, contentType: "application/json", body: '{"error":"images"}' });
    r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ text: "```json\n{\"text\":\"2 Lucky Me 30\"}\n```" }) }); });
  await ctx.route("**/rest/v1/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await p.goto(URL0); await p.waitForFunction(() => window.claude && window.kwReadServer, null, { timeout: 30000 });
  t("signed out: no sample, status signed_out", await p.evaluate(async () => (await window.claude.use("sample")) === null && kwReadServer.status() === "signed_out"));
  t("signed out: nothing sent", seen.length === 0);
  await p.evaluate(() => { localStorage.setItem("kelson-hub-session", JSON.stringify({ access: "JWT_TEST", refresh: "r", exp: Date.now() + 3600e3, email: "t@example.com", uid: "u1", stores: [] })); });
  await p.reload(); await p.waitForFunction(() => window.claude && window.kwReadServer, null, { timeout: 30000 });
  t("signed in: sample from the server", await p.evaluate(async () => !!(await window.claude.use("sample")) && kwReadServer.status() === "ready"));
  t("probe sends no photo, with the account token", seen.length === 1 && !seen[0].body.images && seen[0].auth === "Bearer JWT_TEST");
  t("probe cached (no second call)", await p.evaluate(async () => !!(await window.claude.use("sample"))) && seen.length === 1);
  t("text-only use refused on the phone (no chat use)", await p.evaluate(async () => { try { await (await window.claude.use("sample")).json("hi"); return false; } catch (e) { return e.code === "unavailable"; } }) && seen.length === 1);
  const r = await p.evaluate(async () => { const s = await window.claude.use("sample"); const c = document.createElement("canvas"); c.width = 4000; c.height = 3000; c.getContext("2d").fillRect(0, 0, 10, 10);
    const img = await new Promise((res) => c.toBlob(res, "image/png")); return s.json("Read this page", { images: [img] }); });
  t("json answer parsed", r?.text === "2 Lucky Me 30");
  const last = seen[seen.length - 1];
  t("photo sent as jpeg, shrunk", last.body.images?.[0]?.mime === "image/jpeg" && last.body.images[0].data.length < 400000 && last.body.json === true);
  mode = "not_set";
  t("server switched off: no sample, says not_set", await p.evaluate(async () => !(await kwReadServer.check()) && kwReadServer.status() === "not_set" && (await window.claude.use("sample")) === null));
  console.log(`\n${ok} pass, ${bad} fail`); await b.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });

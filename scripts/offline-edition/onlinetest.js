// Usage: build the offline edition, serve it, then: node scripts/offline-edition/onlinetest.js http://127.0.0.1:PORT/app/index.html
// Mock-based check of the opt-in online reader in the offline edition (no real key, no real network).
const { chromium } = require("playwright");
const URL0 = process.argv[2]; let ok = 0, bad = 0; const t = (n, c) => { c ? ok++ : bad++; console.log((c ? "PASS " : "FAIL ") + n); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ serviceWorkers: "block" }), p = await ctx.newPage();
  const seen = [];
  await ctx.route("https://generativelanguage.googleapis.com/**", async (r) => { const q = r.request(), body = JSON.parse(q.postData() || "{}"), key = q.headers()["x-goog-api-key"];
    seen.push({ url: q.url(), key, body, cookie: q.headers()["cookie"] });
    if (key !== "TESTKEY_aaaaaaaaaaaaaaaaaaaaaaaaaa") return r.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: { message: "API key not valid." } }) });
    const json = body.generationConfig?.responseMimeType === "application/json";
    r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: json ? "```json\n{\"lines\":[{\"name\":\"Lucky Me Pancit Canton\",\"qty\":2,\"price\":15}],\"sure\":true}\n```" : "OK" }] } }] }) }); });
  await p.goto(URL0); await p.waitForFunction(() => window.kwOnlineKey && window.claude, null, { timeout: 30000 });
  t("no key: sample is null", await p.evaluate(async () => (await window.claude.use("sample")) === null));
  t("bad key refused, not stored", await p.evaluate(async () => { try { await kwOnlineKey.set("WRONGKEY_bbbbbbbbbbbbbbbbbbbbbb"); return false; } catch (e) { return e.code === "bad_key" && !(await kwOnlineKey.has()); } }));
  t("junk key rejected locally", await p.evaluate(async () => { try { await kwOnlineKey.set("x y"); return false; } catch (e) { return e.code === "bad_key"; } }));
  const n0 = seen.length;
  t("good key saved", await p.evaluate(async () => (await kwOnlineKey.set("TESTKEY_aaaaaaaaaaaaaaaaaaaaaaaaaa")) && (await kwOnlineKey.has())));
  t("key not in localStorage", await p.evaluate(() => !Object.keys(localStorage).some((k) => (localStorage.getItem(k) || "").includes("TESTKEY"))));
  t("key not in synced docs outbox", await p.evaluate(() => !JSON.stringify(localStorage.getItem("kelson-hub-outbox") || "").includes("online")));
  t("kwOnlineKey has no getter for the key", await p.evaluate(() => !Object.values(kwOnlineKey).some((f) => String(f).includes("return k;"))));
  const r = await p.evaluate(async () => { const s = await window.claude.use("sample"); const c = document.createElement("canvas"); c.width = 3000; c.height = 2000; c.getContext("2d").fillRect(0, 0, 10, 10);
    const img = await new Promise((res) => c.toBlob(res, "image/png")); return s.json("Read this receipt", { images: [img], modelTier: "default" }); });
  t("json parsed (code fence stripped)", r?.lines?.[0]?.qty === 2);
  const last = seen[seen.length - 1];
  t("key in header, not URL", last.key && !last.url.includes("TESTKEY") && !last.cookie);
  t("image sent shrunk as jpeg", last.body.contents[0].parts[1]?.inline_data?.mime_type === "image/jpeg");
  t("temperature 0 + json mode", last.body.generationConfig.temperature === 0 && last.body.generationConfig.responseMimeType === "application/json");
  t("default model", /models\/gemini-2\.5-flash:generateContent$/.test(last.url));
  t("model setting", await p.evaluate(() => kwOnlineKey.model("my-model-1") === "my-model-1" && kwOnlineKey.model("bad model!") === "gemini-2.5-flash"));
  console.log(`\n${ok} pass, ${bad} fail`); await b.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });

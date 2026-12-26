// 📦 GS1 pack photos + fingerprints in the terminal (owner, 2026-12-26: "built it inside super admin terminal"): the panel loads the GS1 list,
// finds each pack photo (from the list, else Open Food / Beauty / Products Facts by barcode), makes its fingerprint with the same reader and steps
// as the KELSON app, and saves network/gs1ph-<k>. Mocked hub and photo sites; the reader files are the site's (G=<gh-pages checkout>).
// Usage: serve admin-terminal/ (python3 -m http.server 8790), then G=<gh-pages> [APPFP=<file with the app's fingerprint of real-can.png>]
//        node admin-terminal/gs1test.js http://127.0.0.1:8790/index.html
const { chromium } = require("playwright"); const fs = require("fs"), path = require("path");
const URL0 = process.argv[2], G = process.env.G, ROOT = path.join(__dirname, ".."); let ok = 0, bad = 0;
const t = (n, c, x) => { c ? ok++ : bad++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : " | " + String(x || "").slice(0, 400))); };
if (!G) { console.log("SKIP set G=<gh-pages checkout> (photo reader files)"); process.exit(0); }
const list = { items: [["4800016644504", "", "sample corned beef 150g", "150 g", "Canned goods", 1095, "480/001/664/4504/front_en.3.400.jpg"],
  ["4800024101112", "", "sample sardines 155g", "155 g", "Canned goods", 1095], ["4801234567897", "", "sample soap", "", "Personal care", 1095], ["123", "", "no barcode", "", "Others", 30]] };
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1400, height: 1000 } }); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const docs = {}, api = []; let imgs = 0;
  // a pack a store's phone couldn't name (owner, 2026-12-26), as the phone sends it
  const CAN = "data:image/png;base64," + fs.readFileSync(path.join(ROOT, "scripts/mvptest/harness/real-can.png")).toString("base64");
  docs["reports/SID1/shelf/unknown"] = { items: [{ id: "u1", at: "2026-12-26T01:00:00Z", img: CAN, hint: "555 Tuna Mechado", country: "PH" }] };
  await p.route("http://127.0.0.1:8080/**", (r) => r.abort());
  await p.route("**/app/tf/tf.min.js", (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, "vendor/tensorflow-tfjs-4.22.0/tf.min.js")), contentType: "text/javascript" }));
  await p.route("**/ai/pf4/*", (r) => r.fulfill({ body: fs.readFileSync(path.join(G, "ai/pf4", path.basename(new URL(r.request().url()).pathname))) }));
  await p.route("**/app/gs1/ph-skus.json", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify(list) }));
  await p.route(/images\.open(food|beauty|products)facts\.org/, (r) => { imgs++; r.fulfill({ body: fs.readFileSync(path.join(ROOT, "scripts/mvptest/harness/real-can.png")), contentType: "image/png", headers: { "access-control-allow-origin": "*" } }); });
  await p.route(/world\.open(food|beauty|products)facts\.org\/api/, (r) => { const u = r.request().url(); api.push(u);
    const found = /openbeautyfacts/.test(u) && /4800024101112/.test(u);
    r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(found ? { status: 1, product: { image_front_url: "https://images.openbeautyfacts.org/images/products/480/002/410/1117/front_en.5.400.jpg" } } : { status: 0 }) }); });
  await p.route("**/auth/v1/token**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ access_token: "JWT_ADMIN", refresh_token: "rt", expires_in: 3600, user: { email: "admin@example.com" } }) }));
  await p.route("**/rest/v1/rpc/kw_admin_overview", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ accounts: 1, phones: 1, phones_active_7d: 1, reports_7d: 0, hub_stores: 1, credit_waiting: 0, reads_today: 0, reads_ok_today: 0, claude_on: false }) }));
  await p.route("**/rest/v1/rpc/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await p.route("**/rest/v1/kw_docs**", (r) => { const u = decodeURIComponent(r.request().url()), m = r.request().method();
    if (m === "POST") { const d = JSON.parse(r.request().postData()); docs[d.path] = d.data; return r.fulfill({ status: 201, body: "" }); }
    if (/path=eq\.network\/skus/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(docs["network/skus"] ? [{ data: docs["network/skus"] }] : []) });
    if (/path=like\.reports/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(Object.entries(docs).filter(([k]) => /^reports\//.test(k)).map(([path, data]) => ({ path, data }))) });
    if (/path=in\.\(network\/gs1ph/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(Object.entries(docs).map(([path, data]) => ({ path, data }))) });
    r.fulfill({ status: 200, contentType: "application/json", body: "[]" }); });
  await p.route("**/rest/v1/kw_owners**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await p.route("**/functions/v1/**", (r) => r.fulfill({ status: 503, contentType: "application/json", body: '{"error":"off"}' }));
  await p.goto(URL0);
  await p.fill("#siEmail", "admin@example.com"); await p.fill("#siPass", "password123"); await p.click("#siBtn");
  await p.waitForSelector("#tiles .tile"); await p.waitForTimeout(1500);
  t("the GS1 panel is in the terminal and the Super Admin (claude.ai) button and card are gone (owner, 2026-12-26)", await p.evaluate(() => !!document.getElementById("gs1Panel") && !document.getElementById("mvpAdminCard") && !document.getElementById("mvpAdminBtn")));
  await p.click("#gs1Go");
  await p.waitForFunction(() => /▶ Start/.test(document.getElementById("gs1Go").textContent) && !/Loading|Working/.test(document.getElementById("gs1Status").textContent), null, { timeout: 120000 }).catch(() => {});
  const all = Object.assign({}, ...Object.values(docs).map((d) => d.items || {})), a = all["4800016644504"], s2 = all["4800024101112"];
  t("a product with a photo in the list gets its fingerprint (960 numbers)", a && atob(a.ems[0]).length === 960 && /images\.openfoodfacts\.org/.test(a.ph), JSON.stringify(a || {}).slice(0, 200));
  t("a product without one is looked up by barcode on the next site", s2 && /openbeautyfacts/.test(s2.ph) && s2.phSrc === "Open Beauty Facts" && atob(s2.ems[0]).length === 960, JSON.stringify(s2 || {}).slice(0, 200));
  t("a product no site has is remembered and left out (not saved)", !all["4801234567897"] && await p.evaluate(() => !!JSON.parse(localStorage.getItem("kw-admin-gs1none") || "{}")["4801234567897"]));
  t("a code with a wrong check digit or no barcode is never looked up", !api.some((u) => /\/123\.json/.test(u)) && !all["123"]);
  t("saved in the shared doc each phone reads (network/gs1ph-<last 2 digits % 40>)", !!docs["network/gs1ph-" + (4 % 40)] && !!docs["network/gs1ph-" + (12 % 40)], Object.keys(docs).join(","));
  const st = await p.textContent("#gs1Status"); t("status counts done and no-photo", /2 done/.test(st) && /1 with no photo/.test(st), st);
  if (process.env.APPFP) { const appfp = fs.readFileSync(process.env.APPFP, "utf8").trim(); const cos = await p.evaluate(([x, y]) => { const d = (s) => Int8Array.from(atob(s), (c) => (c.charCodeAt(0) << 24) >> 24); const a = d(x), b = d(y); let n = 0, aa = 0, bb = 0; for (let i = 0; i < a.length; i++) { n += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i]; } return n / Math.sqrt(aa * bb); }, [a.ems[0], appfp]);
    t(`the same photo gives the same fingerprint as the KELSON app (cosine ${cos.toFixed(4)})`, cos > 0.999, cos); }
  await p.click("#skuBtn"); await p.waitForTimeout(800);
  const ovb = await p.evaluate(() => { const r = document.getElementById("skuOv").getBoundingClientRect(); return [getComputedStyle(document.getElementById("skuOv")).display, Math.round(r.width), Math.round(r.height), innerWidth, innerHeight]; });
  t("📦 SKU Universe in the header opens the tiles full screen (owner's request)", ovb[0] === "flex" && ovb[1] === ovb[3] && ovb[2] === ovb[4], JSON.stringify(ovb));
  const tl = await p.$$eval("#gs1Tiles .gs1Tile", (a) => a.map((e) => ({ img: !!e.querySelector("img"), t: e.innerText })));
  t("every GS1 product shows as a tile with its photo, ✓ Fingerprint, GS1 code and category (owner's POS look)", tl.length === 3 && tl.filter((x) => x.img).length === 2 && /✓ Fingerprint/.test(tl[0].t) && /GS1 4800016644504/.test(tl[0].t) && /Canned goods/.test(tl[0].t) && /📷 No photo/.test(tl[2].t), JSON.stringify(tl).slice(0, 400));
  const rail = await p.$$eval("#gs1Rail button", (a) => a.map((e) => e.innerText.replace(/\s+/g, " ")));
  t("category rail with counts", rail.length === 6 && /From stores 1/.test(rail.join("|")) && /Added 0/.test(rail.join("|")) && /All 3/.test(rail[0]) && /Canned goods 2/.test(rail.join("|")), rail.join("|"));
  await p.fill("#gs1Find", "soap"); await p.waitForTimeout(500); t("search finds by name", (await p.$$eval("#gs1Tiles .gs1Tile", (a) => a.length)) === 1); await p.fill("#gs1Find", ""); await p.waitForTimeout(500);
  // a second run does nothing new
  // the edit section: a product no site has gets the team's own photo, its fingerprint, and leaves "📷 No photo"
  const noBtn = await p.$$eval("#gs1Rail button", (a) => a.map((e) => e.innerText.replace(/\s+/g, " ")).find((t) => /No photo/.test(t)) || "");
  await p.evaluate(() => [...document.querySelectorAll("#gs1Rail button")].find((b) => /No photo/.test(b.innerText)).click()); await p.waitForTimeout(300);
  const noTiles = await p.$$eval("#gs1Tiles .gs1Tile", (a) => a.map((e) => e.innerText));
  t("📷 No photo filter lists only products with no photo", /No photo 1/.test(noBtn) && noTiles.length === 1 && /4801234567897/.test(noTiles[0]), noBtn + " | " + noTiles.join("|").slice(0, 200));
  await p.click("#gs1Tiles .gs1Tile"); await p.waitForSelector("#gsEd #gsEdUp");
  await p.setInputFiles("#gsEdFile", path.join(ROOT, "scripts/mvptest/harness/real-can.png"));
  await p.waitForFunction(() => /Fingerprint made|could not/.test(document.getElementById("gsEdSt")?.textContent || ""), null, { timeout: 30000 }).catch(() => {});
  const ed = docs["network/gs1ph-" + (97 % 40)]?.items?.["4801234567897"] || {}, est = await p.textContent("#gsEdSt");
  t("an uploaded photo is saved (240 px) with its fingerprint in the phones' doc", /^data:image\/jpeg/.test(ed.ph || "") && ed.own === 1 && (ed.ems || []).length === 1 && /Fingerprint made/.test(est), est + " " + JSON.stringify(ed).slice(0, 120));
  const after = await p.$$eval("#gs1Rail button", (a) => a.map((e) => e.innerText.replace(/\s+/g, " ")).find((t) => /No photo/.test(t)) || "");
  t("…and the product leaves the No photo list", /No photo 0/.test(after) && (await p.$$eval("#gs1Tiles .gs1Tile", (a) => a.length)) === 0, after);
  await p.click("#gsEd button:has-text('Close')");
  // ❓ From stores: the team names a pack a store's phone couldn't read; it becomes a new SKU universe product with photo + fingerprint
  await p.click("#gs1RailUnk"); await p.waitForTimeout(300);
  const ut = await p.$$eval("#gs1Tiles .gs1Tile", (a) => a.map((e) => e.innerText));
  t("❓ From stores lists the packs stores sent, with the phone's hint", ut.length === 1 && /555 Tuna Mechado/.test(ut[0]) && /USER\d+ · K-/.test(ut[0]), ut.join("|"));
  await p.click("#gs1Tiles .gs1Tile"); await p.waitForSelector("#gsNew .gsNewSave");
  await p.fill("#gsNew .gsNewName", "555 Tuna Mechado 155g"); await p.click("#gsNew .gsNewSave");
  await p.waitForFunction(() => /✓|Could not/.test(document.querySelector("#gsNew .gsNewSt")?.textContent || ""), null, { timeout: 30000 }).catch(() => {});
  const nst = await p.textContent("#gsNew .gsNewSt"), sk = (docs["network/skus"]?.items || []).find((x) => /Mechado/.test(x.name)) || {};
  t("…saved as a checked SKU universe product with a small photo and its fingerprint (phones read it offline)", sk.ok === true && /^data:image\/jpeg/.test(sk.ph || "") && (sk.ems || []).length === 1 && /fingerprint made/.test(nst), nst + " " + JSON.stringify(sk).slice(0, 160));
  await p.click("#gsNew button:has-text('Close')"); await p.waitForTimeout(200);
  const rail2 = await p.$$eval("#gs1Rail button", (a) => a.map((e) => e.innerText.replace(/\s+/g, " ")).join("|"));
  t("…and it leaves From stores and shows under 🆕 Added", /From stores 0/.test(rail2) && /Added 1/.test(rail2), rail2);
  // 📤 Upload photos: each photo becomes a card named from its file name (editable); saving the same name again adds a view, not a second product
  const up = path.join(require("os").tmpdir(), "Lucky_Me-Pancit-Canton.png"); fs.copyFileSync(path.join(ROOT, "scripts/mvptest/harness/real-can.png"), up);
  await p.setInputFiles("#skuUpFile", [up]); await p.waitForSelector("#gsNew .gsNewName");
  const nm = await p.inputValue("#gsNew .gsNewName");
  t("📤 Upload photos: the name comes from the file name and can be edited", nm === "Lucky Me Pancit Canton", nm);
  await p.fill("#gsNew .gsNewName", "555 Tuna Mechado 155g"); await p.click("#gsNew .gsNewSave");
  await p.waitForFunction(() => /✓|Could not/.test(document.querySelector("#gsNew .gsNewSt")?.textContent || ""), null, { timeout: 30000 }).catch(() => {});
  const sk2 = (docs["network/skus"]?.items || []).filter((x) => /Mechado/.test(x.name));
  t("…a name already in the SKU universe adds one more fingerprint view (no duplicate)", sk2.length === 1 && (sk2[0].ems || []).length === 2, JSON.stringify(sk2.map((x) => [x.name, (x.ems || []).length])));
  await p.click("#gsNew button:has-text('Close')");
  // ➕ New product with a GS1 barcode the list has: the photo goes to that product
  await p.click("#skuNew"); await p.waitForSelector("#gsNew .gsNewCode"); await p.fill("#gsNew .gsNewName", "x"); await p.fill("#gsNew .gsNewCode", "4801234567890"); await p.click("#gsNew .gsNewSave");
  await p.waitForFunction(() => /✓|Could not/.test(document.querySelector("#gsNew .gsNewSt")?.textContent || ""), null, { timeout: 10000 }).catch(() => {});
  t("➕ New product checks the barcode's last digit", /doesn't check out/.test(await p.textContent("#gsNew .gsNewSt")), await p.textContent("#gsNew .gsNewSt"));
  await p.click("#gsNew button:has-text('Close')"); await p.evaluate(() => [...document.querySelectorAll("#gs1Rail button")][0].click());
  await p.keyboard.press("Escape"); await p.waitForTimeout(300); t("Esc / ✕ closes it", await p.evaluate(() => getComputedStyle(document.getElementById("skuOv")).display === "none"));
  const before = api.length; imgs = 0; await p.click("#gs1Go"); await p.waitForTimeout(4000);
  t("a second run skips what is done and the remembered no-photo products", api.length === before && imgs === 0, api.length - before + " / " + imgs);
  // photos the computer can't read: shown with ⚠ and the run stops early with a plain reason
  await p.evaluate(() => localStorage.removeItem("kw-admin-gs1none"));
  for (const k of Object.keys(docs)) delete docs[k];
  await p.route(/images\.open(food|beauty|products)facts\.org/, (r) => r.abort());
  await p.click("#gs1Check"); await p.waitForTimeout(800); await p.click("#gs1Go");
  await p.waitForFunction(() => /▶ Start/.test(document.getElementById("gs1Go").textContent) && !/Loading|Working/.test(document.getElementById("gs1Status").textContent), null, { timeout: 60000 }).catch(() => {});
  const st2 = await p.textContent("#gs1Status"), pt2 = await p.textContent("#gs1Pics");
  const live = await p.evaluate(() => [document.getElementById("skuOvRun").style.display, document.querySelectorAll("#skuOvLive > div").length]);
  t("the photos being worked on show at the top of SKU Universe (owner: \"moving photos\")", live[0] !== "none" && live[1] >= 1, JSON.stringify(live));
  await p.evaluate(() => document.getElementById("skuOvHide").click()); await p.waitForTimeout(200); const hid = await p.evaluate(() => getComputedStyle(document.getElementById("skuOvLive")).display);
  await p.evaluate(() => document.getElementById("skuOvHide").click()); await p.waitForTimeout(200); const shown = await p.evaluate(() => getComputedStyle(document.getElementById("skuOvLive")).display);
  t("🙈 Hide / 👁 Show the moving photos (owner)", hid === "none" && shown === "flex", hid + " " + shown);
  t("a blocked photo shows ⚠ photo blocked and the status says so", /photo blocked/.test(pt2) && /could not be read|blocked/.test(st2), st2 + " | " + pt2.slice(0, 200));
  t("no page errors", !errs.length, errs.join(" | "));
  console.log(bad ? `${bad} FAILED` : `ALL PASS (${ok})`); b.close().catch(() => {}); process.exit(bad ? 1 : 0); })();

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
    if (/path=like\.visual\/\*/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(Object.entries(docs).filter(([k]) => /^visual\//.test(k)).map(([path, data]) => ({ path, data }))) });
    if (/path=eq\.visualph\//.test(u)) { const k = u.match(/path=eq\.(visualph\/[^&]+)/)[1]; return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(docs[k] ? [{ data: docs[k] }] : []) }); }
    if (/top=eq\.stores/.test(u) && /add:data->learned->add/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([
      { path: "stores/SID1", add: [["Phone Soap Bar 90g", "4801234567897", "90g", "gs1"], ["Kakanin Pack", "STORE-QR-77", "", "qr"], ["Pay me", "00020101021228", "", "qr"],
        ["Mega Noodles Chicken 55g", "4809990001112", "55g", "gs1"], ["Choco Wafer", "4809990002225", "", "gs1"], ["Fizz Cola 1L", "4809990003339", "1L", "bad"], ["Sample Sardines", "4800024101112", "155g", "gs1"]] },
      { path: "stores/SID2", add: [["Kakanin pack big", "STORE-QR-77", "", "qr"], ["Juan 09171234567", "1234567", "", "barcode"],
        ["mega noodles chicken", "4809990001112", "55 g", "gs1"], ["Laundry Bar", "4809990002225", "", "gs1"], ["Fizz Cola 1L", "4809990003339", "1L", "bad"]] },
      { path: "stores/DEMO", sample: true, add: [["Demo Only Snack", "55511", "", "barcode"]] }]) });
    if (/top=eq\.stores/.test(u) && /items:data->items/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([
      { path: "stores/SID1", items: [{ name: "sample soap", bc: "4801234567897", s30: 5 }, { name: "sample corned beef 150g", bc: "4800016644504", s30: 40 }] },
      { path: "stores/SID2", items: [{ name: "Sample Soap", bc: null, s30: 2 }] }, { path: "stores/DEMO", sample: true, items: [{ name: "sample soap", bc: "4801234567897", s30: 900 }] }]) });
    if (/path=eq\.network\/skus/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(docs["network/skus"] ? [{ data: docs["network/skus"] }] : []) });
    if (/path=like\.reports/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(Object.entries(docs).filter(([k]) => /^reports\//.test(k)).map(([path, data]) => ({ path, data }))) });
    if (/path=in\.\(network\/gs1ph/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(Object.entries(docs).map(([path, data]) => ({ path, data }))) });
    r.fulfill({ status: 200, contentType: "application/json", body: "[]" }); });
  await p.route("**/rest/v1/kw_owners**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await p.route("**/functions/v1/**", (r) => r.fulfill({ status: 503, contentType: "application/json", body: '{"error":"off"}' }));
  const cl = [];
  await p.route("**/functions/v1/kw-admin-ai", (r) => { const b = JSON.parse(r.request().postData() || "{}"); cl.push({ task: b.task, n: (b.images || []).length });
    const text = b.task === "shelf" ? JSON.stringify([{ shelf: 1, brand: "sample", name: "sample corned beef", size: "150g", category: "Canned goods", count: 6, box_2d: [50, 50, 500, 400] },
      { shelf: 2, brand: "555", name: "555 Tuna Mechado", size: "155g", category: "Canned goods", count: 4, box_2d: [500, 50, 950, 400] }, { shelf: 3, brand: "Hokkaido", name: "Hokkaido Mackerel", size: "155g", category: "Canned goods", count: 3, box_2d: [100, 500, 600, 950] }])
      : JSON.stringify([{ i: 1, brand: "Wow", name: "Wow Ulam Pork Adobo", size: "155g", category: "Canned goods" }]);
    r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ text }) }); });
  await p.addInitScript(() => { if (!sessionStorage.getItem("autoTest")) localStorage.setItem("kw-admin-shelfadd", "off"); });  // the store-shelf auto-add is checked in its own step
  await p.goto(URL0);
  await p.fill("#siEmail", "admin@example.com"); await p.fill("#siPass", "password123"); await p.click("#siBtn");
  await p.waitForSelector("#tiles .tile"); await p.waitForTimeout(1500);
  t("the GS1 panel is in the terminal and the Super Admin (claude.ai) button and card are gone (owner, 2026-12-26)", await p.evaluate(() => !!document.getElementById("gs1Panel") && !document.getElementById("mvpAdminCard") && !document.getElementById("mvpAdminBtn")));
  // owner, 2026-12-27 (screenshot): "App tour" and "Super Admin" crossed out; Stores & areas sits beside SKU Universe; its 3 cards in one row; 📥 Import there
  t("header: no App tour, no Super Admin button; 🛡 Stores & areas right after 📦 SKU Universe; 📥 Import data file in Stores & areas", await p.evaluate(() => !document.getElementById("tourBtn")
    && ![...document.querySelectorAll("header button,header a")].some((b) => b.textContent.trim() === "🛡 Super Admin")
    && document.getElementById("skuBtn").nextElementSibling?.id === "saBtn" && /Stores & areas/.test(document.getElementById("saBtn").textContent)
    && !!document.getElementById("saImport") && !!document.getElementById("saPanelImport")));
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
  // 🏪 Store shelves opens first (owner, 2026-12-27): products from the store shelf photos, grouped by company, GS1 ones first, + the company's other products
  await p.waitForSelector("#gsShelfHead"); const shHead = await p.textContent("#gsShelfHead"), shCo = await p.$$eval(".gsShelfCo", (a) => a.map((e) => e.innerText));
  t("🏪 Store shelves opens first: shelf products grouped by company, GS1 ones first", /^🏪/.test(await p.locator("#gs1Rail button").first().innerText()) && /products seen on the surveyed stores' shelves/.test(shHead) && shCo.length > 10 && /Century Pacific Food/.test(shCo[0]), shCo.slice(0, 3).join(" | "));
  await p.locator(".gsCoMoreBtn").first().click(); await p.waitForTimeout(300);
  t("…each company lists its other products (GS1 list + known lines with no code yet)", await p.locator(".gsCoLine").count() > 0, await p.locator(".gsCoMoreBtn").first().innerText());
  const lp = await p.evaluate(() => { const J = JSON.parse(document.getElementById("kwShelfSkus").textContent), v = Object.values(J.lp || {}); return [v.length, v.filter((x) => /^(?:[bp]:)?[\w./-]+\.(?:jpg|png|webp)$/.test(x)).length]; });
  t("store-shelf products carry pack photos found on Open Food Facts by name (owner, 2026-12-28: \"Can we add photos for now\"), every path a picture link", lp[0] > 0 && lp[0] === lp[1], JSON.stringify(lp));
  const lcOk = await p.evaluate(() => { const J = JSON.parse(document.getElementById("kwShelfSkus").textContent), ok = (c) => { if (!/^\d{8}$|^\d{12,14}$/.test(c)) return false; const d = [...c].map(Number), last = d.pop(); let s = 0; d.reverse().forEach((x, i) => { s += x * (i % 2 ? 1 : 3); }); return (10 - (s % 10)) % 10 === last; }; const v = Object.values(J.lc || {}).map((x) => x[0]); return [v.length, v.filter(ok).length, new Set(v).size]; });
  t("barcodes found by name for shelf, FMCG and company lines (owner, 2026-12-28: \"barcode first next photo\"): every check digit right, one product per barcode", lcOk[0] > 100 && lcOk[0] === lcOk[1] && lcOk[0] === lcOk[2], JSON.stringify(lcOk));
  t("…and ➕ Add all offers the ones without GS1", /➕ Add all \d+ without GS1/.test(await p.textContent("#gsShelfAddAll")));
  await p.evaluate(() => [...document.querySelectorAll("#gs1Rail button")].find((b) => /All/.test(b.innerText)).click()); await p.waitForTimeout(300);
  const tl = await p.$$eval("#gs1Tiles .gs1Tile", (a) => a.map((e) => ({ img: !!e.querySelector("img"), t: e.innerText })));
  t("every GS1 product shows as a tile with its photo, ✓ Fingerprint, GS1 code and category (owner's POS look)", tl.length === 3 && tl.filter((x) => x.img).length === 2 && /✓ Fingerprint/.test(tl[0].t) && /GS1 4800016644504/.test(tl[0].t) && /Canned goods/.test(tl[0].t) && /📷 No photo/.test(tl[2].t), JSON.stringify(tl).slice(0, 400));
  const rail = await p.$$eval("#gs1Rail button", (a) => a.map((e) => e.innerText.replace(/\s+/g, " ")));
  t("category rail with counts", rail.length === 11 && /Store shelves/.test(rail[0]) && /Needs update 0/.test(rail.join("|")) && /Store photos 0/.test(rail.join("|")) && /From stores 1/.test(rail.join("|")) && /Added 0/.test(rail.join("|")) && /All 3/.test(rail[2]) && /From phones/.test(rail[1]) && /Canned goods 2/.test(rail.join("|")), rail.join("|"));
  await p.fill("#gs1Find", "soap"); await p.waitForTimeout(500); t("search finds by name", (await p.$$eval("#gs1Tiles .gs1Tile", (a) => a.length)) === 1); await p.fill("#gs1Find", ""); await p.waitForTimeout(500);
  // owner, 2026-12-26: "add button arange by FAST MOVING ( show no finger print ) COMPANY / sku SKU without Finger print"
  await p.click("#gs1Sort button[data-s='fast']"); await p.waitForFunction(() => document.querySelector("#gs1Tiles .gsSold"), null, { timeout: 5000 }).catch(() => {});
  const fm = await p.$$eval("#gs1Tiles .gs1Tile", (a) => a.map((e) => e.innerText.replace(/\s+/g, " ")));
  t("🔥 Fast moving · no fingerprint: only SKUs without a fingerprint, with units sold in 30 days across stores (barcode + name, demo stores left out)", fm.length === 1 && /sample soap/.test(fm[0]) && /7 sold in 30 days · 2 stores/.test(fm[0]) && /from 2 stores/.test(await p.textContent("#gs1SortNote")), JSON.stringify(fm) + " | " + await p.textContent("#gs1SortNote"));
  await p.click("#gs1Sort button[data-s='co']"); await p.waitForTimeout(300);
  const co = await p.$$eval("#gs1Tiles > *", (a) => a.map((e) => e.className + ":" + e.innerText.replace(/\s+/g, " ").slice(0, 40)));
  t("🏢 Company / SKU: grouped by company / brand with a heading per group", co.filter((x) => /^gsCoHead/.test(x)).length === 1 && /Sample · 3 SKUs/.test(co[0]) && co.length === 4, JSON.stringify(co));
  await p.click("#gs1Sort button[data-s='nofp']"); await p.waitForTimeout(300);
  const nf = await p.$$eval("#gs1Tiles .gs1Tile", (a) => a.map((e) => e.innerText));
  t("🧩 SKU without fingerprint: only those, A to Z", nf.length === 1 && /sample soap/.test(nf[0]), JSON.stringify(nf));
  await p.click("#gs1Sort button[data-s='nofp']"); await p.waitForTimeout(300);
  t("tapping it again goes back to all", (await p.$$eval("#gs1Tiles .gs1Tile", (a) => a.length)) === 3 && await p.evaluate(() => document.getElementById("gs1SortNote").style.display === "none"));
  // owner, 2026-12-26: stores' shelf photos uploaded to the Super Admin hub (not claude.ai), marked (demo), 🙈 Hide demo; a tab of photos to check; finished → store history
  const exp = { kind: "kelson-visual", v: 1, from: "KELSON MVP (claude.ai) · Super Admin → Vision → Visual inventory", stores: [
    { id: "sample-a", name: "Sample Store A", barangay: "Sample Barangay", city: "Sample City", folder: "sample folder", photos: [{ id: "p1", file: "shelf1.jpg", date: "2026-11-10", items: [{ name: "sample corned beef 150g", facings: 2, box: [0.1, 0.1, 0.2, 0.2] }], th: CAN }, { id: "p2", file: "shelf2.jpg", date: "2026-11-11", items: [], th: CAN }] },
    { id: "sample-b", name: "Sample Store B (demo)", barangay: "", city: "Sample City", photos: [{ id: "p3", file: "shelf3.jpg", date: "2026-11-12", items: [] }] }], photos: { p1: CAN, p2: CAN } };
  fs.writeFileSync("/tmp/kw-vis-test.json", JSON.stringify(exp));
  await p.evaluate(() => [...document.querySelectorAll("#gs1Rail button")].find((b) => /Store photos/.test(b.innerText)).click()); await p.waitForTimeout(400);
  await p.setInputFiles("#visFile", "/tmp/kw-vis-test.json"); await p.waitForFunction(() => /uploaded to the KELSON hub/.test(document.getElementById("gs1SortNote").textContent), null, { timeout: 15000 }).catch(() => {});
  const vt = await p.$$eval("#gs1Tiles .visTile", (a) => a.map((e) => e.innerText.replace(/\s+/g, " ")));
  t("📥 Import: the stores' shelf photos go to the KELSON hub (visual/ + visualph/, Super Admin only), each store marked (demo) once", !!docs["visual/sample-a"] && docs["visual/sample-a"].name === "Sample Store A (Demo)" && docs["visual/sample-b"].name === "Sample Store B (Demo)" && !!docs["visualph/p1"]?.ph && vt.length === 3, JSON.stringify(vt) + " " + Object.keys(docs).filter((k) => /^visual/.test(k)).join(","));
  t("…each photo says where it came from and where it goes", /From: KELSON MVP \(claude\.ai\)/.test(vt[0]) && /Goes to: KELSON hub · visual\/sample-a/.test(vt[0]) && /DEMO/.test(vt[0]) && /Sample Barangay, Sample City/.test(vt[0]), vt[0]);
  await p.click("#visHideDemo"); await p.waitForTimeout(300); const hidN = await p.$$eval("#gs1Tiles .visTile", (a) => a.length);
  await p.click("#visHideDemo"); await p.waitForTimeout(300);
  t("🙈 Hide demo hides the demo stores; 👁 Show demo brings them back", hidN === 0 && (await p.$$eval("#gs1Tiles .visTile", (a) => a.length)) === 3, String(hidN));
  await p.click("#gs1Tiles .visTile"); await p.waitForSelector("#gsCl #gsClDone", { timeout: 15000 }).catch(() => {});
  const ttl = await p.evaluate(() => document.querySelector("#gsCl h2")?.textContent || "");
  t("a tap opens Shelf check with that store's photo", /Sample Store A \(Demo\) · Sample Barangay, Sample City/.test(ttl) && await p.evaluate(() => !!document.querySelector("#gsClPv img")), ttl);
  await p.waitForFunction(() => !document.getElementById("gsClDone")?.disabled, null, { timeout: 30000 }).catch(() => {}); await p.click("#gsClDone"); await p.waitForTimeout(600);
  const left = await p.$$eval("#gs1Tiles .visTile", (a) => a.length);
  await p.evaluate(() => [...document.querySelectorAll("#gs1Rail button")].find((b) => /Store history/.test(b.innerText)).click()); await p.waitForTimeout(300);
  const hist = await p.$$eval("#gs1Tiles > *", (a) => a.map((e) => e.innerText.replace(/\s+/g, " ")));
  t("✓ Finished: the photo leaves Store photos and shows in 📚 Store history under the store's name and location", left === 2 && !!docs["visual/sample-a"].photos[0].done && hist.some((x) => /📚 Sample Store A \(Demo\) · Sample Barangay, Sample City · 1 photo finished/.test(x)) && hist.some((x) => /✓ Finished/.test(x)), left + " " + JSON.stringify(hist).slice(0, 300));
  await p.evaluate(() => [...document.querySelectorAll("#gs1Rail button")][0].click()); await p.waitForTimeout(300);
  // a second run does nothing new
  // the edit section: a product no site has gets the team's own photo, its fingerprint, and leaves "📷 No photo"
  const noBtn = await p.$$eval("#gs1Rail button", (a) => a.map((e) => e.innerText.replace(/\s+/g, " ")).find((t) => /No photo/.test(t)) || "");
  await p.evaluate(() => [...document.querySelectorAll("#gs1Rail button")].find((b) => /No photo/.test(b.innerText)).click()); await p.waitForTimeout(300);
  const noTiles = await p.$$eval("#gs1Tiles .gs1Tile", (a) => a.map((e) => e.innerText));
  t("📷 No photo filter lists only products with no photo", /No photo 1/.test(noBtn) && noTiles.length === 1 && /4801234567897/.test(noTiles[0]), noBtn + " | " + noTiles.join("|").slice(0, 200));
  await p.click("#gs1Tiles .gs1Tile"); await p.waitForSelector("#gsEd .galUp");
  const H = (f) => path.join(ROOT, "scripts/mvptest/harness/" + f);
  await p.setInputFiles("#gsEd .galFile", [H("real-can.png"), H("rcpt.png"), H("fake-receipt.png")]);
  await p.waitForFunction(() => /Fingerprint made \(3\)|could not|Could not/.test(document.getElementById("gsEdSt")?.textContent || ""), null, { timeout: 60000 }).catch(() => {});
  const gk = Object.keys(docs).find((k) => k.startsWith("admin/skugal-") && docs[k].items?.["g:4801234567897"]), gl = () => docs[gk]?.items?.["g:4801234567897"] || [];
  const ed = docs["network/gs1ph-" + (97 % 40)]?.items?.["4801234567897"] || {}, est = await p.textContent("#gsEdSt");
  t("🖼 3 photos uploaded at once: photo 1 is the record's photo, each has its own fingerprint for the phones", /^data:image\/jpeg/.test(ed.ph || "") && ed.own === 1 && (ed.ems || []).length === 3 && gl().length === 3 && ed.ph === gl()[0].ph && /Fingerprint made \(3\)/.test(est), est + " " + JSON.stringify(ed).slice(0, 120));
  const third = gl()[2].ph, r3 = await p.$eval("#gsEd .galTh[data-i='2']", (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }), r0 = await p.$eval("#gsEd .galTh[data-i='0']", (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await p.mouse.move(...r3); await p.mouse.down(); await p.mouse.move(r3[0] - 20, r3[1], { steps: 4 }); await p.mouse.move(...r0, { steps: 8 }); await p.mouse.up();
  await p.waitForFunction(() => /New main photo|Could not/.test(document.querySelector("#gsEd .galSt")?.textContent || ""), null, { timeout: 15000 }).catch(() => {});
  const ed2 = docs["network/gs1ph-" + (97 % 40)]?.items?.["4801234567897"] || {};
  t("…drag photo 3 to the left end: it becomes photo 1 and the record shows it", gl()[0]?.ph === third && ed2.ph === third && (ed2.ems || [])[0] === gl()[0].em, await p.textContent("#gsEd .galSt"));
  await p.click("#gsEd .galTh[data-i='1'] .galDel"); await p.waitForFunction(() => /Photo removed|Could not/.test(document.querySelector("#gsEd .galSt")?.textContent || ""), null, { timeout: 15000 }).catch(() => {});
  t("…✕ removes a photo and its fingerprint", gl().length === 2 && (docs["network/gs1ph-" + (97 % 40)]?.items?.["4801234567897"]?.ems || []).length === 2, String(gl().length));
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
  await p.click("#gsNew button:has-text('Close')");
  // 🧠 Claude shelf check: Claude lists the shelf; only what KELSON can't read yet shows; a tap opens the card with the pack cut from the photo
  await p.click("#skuClaude"); await p.waitForSelector("#gsCl #gsClPhoto");
  await p.setInputFiles("#gsClFile", path.join(ROOT, "scripts/mvptest/harness/real-can.png"));
  await p.waitForFunction(() => /boxes:|⚠|Nothing listed/.test(document.getElementById("gsClSt")?.textContent || ""), null, { timeout: 120000 }).catch(() => {});
  const kst = await p.textContent("#gsClSt"), kb = await p.$$eval("#gsCl .gsClBox", (a) => a.length);
  t("🔎 KELSON checks the shelf offline first (its own photo reader, boxes on the photo, nothing sent)", cl.length === 0 && /boxes:|Nothing listed/.test(kst) && /fingerprints/.test(kst) && !/⚠/.test(kst), kst + " boxes=" + kb);
  // the boxes can be edited: draw one more, select it, remove it
  const nb0 = kb; await p.click("#gsClDraw"); const pvb = await p.$("#gsClPv").then((e) => e.boundingBox());
  await p.mouse.move(pvb.x + pvb.width * 0.2, pvb.y + pvb.height * 0.2); await p.mouse.down(); await p.mouse.move(pvb.x + pvb.width * 0.5, pvb.y + pvb.height * 0.6, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(200);
  const nb1 = await p.$$eval("#gsCl .gsClBox", (a) => a.length), selOk = !(await p.$eval("#gsClOpen", (b) => b.disabled));
  await p.click("#gsClDel"); await p.waitForTimeout(150); const nb2 = await p.$$eval("#gsCl .gsClBox", (a) => a.length);
  t("…boxes are editable: ➕ Draw a box adds one (selected), 🗑 removes it", nb1 === nb0 + 1 && selOk && nb2 === nb0, [nb0, nb1, selOk, nb2].join(","));
  if (nb0) { await p.click("#gsCl .gsClBox"); await p.waitForSelector("#gsNew .gsNewName", { timeout: 5000 }).catch(() => {});
    const tapPic = await p.$eval("#gsNew img", (i) => i.src.slice(0, 5)).catch(() => "");
    t("…a tap on a box opens its card with the pack picture cut from the photo (to name it and make its fingerprint)", tapPic === "blob:", tapPic);
    await p.click("#gsNew button:has-text('Close')").catch(() => {}); }
  t("…each box carries the black tag \"N ~count\" (owner's sample look)", await p.$$eval("#gsCl .gsClTag", (a) => a.length > 0 && a.every((e) => /^✓?\d+( ~\d+)?$/.test(e.textContent))));
  await p.click("#gsClAsk");
  await p.waitForFunction(() => document.querySelectorAll("#gsCl .gsClRow").length || /⚠/.test(document.getElementById("gsClSt")?.textContent || ""), null, { timeout: 20000 }).catch(() => {});
  const cr = await p.$$eval("#gsCl .gsClRow", (a) => a.map((e) => e.innerText.replace(/\s+/g, " ")));
  t("🧠 Claude shelf check lists only what KELSON can't read yet (fingerprinted products are left out)", cl[0]?.task === "shelf" && cl[0]?.n === 1 && cr.length === 1 && /Hokkaido Mackerel/.test(cr[0]) && /Not in the SKU universe/.test(cr[0]), JSON.stringify({ cl, cr, st: await p.textContent("#gsClSt") }));
  await p.click("#gsClOnly"); const all3 = await p.$$eval("#gsCl .gsClRow", (a) => a.length); await p.click("#gsClOnly");
  t("…and the whole list when asked (3 products)", all3 === 3, all3);
  await p.click("#gsCl .gsClAdd"); await p.waitForSelector("#gsNew .gsNewName");
  const cn = await p.inputValue("#gsNew .gsNewName"), cpic = await p.$eval("#gsNew img", (i) => i.src.slice(0, 5)).catch(() => "");
  await p.click("#gsNew .gsNewSave"); await p.waitForFunction(() => /✓|Could not/.test(document.querySelector("#gsNew .gsNewSt")?.textContent || ""), null, { timeout: 30000 }).catch(() => {});
  const hk = (docs["network/skus"]?.items || []).find((x) => /Hokkaido/.test(x.name)) || {};
  t("…a tap opens the card (name + the pack cut from the photo); Save makes the fingerprint", /Hokkaido Mackerel/.test(cn) && cpic === "blob:" && (hk.ems || []).length === 1, cn + " " + cpic + " " + JSON.stringify(hk).slice(0, 100));
  await p.click("#gsNew button:has-text('Close')"); await p.waitForTimeout(200);
  t("…and it leaves the list", /read already/.test(await p.textContent("#gsClList")), await p.textContent("#gsClList"));
  // the stores' packs: Claude names them; the list is clickable the same way
  docs["reports/SID1/shelf/unknown"].items.push({ id: "u2", at: "2026-12-26T02:00:00Z", img: CAN, hint: "", country: "PH" });
  await p.click("#gsCl button:has-text('Close')"); await p.click("#skuOvClose"); await p.click("#gs1Check"); await p.waitForTimeout(800); await p.click("#skuBtn"); await p.waitForTimeout(500);
  await p.click("#skuClaude"); await p.waitForSelector("#gsCl #gsClPacks:not([disabled])", { timeout: 5000 }).catch(() => {}); await p.click("#gsClPacks");
  await p.waitForFunction(() => document.querySelectorAll("#gsCl .gsClRow").length || /⚠/.test(document.getElementById("gsClSt")?.textContent || ""), null, { timeout: 20000 }).catch(() => {});
  const pr = await p.$$eval("#gsCl .gsClRow", (a) => a.map((e) => e.innerText.replace(/\s+/g, " ")));
  t("🧠 Name the stores' packs: Claude names them, shown with the store's label and clickable", cl.some((c) => c.task === "packs" && c.n === 1) && pr.length === 1 && /Wow Ulam Pork Adobo/.test(pr[0]) && /USER\d+/.test(pr[0]), JSON.stringify({ cl, pr }));
  await p.click("#gsCl button:has-text('Close')"); await p.evaluate(() => [...document.querySelectorAll("#gs1Rail button")][0].click());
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
  // 🧹 daily shelf picture cleanup (owner, 2026-12-26): a store's shelf, one day, all checked → keep the clearest, delete the rest; unchecked stay
  const BLUR = await p.evaluate(async (src) => { const i = new Image(); await new Promise((ok) => { i.onload = ok; i.src = src; }); const c = document.createElement("canvas"); c.width = 60; c.height = Math.round(60 * i.height / i.width);
    const x = c.getContext("2d"); x.filter = "blur(4px)"; x.drawImage(i, 0, 0, c.width, c.height); return c.toDataURL("image/png"); }, CAN);
  docs["reports/SID3/shelf/unknown"] = { items: [{ id: "c1", at: "2026-12-26T01:00:00Z", r: 1, img: BLUR }, { id: "c2", at: "2026-12-26T02:00:00Z", r: 1, img: CAN }, { id: "c3", at: "2026-12-26T03:00:00Z", r: 1, img: BLUR },
    { id: "c4", at: "2026-12-26T03:00:00Z", r: 2, img: CAN }, { id: "c5", at: "2026-12-26T04:00:00Z", r: 2, img: BLUR }] };
  await p.evaluate(() => { const o = JSON.parse(localStorage.getItem("kw-admin-unkdone") || "{}"); for (const k of ["c1", "c2", "c3", "c4"]) o[k] = Date.now(); localStorage.setItem("kw-admin-unkdone", JSON.stringify(o)); });
  const cln = await p.evaluate(() => window.__kwUnkClean()); const ci = docs["reports/SID3/shelf/unknown"].items;
  t("🧹 cleanup: shelf 1 all checked → only the clearest kept (marked checked); shelf 2 has an unchecked picture → both stay", ci.map((x) => x.id + (x.checked ? "✓" : "")).join(",") === "c2✓,c4,c5" && cln.removed === 2 && cln.waiting === 1, JSON.stringify({ ids: ci.map((x) => x.id + (x.checked ? "✓" : "")), cln }));
  const cl2 = await p.evaluate(() => window.__kwUnkClean());
  t("🧹 …a second run changes nothing", cl2.removed === 0 && docs["reports/SID3/shelf/unknown"].items.length === 3, JSON.stringify(cl2));
  // 📱 From phones (owner, 2026-12-28): product names + codes from stores with "Help KELSON learn" → recorded in the SKU universe ("to check")
  await p.evaluate(() => localStorage.removeItem("kw-admin-phauto")); await p.click("#skuBtn").catch(() => {}); await p.waitForTimeout(300);
  await p.evaluate(() => document.getElementById("gs1RailPh")?.click()); await p.waitForTimeout(2500);
  const ph = await p.$$eval("#gs1Tiles .gsPhTile", (a) => a.map((e) => e.innerText.replace(/\s+/g, " ")));
  const skp = (docs["network/skus"]?.items || []).filter((x) => x.src === "phone");
  t("📱 From phones: one tile per code, payment QR and a name with a phone number left out, demo listed", ph.length === 7 && ph.some((x) => /Kakanin Pack/.test(x) && /2 stores/.test(x)) && !ph.some((x) => /Pay me|Juan/.test(x)) && ph.some((x) => /Demo only/.test(x)), JSON.stringify(ph));
  t("📱 …new codes from real stores recorded in the SKU universe, demo-only not", skp.some((x) => x.code === "STORE-QR-77" && x.stores === 2) && !skp.some((x) => x.code === "55511"), JSON.stringify(skp.map((x) => [x.code, x.name, x.stores, x.ok])));
  // ✅ agreement (owner, 2026-12-28: "match ours and match others; if all agree, use it")
  const ag = (c) => (ph.find((x) => x.includes(c)) || ""), skq = (c) => skp.find((x) => x.code === c) || {};
  t("✅ 2 stores with the same name and size + a right check digit = all agree, checked by itself", /All agree: 2 stores/.test(ag("4809990001112")) && skq("4809990001112").ok === true && skq("4809990001112").auto === true, ag("4809990001112") + JSON.stringify(skq("4809990001112")));
  t("✅ a store agreeing with our GS1 list counts too (store + KELSON data)", /All agree: 1 store \+ KELSON GS1 list/.test(ag("4800024101112")), ag("4800024101112"));
  t("⚠️ stores calling one code different products: not used", /Names don't match/.test(ag("4809990002225")) && skq("4809990002225").ok === false, ag("4809990002225"));
  t("⚠️ a store's name against our GS1 list name: not used", /Names don't match/.test(ag("4801234567897")) && /KELSON GS1 list/.test(ag("4801234567897")), ag("4801234567897"));
  t("❌ a wrong check digit is never used, even when stores agree", /Wrong check digit/.test(ag("4809990003339")) && skq("4809990003339").ok === false, ag("4809990003339"));
  t("✅ header counts", await p.$eval("#gsPhAgree", (e) => /✅ 3 all agree/.test(e.textContent) && /⚠️ 2 names/.test(e.textContent) && /❌ 1 wrong/.test(e.textContent)).catch(() => false), await p.$eval("#gsPhAgree", (e) => e.textContent).catch(() => ""));
  // a later disagreement takes the automatic check back; the Super Admin's own checks stay
  const back = await p.evaluate(async () => { const L = [{ code: "4809990001112", kind: "gs1", name: "Mega Noodles Chicken 55g", alts: [], size: "", real: new Set(["A", "B", "C"]), stores: new Set(["A", "B", "C"]), sn: new Map([["A", "Mega Noodles Chicken 55g"], ["B", "mega noodles chicken"], ["C", "Dish Soap Lemon"]]) }];
    window.__kwGsAgreeAll(L); await window.__kwGsPhRecord(L); return L[0].ag.v; });
  t("⚠️ a 3rd store disagreeing later takes the automatic check back", back === "no" && (docs["network/skus"].items.find((x) => x.code === "4809990001112") || {}).ok === false, back);
  t("no page errors", !errs.length, errs.join(" | "));
  console.log(bad ? `${bad} FAILED` : `ALL PASS (${ok})`); b.close().catch(() => {}); process.exit(bad ? 1 : 0); })();

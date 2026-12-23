// 📷 KELSON's photo reader (owner, 2026-12-23: "TensorFlow.js photo find … superadmin will have SKU universe so that all phone account will
// learn"; "use latest model 2024 up"): the real TensorFlow.js 4.22.0 (vendored copy) and the real MobileNetV4 (2024) reader files made by
// scripts/photo-reader/convert_mnv4.py (served from a local copy at the site's address, SHA-256 checked by the app). Real pack photos stay
// outside the repo: PACKS=<folder of pack .jpg> MODEL=<folder with ops.json + weights.bin>.
// Quick add asks "Already in your store?" for a re-take of a pack it has, not for a new pack; Find by photo puts the right product first and
// remembers the confirmed view; a pack the Super Admin fingerprinted in the SKU universe is offered as "Not in your store yet"; a changed
// model file is refused (the old match is used); ⚡ Shelf check finds the store's packs on a shelf and doesn't name packs it doesn't know.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '../../../..');
const PACKS = process.env.PACKS, MODEL = process.env.MODEL;
if (!PACKS || !MODEL) { console.log('SKIP set PACKS and MODEL (kept outside the repo)'); process.exit(0); }
const TF = fs.readFileSync(path.join(ROOT, 'vendor/tensorflow-tfjs-4.22.0/tf.min.js'));
const files = fs.readdirSync(PACKS).filter((f) => /\.jpe?g$/i.test(f)).sort().slice(0, 8).map((f) => fs.readFileSync(path.join(PACKS, f)));
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-scanai', 'off'); localStorage.setItem('kw-ai-auto', 'off'); });
  let modelHits = 0;
  await ctx.route('**/tf/tf.min.js', (r) => r.fulfill({ body: TF, contentType: 'text/javascript' }));
  const SITE = 'https://jfsolis51705-source.github.io/kwaderno/ai/pf4/**';
  await ctx.route(SITE, (r) => { modelHits++; const f = path.join(MODEL, path.basename(new URL(r.request().url()).pathname)); r.fulfill({ body: fs.readFileSync(f), headers: { 'access-control-allow-origin': '*' } }); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#products'); await p.waitForTimeout(2500);
  // a re-take on the counter: moved, turned, darker or lighter, a little blurred
  const shot = (buf, k) => p.evaluate(async ([b64, k]) => { const im = new Image(); im.src = 'data:image/jpeg;base64,' + b64; await im.decode();
    const c = document.createElement('canvas'); c.width = c.height = 640; const x = c.getContext('2d'); x.fillStyle = k ? ['#cbbfa8', '#5d5148', '#e6e6e6'][k % 3] : '#fff'; x.fillRect(0, 0, 640, 640);
    if (k) { x.filter = `brightness(${k % 2 ? 0.8 : 1.2}) blur(1px)`; x.translate(320 + 30 * (k % 2 ? 1 : -1), 320 - 20); x.rotate(0.12 * (k % 2 ? 1 : -1)); } else x.translate(320, 320);
    const s = k ? 520 : 600, ar = im.width / im.height, w = ar >= 1 ? s : s * ar, h = ar >= 1 ? s / ar : s; x.drawImage(im, -w / 2, -h / 2, w, h);
    return c.toDataURL('image/jpeg', 0.9).split(',')[1]; }, [buf.toString('base64'), k]).then((s) => ({ name: 'pack.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(s, 'base64') }));
  const upload = async (sel, file) => { const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.locator(sel).first().click()]); await fc.setFiles(file); };
  const products = () => p.evaluate(() => [...window.__store.entries()].filter(([k]) => /^products\//.test(k)).map(([k, v]) => ({ id: k.slice(9), ...v })));
  // 📸 Quick add three packs
  await p.locator('#qaBtn').click(); await p.waitForTimeout(800);
  for (let i = 0; i < 3; i++) { await upload('#qaUpload', await shot(files[i], 0)); await p.waitForTimeout(i ? 2500 : 15000);
    if (await p.locator('#qaSame:visible').count()) { await p.locator('#qaNew').click(); await p.waitForTimeout(1500); T(false, `pack ${i + 1} (new) was asked "Already in your store?"`); } }
  let prods = (await products()).filter((x) => x.noName); T(prods.length === 3, 'Quick add saved 3 new packs', prods.length);
  T(modelHits >= 2, 'the photo reader files were fetched from the pinned address (KELSON\'s site)', modelHits);
  const ready = await p.evaluate(async () => !!(await window.__kwPf.load().catch(() => null))); T(ready, 'KELSON\'s photo reader (MobileNetV4, 2024, on TensorFlow.js) loads on the phone, SHA-256 checked');
  // a re-take of pack 2 → "Already in your store?" with pack 2
  await upload('#qaUpload', await shot(files[1], 1)); await p.waitForTimeout(3500);
  const same = await p.locator('#qaSame:visible').count() ? await p.innerText('#qaSame:visible') : ''; const p2 = prods.find((x) => x.name === 'No name yet 2');
  T(!!same && same.includes('No name yet 2'), 'a re-take of a pack it has: "Already in your store?" shows that product', same.slice(0, 200));
  if (same) { await p.locator('#qaSame button', { hasText: 'Cancel' }).click(); await p.waitForTimeout(800); T(!(await p.locator('#qaSame:visible').count()), 'Cancel closes it and nothing is saved'); }
  // a new pack, re-taken → not asked
  await upload('#qaUpload', await shot(files[4], 2)); await p.waitForTimeout(3500);
  const ask2 = await p.locator('#qaSame:visible').count() ? await p.innerText('#qaSame:visible') : ''; T(!ask2, 'a new pack is not asked "Already in your store?"', ask2.slice(0, 150));
  if (await p.locator('#qaSame:visible').count()) { await p.locator('#qaNew').click(); await p.waitForTimeout(1000); }
  // 📷 Find by photo in the POS: pack 3 re-taken
  await p.goto('http://localhost:8765/phone-test.html#sell'); await p.waitForTimeout(1500);
  await upload('.pfind:visible', await shot(files[2], 3)); await p.waitForSelector('#pfList:visible', { timeout: 20000 }); await p.waitForTimeout(500);
  const first = await p.locator('#pfList:visible li').first().innerText();
  T(/No name yet 3/.test(first), 'Find by photo: the right product comes first', first);
  await p.locator('#pfList:visible .pf-pick').first().click(); await p.waitForTimeout(800);
  if (await p.getByText('How much is it?').waitFor({ state: 'visible', timeout: 4000 }).then(() => true, () => false)) { await p.locator('dialog input:visible').first().fill('25'); await p.getByRole('button', { name: 'Save and add' }).click(); await p.waitForTimeout(800); }
  const mem = await p.evaluate(() => JSON.parse(localStorage.getItem('kw-pfmem4') || '{}')); const p3 = prods.find((x) => x.name === 'No name yet 3');
  T(p3 && (mem[p3.id] || []).length >= 2, 'the confirmed photo is remembered for that product (this phone only)', JSON.stringify(Object.keys(mem)));
  T(!JSON.stringify(mem).includes('data:image'), 'only numbers are kept, never the photo');
  // the Super Admin fingerprints pack 6 in the SKU universe → a phone that doesn't sell it gets "Not in your store yet"
  const fp = await p.evaluate(async (b64) => { const r = await fetch('data:image/jpeg;base64,' + b64); const e = await window.__kwPf.embed(await r.blob()); return window.__kwPf.text(e); }, files[5].toString('base64'));
  await p.evaluate(async (em) => { const db = await window.claude.use('db'); await db.doc('network/skus').set({ v: Date.now(), items: [{ id: 'u1', brand: 'Test', name: 'Pack Six', variant: '', size: '100g', cat: 'Snacks', code: '4800000000006', alias: [], ok: true, ems: [em] }] }); }, fp);
  await p.goto('http://localhost:8765/phone-test.html#products'); await p.waitForTimeout(800); await p.goto('http://localhost:8765/phone-test.html#sell'); await p.waitForTimeout(1500); await p.keyboard.press('Escape'); await p.waitForTimeout(500); await upload('.pfind:visible', await shot(files[5], 1)); await p.waitForSelector('#pfList:visible', { timeout: 20000 }); await p.waitForTimeout(500);
  const uni = await p.locator('#pfUni:visible').count() ? await p.innerText('#pfUni:visible') : '';
  T(/Not in your store yet/.test(uni) && /Test Pack Six/.test(uni), 'a pack the Super Admin fingerprinted: "Not in your store yet" with its name', uni.slice(0, 200));
  if (uni) { await p.locator('#pfUni:visible .pf-add').click(); await p.waitForTimeout(1500);
    const added = (await products()).find((x) => /Pack Six/.test(x.name)); T(added && (added.barcodes || []).includes('4800000000006'), '➕ Add puts it in the store with its barcode, then asks for the price', JSON.stringify(added || {}).slice(0, 160)); }
  // ⚡ Shelf check: a shelf photo with packs 1 and 2 (in the store, from Quick add) and two packs the store doesn't know
  const shelfImg = await p.evaluate(async (b64s) => { const ims = await Promise.all(b64s.map(async (b) => { const i = new Image(); i.src = 'data:image/jpeg;base64,' + b; await i.decode(); return i; }));
    const W = 1400, H = 800, rh = 400, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#8a6d4e'; x.fillRect(0, 0, W, H); const spans = [];
    const put = (im, row, n, px) => { const ph = rh * 0.75, pw = Math.min(rh * 0.85, ph * im.width / im.height), x0 = px; for (let f = 0; f < n; f++) { x.save(); x.filter = `brightness(${0.85 + 0.1 * (f % 2)})`; x.drawImage(im, px, row * rh + rh - 16 - ph, pw, ph); x.restore(); px += pw + 6; } return [x0, px]; };
    spans.push(['No name yet 1', 0, ...put(ims[0], 0, 3, 20)]); spans.push(['?', 0, ...put(ims[2], 0, 3, 760)]); spans.push(['No name yet 2', 1, ...put(ims[1], 1, 3, 20)]); spans.push(['?', 1, ...put(ims[3], 1, 2, 820)]);
    x.fillStyle = '#3a2c20'; x.fillRect(0, rh - 16, W, 16); x.fillRect(0, H - 16, W, 16); const o = document.createElement('canvas'); o.width = W; o.height = H; const ox = o.getContext('2d'); ox.filter = 'blur(1px)'; ox.drawImage(c, 0, 0);
    return { b64: o.toDataURL('image/jpeg', 0.88).split(',')[1], spans, W }; }, [files[0], files[1], files[6], files[7]].map((f) => f.toString('base64')));
  await p.goto('http://localhost:8765/phone-test.html#home-shelfscan'); await p.waitForTimeout(1500);
  T(await p.locator('#ssQuick').count() === 1, 'Shelf Scan offers ⚡ Quick check (no KELSON AI needed)');
  await p.selectOption('#ssRows', '2'); const t0 = Date.now();
  await upload('#ssQuick', { name: 'shelf.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(shelfImg.b64, 'base64') });
  await p.waitForSelector('#ssSummary', { timeout: 180000 }); const secs = ((Date.now() - t0) / 1000).toFixed(1);
  const found = await p.evaluate(() => [...document.querySelectorAll('#ssList .ss-row')].map((li) => li.querySelector('.ss-name').textContent));
  const boxes = await p.evaluate(() => [...document.querySelectorAll('.ss-box')].map((b) => [parseFloat(b.style.left), parseFloat(b.style.top), parseFloat(b.style.width)]));
  console.log('  scores:', JSON.stringify(await p.evaluate(() => window.__kwPf.shelf().items.map((x) => [x.name, x.facings, +(x.score || 0).toFixed(3)]))));
  console.log('  shelf check:', secs, 's ·', JSON.stringify(found), JSON.stringify(boxes.map((b) => b.map((v) => Math.round(v)))));
  T(found.includes('No name yet 1') && found.includes('No name yet 2'), 'Shelf check finds both of the store\'s packs on the shelf', JSON.stringify(found));
  const wrong = boxes.filter((bx, i) => { const nm = found[i], row = bx[1] < 50 ? 0 : 1, cx = (bx[0] + bx[2] / 2) / 100 * shelfImg.W; const sp = shelfImg.spans.find((z) => z[1] === row && cx >= z[2] && cx <= z[3]); return !sp || sp[0] !== nm; });
  T(wrong.length === 0, 'no wrong names: the packs it doesn\'t know are left out', JSON.stringify(wrong));
  T(await p.locator('#ssEstimate').count() === 1, 'counts are marked as an estimate, nothing saved until Save');
  // a changed model file is refused; the old match still works
  const p2c = await b.newContext({ viewport: { width: 390, height: 844 } });
  await p2c.route('**/tf/tf.min.js', (r) => r.fulfill({ body: TF, contentType: 'text/javascript' }));
  await p2c.route(SITE, (r) => { const f = path.join(MODEL, path.basename(new URL(r.request().url()).pathname)); let body = Buffer.from(fs.readFileSync(f)); if (/weights/.test(f)) body[1000] ^= 1; r.fulfill({ body }); });
  const q = await p2c.newPage(); await q.goto('http://localhost:8765/phone-test.html#home'); await q.waitForTimeout(2000);
  const refused = await q.evaluate(async () => { try { await window.__kwPf.load(); return 'loaded'; } catch (e) { return e.message; } });
  T(/refused/.test(refused), 'a changed photo reader file is refused (SHA-256)', refused);
  T(!errs.length, 'no page errors', errs.join(' | '));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0); })();

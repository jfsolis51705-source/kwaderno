// 📱 Phone recognition test (owner, 2026-12-28: "once the product upload to the phone … it will be recognize by the users phone … offline"): the Super Admin
// fingerprints packs in the SKU universe (network/skus ems); a phone that has synced them names a re-taken photo offline with KELSON's photo reader
// (real TensorFlow.js 4.22.0 + MobileNetV4, the app's own skuPhotoNear). Compares 1 photo a product with 3 gallery photos (photo 1 + 2 more views),
// and checks packs that aren't in the SKU universe are not named. Real pack photos stay outside the repo: PACKS=<folder of .jpg> MODEL=<ai/pf4 folder>.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '../../../..');
const PACKS = process.env.PACKS, MODEL = process.env.MODEL, NIN = Number(process.env.NIN || 30);
if (!PACKS || !MODEL) { console.log('SKIP set PACKS and MODEL (kept outside the repo)'); process.exit(0); }
const TF = fs.readFileSync(path.join(ROOT, 'vendor/tensorflow-tfjs-4.22.0/tf.min.js'));
const all = fs.readdirSync(PACKS).filter((f) => /\.jpe?g$/i.test(f) && fs.statSync(path.join(PACKS, f)).size > 3000).sort();
const IN = all.slice(0, NIN), OUT = all.slice(NIN, NIN + 10);
// views: 0 = the Super Admin's clean photo 1; 1, 2 = gallery photos 2 and 3; 10.. = a store's re-takes on the counter (never used as a gallery photo)
const V = { 0: ['#ffffff', 1, 0, 0, 0, 0.94, 0], 1: ['#9aa5b1', 0.9, -0.2, -20, 10, 0.7, 0], 2: ['#3a3a3a', 1.15, 0.25, 25, -15, 0.8, 0.5],
  10: ['#cbbfa8', 0.8, 0.12, 30, -20, 0.8, 1], 11: ['#5d5148', 1.2, -0.12, -30, -20, 0.8, 1], 12: ['#e6e6e6', 0.8, 0.12, 30, -20, 0.8, 1], 13: ['#7a5c3a', 1.0, -0.06, 0, 40, 0.5, 1.2] };
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-scanai', 'off'); localStorage.setItem('kw-ai-auto', 'off'); });
  await ctx.route('**/tf/tf.min.js', (r) => r.fulfill({ body: TF, contentType: 'text/javascript' }));
  await ctx.route('https://jfsolis51705-source.github.io/kwaderno/ai/pf4/**', (r) => r.fulfill({ body: fs.readFileSync(path.join(MODEL, path.basename(new URL(r.request().url()).pathname))), headers: { 'access-control-allow-origin': '*' } }));
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(30000);
  await p.goto('http://localhost:8765/phone-test.html#products'); await p.waitForTimeout(2500);
  T(await p.evaluate(async () => !!(await window.__kwPf.load().catch(() => null))), "KELSON's photo reader loads on the phone");
  // fingerprint of a view, made in the page with the app's own reader; returns [text, ms]
  const fp = (f, v) => p.evaluate(async ([b64, v]) => { const im = new Image(); im.src = 'data:image/jpeg;base64,' + b64; await im.decode();
    const [bg, br, rot, dx, dy, sc, bl] = v, c = document.createElement('canvas'); c.width = c.height = 640; const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 640, 640);
    x.filter = `brightness(${br}) blur(${bl}px)`; x.translate(320 + dx, 320 + dy); x.rotate(rot); const s = 640 * sc, ar = im.width / im.height, w = ar >= 1 ? s : s * ar, h = ar >= 1 ? s / ar : s; x.drawImage(im, -w / 2, -h / 2, w, h);
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.9)); const t0 = performance.now(); const e = await window.__kwPf.embed(blob); return [window.__kwPf.text(e), performance.now() - t0]; },
    [fs.readFileSync(path.join(PACKS, f)).toString('base64'), V[v]]);
  const ems = {}, ms = []; for (const f of IN) { ems[f] = []; for (const v of [0, 1, 2]) { const [t, m] = await fp(f, v); ems[f].push(t); ms.push(m); } }
  const Q = []; for (const f of [...IN, ...OUT]) for (const v of [10, 11, 12, 13]) { const [t, m] = await fp(f, v); Q.push({ f, v, t, inU: IN.includes(f) }); ms.push(m); }
  const run = async (nViews) => {
    await p.evaluate(async (items) => { const db = await window.claude.use('db'); await db.doc('network/skus').set({ v: Date.now(), items }); },
      IN.map((f, i) => ({ id: 'r' + i, brand: '', name: 'Pack ' + f.replace(/\.jpe?g$/, ''), variant: '', size: '', cat: 'Others', code: f.replace(/\.jpe?g$/, ''), alias: [], ok: true, ems: ems[f].slice(0, nViews) })));
    await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(1200); await p.goto('http://localhost:8765/phone-test.html#products'); await p.waitForTimeout(1500);
    return p.evaluate((Q) => Q.map((q) => { const r = window.__kwPf.sku(window.__kwPf.dec(q.t), 3); return { ...q, t: 0, top: r[0]?.s.code || null, sc: r[0]?.sc || 0, sc2: r[1]?.sc || 0, in3: r.map((x) => x.s.code) }; }), Q); };
  const score = (R) => { const inQ = R.filter((r) => r.inU), outQ = R.filter((r) => !r.inU), code = (r) => r.f.replace(/\.jpe?g$/, '');
    return { first: inQ.filter((r) => r.top === code(r)).length, top3: inQ.filter((r) => r.in3.includes(code(r))).length, wrong: inQ.filter((r) => r.top && r.top !== code(r)).length,
      none: inQ.filter((r) => !r.top).length, nIn: inQ.length, outNamed: outQ.filter((r) => r.top).length, nOut: outQ.length,
      far: inQ.filter((r) => r.v === 13 && r.top === code(r)).length, nFar: inQ.filter((r) => r.v === 13).length,
      // the rule that names a pack by itself on a shelf (⚡ shelf check: ≥ 0.80 and 0.03 ahead of the next); the pick list above shows only when its first pack is ≥ 0.72 and 0.04 ahead (owner 2026-12-28: stricter)
      auto: inQ.filter((r) => r.top === code(r) && r.sc >= 0.8 && r.sc - r.sc2 >= 0.03).length, autoOut: outQ.filter((r) => r.top && r.sc >= 0.8 && r.sc - r.sc2 >= 0.03).length }; };
  const R1 = await run(1), R3 = await run(3), one = score(R1), three = score(R3);
  if (process.env.DUMP) fs.writeFileSync(process.env.DUMP, JSON.stringify({ R1, R3 }));
  const line = (s) => `right first ${s.first}/${s.nIn}, in top 3 ${s.top3}/${s.nIn}, wrong product ${s.wrong}, not named ${s.none}; far shots ${s.far}/${s.nFar}; packs not in the SKU universe in the pick list ${s.outNamed}/${s.nOut}; named by itself (≥0.80, 0.03 ahead): right ${s.auto}/${s.nIn}, outsiders ${s.autoOut}/${s.nOut}`;
  console.log('  1 photo a product : ' + line(one)); console.log('  3 photos a product: ' + line(three));
  console.log(`  fingerprint on this computer: ${Math.round(ms.reduce((a, x) => a + x, 0) / ms.length)} ms a photo (${ms.length} photos)`);
  T(three.first >= one.first, 'more gallery photos never recognise fewer packs', `${one.first} → ${three.first}`);
  T(three.first / three.nIn >= 0.8, 'with 3 photos a product, 80%+ of re-takes are named right first, offline', line(three));
  T(three.autoOut === 0 && one.autoOut === 0, 'a pack that is not in the SKU universe is never named by itself (shelf rule)', line(one) + ' || ' + line(three));
  T(three.outNamed <= three.nOut / 5 && one.outNamed <= one.nOut / 5, 'the "Not in your store yet" pick list rarely offers packs that are not in the SKU universe', line(one) + ' || ' + line(three));
  T(three.auto >= one.auto, 'gallery photos name more packs by themselves', `${one.auto} → ${three.auto}`);
  T(!errs.length, 'no page errors', errs.join(' | '));
  await b.close(); process.exit(fails ? 1 : 0); })();

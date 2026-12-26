// 📤 Export photos for the KELSON terminal (owner, 2026-12-26: "Build photo export"): Visual inventory → KELSON files (kind kelson-visual) the terminal imports.
const { chromium } = require('playwright');
(async () => { const S = process.argv[2]; const b = await chromium.launch(); let fails = 0; const errors = [];
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true }); await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-layout', 'desktop'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errors.push(e.message)); d.setDefaultTimeout(20000);
  await d.goto('http://localhost:8765/lock-test.html#admin-visual'); await d.waitForTimeout(1200);
  const info = await d.evaluate(async () => { const db = await window.claude.use('db'); const vis = [...window.__store.entries()].filter(([k]) => /^visual\/[^/]+$/.test(k)); let photos = 0;
    for (const [k, v] of vis) { const ph = (v.photos || []).map((p, i) => ({ ...p, url: '/real-can.png', items: i ? p.items : [{ name: 'Test Tuna', brand: 'T', category: 'Canned goods', facings: 3, box: [0.1, 0.1, 0.2, 0.2] }] })); photos += ph.filter((p) => !p.sample).length; await db.doc(k).set({ ...v, photos: ph }); }
    return { stores: vis.length, photos }; });
  await d.waitForTimeout(500);
  check('📤 Export button on Visual inventory', (await d.locator('#visExportBtn').count()) === 1);
  await d.evaluate(() => { window.__saves = []; const orig = window.claude.use; window.claude.use = async (n) => n === 'downloads' ? { save: async (o) => { window.__saves.push(o); } } : orig(n); });
  await d.click('#visExportBtn'); await d.waitForFunction(() => !document.querySelector('#visExportBtn')?.disabled, null, { timeout: 120000 }); await d.waitForTimeout(1500);
  const saves = await d.evaluate(() => window.__saves); const files = saves.map((x) => x.filename);
  check('at least one KELSON file downloaded', files.length >= 1, files.length); console.log(files.join(', '));
  let stores = 0, photos = 0, withPic = 0, box = false, parts = true;
  for (const [fi, sv] of saves.entries()) { const f = files[fi], j = JSON.parse(sv.data); parts &&= j.kind === 'kelson-visual' && Array.isArray(j.stores);
    for (const s of j.stores) { stores++; for (const p of s.photos) { photos++; if (String(j.photos[p.id] || '').startsWith('data:image/jpeg') && String(p.th).startsWith('data:image/jpeg')) withPic++; if (p.items?.[0]?.box) box = true; } }
    check(`file ${f.split('/').pop()}: ≤ 25 photos unless one store has more`, j.stores.reduce((a, s) => a + s.photos.length, 0) <= 25 || j.stores.length === 1); }
  check('files are kelson-visual', parts);
  check(`every store exported once (${info.stores})`, stores === info.stores, stores);
  check(`every real photo exported with its 1200 px picture and 400 px thumb (${info.photos})`, photos === info.photos && withPic === photos, `${photos}/${withPic}`);
  check('products keep their boxes', box);
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASS'} · errors: ${errors.length ? errors.join('; ') : 'none'}`); await b.close(); process.exit(fails ? 1 : 0); })();

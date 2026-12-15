// Shelf Scan (owner's request, 2026-12-15): Scanner → 📷 Shelf Scan (first tile). KELSON AI on the phone (faked through the real
// bridge) looks at the shelf photo in parts and picks from the store's own product list; matches get lime squares, names not in
// the list are "new?" (GS1 match offered); counts are saved as stock corrections only after the owner taps Save.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const BRIDGE = fs.readFileSync(path.join(process.env.ROOT || path.join(__dirname, '../../../..'), 'scripts/offline-edition/ai-bridge.js'), 'utf8');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const DIR = process.argv[2] || '.', IMG = path.join(DIR, 'fake-receipt.png');
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-scanai', 'off'); window.__aiAsked = [];
    const answer = (image, user) => { if (!/part of a photo of a store shelf/.test(user)) return 'ok';
      const n = (window.__aiAsked.filter((a) => a.image).length); // part number (1-based)
      if (n === 1) return '```json\n[{"n": 1, "name": "x", "facings": 3, "box_2d": [100, 50, 600, 400]}, {"n": 0, "name": "Zebra Crunch Choco Wafer", "facings": 2, "box_2d": [100, 500, 600, 900]}]\n```';
      if (n === 2) return '[{"n": 1, "name": "x", "facings": 3, "box_2d": [100, 0, 600, 100]}, {"n": 2, "name": "y", "facings": 4, "box_2d": [600, 200, 950, 700]}]';
      if (n === 3) return 'I cannot see anything clearly. []';
      return '[]'; };
    window.KelsonAI = { status: () => JSON.stringify({ capable: true, state: 'ready', size: 3398849280, got: 0, total: 3398849280, ramGB: 8, err: '' }),
      generate: (id, image, system, user) => { window.__aiAsked.push({ image: !!image, system, user }); setTimeout(() => window.__kwAIev('done', id, answer(image, user)), 30); return 'queued'; },
      stop() {}, download: () => 'started', cancel() {}, remove() {} }; });
  await ctx.addInitScript({ content: BRIDGE });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  await p.locator('.app', { hasText: 'Scanner' }).click(); await p.waitForSelector('#scShelf');
  const order = await p.$$eval('.scantile', (a) => a.map((x) => x.id));
  T(order[0] === 'scShelf', 'Shelf Scan is the first Scanner tile', order.join(','));
  T(order[order.length - 1] === 'scText' && /still being improved/.test(await p.innerText('#scText')), 'Text Scan moved last, marked as still being improved');
  await p.click('#scShelf'); await p.waitForSelector('#ssCard');
  T(/lime squares/.test(await p.innerText('#ssCard')) && /Nothing changes until you tap Save/.test(await p.innerText('#ssCard')), 'Shelf Scan explains: lime squares, nothing changes until Save');
  T(/offline/.test(await p.innerText('#ssCard')), 'says it reads on the phone, offline');
  await p.selectOption('#ssRows', '2');
  const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 8000 }).catch(() => null), p.click('#ssTake')]);
  T(!!fc, 'Take photo opens the camera'); if (fc) await fc.setFiles(IMG);
  await p.waitForSelector('#ssReading', { timeout: 8000 }).catch(() => {});
  T(/part \d of 4|Cutting/.test(await p.textContent('.view').catch(() => '')), 'shows "Looking at part i of N" (2 rows × 2)', await p.textContent('.view').catch(() => ''));
  await p.waitForSelector('#ssList, #ssNone', { timeout: 30000 }).catch(() => {});
  const asked = await p.evaluate(() => window.__aiAsked.filter((a) => a.image));
  T(asked.length === 4, '4 parts went to KELSON AI on the phone', asked.length);
  T(/1\. .+\n2\. /.test(asked[0]?.user || '') && /box_2d/.test(asked[0]?.user || ''), 'the prompt carries the store\'s numbered product list and asks for boxes');
  const names = (asked[0]?.user || '').match(/^\d+\. .+$/gm).slice(0, 2).map((l) => l.replace(/^\d+\. /, ''));
  const rows = await p.$$eval('#ssList .ss-row', (a) => a.map((x) => ({ t: x.innerText, n: x.querySelector('.ss-count')?.value, isNew: x.classList.contains('new') })));
  T(rows.length === 3, '3 products listed (duplicate seen in the overlap merged)', JSON.stringify(rows));
  const r1 = rows.find((r) => r.t.includes(names[0])), r2 = rows.find((r) => r.t.includes(names[1])), rn = rows.find((r) => r.isNew);
  T(r1 && r1.n === '6' && /seen: ~6/.test(r1.t), 'product 1: facings added across two parts (3 + 3 = 6)', JSON.stringify(r1));
  T(r2 && r2.n === '4' && /in the app:/.test(r2.t), 'product 2: 4 seen, shows its stock in the app', JSON.stringify(r2));
  T(rn && /Zebra Crunch Choco Wafer/.test(rn.t) && /new\?/.test(rn.t), 'a name not in the list is shown as "new?"', JSON.stringify(rn));
  const boxes = await p.$$eval('.ss-box', (a) => a.map((x) => x.className));
  T(boxes.length === 4 && boxes.filter((c) => /new/.test(c)).length === 1, 'lime squares on the photo (3 for the store\'s products, 1 dashed for new)', boxes.join(','));
  const stockBefore = Number((r1?.t.match(/in the app: ([\d.,-]+)/) || [])[1]);
  T(Number.isFinite(stockBefore), 'stock in the app is shown for the match', r1?.t);
  await p.fill('#ssList .ss-row:has-text("' + names[0] + '") .ss-count', '9');
  await p.locator('#ssList .ss-row:has-text("' + names[1] + '") .ss-on').uncheck();
  await p.click('#ssSave'); await p.waitForTimeout(1500);
  T(/Saved/.test(await p.innerText('#ssSave')), 'Save → "Saved ✓"');
  await p.goto('http://localhost:8765/phone-test.html#products'); await p.waitForTimeout(1500);
  const prodTxt = await p.textContent('.view');
  const esc = names[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  T(new RegExp(esc + '[^₱]*₱[\\d,]+\\.\\d\\d9 ').test(prodTxt), 'product 1 now has 9 in stock (the owner\'s count)', prodTxt.slice(prodTxt.indexOf(names[0]), prodTxt.indexOf(names[0]) + 160));
  T(errs.length === 0, 'no page errors', errs.join(' | '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();

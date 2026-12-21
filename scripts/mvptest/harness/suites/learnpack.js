// KELSON AI keeps learning without retraining: KELSON's learning pack (a small data file fetched when online, checked, kept
// on the phone) and the store's own fixes are handed to KELSON AI on the phone with each read. Also: the pack is data only
// (markup and links dropped), the Settings switch stops every fetch, and the pack keeps working with no internet.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const BRIDGE = fs.readFileSync(path.join(process.env.ROOT || path.join(__dirname, '../../../..'), 'scripts/offline-edition/ai-bridge.js'), 'utf8');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const DIR = process.argv[2] || '.', IMG = path.join(DIR, 'fake-receipt.png');
  fs.writeFileSync(path.join(DIR, 'learn-test.json'), JSON.stringify({ v: 7, date: '2026-12-13',
    billers: [{ name: 'Kalayaan Power', cat: 'power', words: ['kalayaan power'] }, { name: '<b>Bad</b>', cat: 'evil', words: ['x'] }],
    words: [['sdns', 'sardines']], tips: { bill: ['TIP-BILL-123: the amount is next to Please Pay.', '<script>alert(1)</script> see https://example.invalid/x now'], receipt: ['TIP-RCPT-9'] } }));
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); let packHits = 0;
  ctx.on('request', (r) => { if (/learn-test\.json/.test(r.url())) packHits++; });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-scanai', 'off'); window.__LEARN_URL = location.origin + '/learn-test.json'; window.__asked = [];
    window.KelsonAI = { status: () => JSON.stringify({ capable: true, state: 'ready', size: 1, got: 0, total: 1, ramGB: 8, err: '' }),
      generate: (id, image, system, user) => { window.__asked.push(user); setTimeout(() => window.__kwAIev('done', id, '{"biller": "KALAYAAN POWER CORPORATION", "account": null, "amount": 980.5, "due": "2026-12-20", "category": "power"}'), 50); return 'queued'; },
      stop() {}, download: () => 'started', cancel() {}, remove() {} }; });
  await ctx.addInitScript({ content: BRIDGE });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2000);
  T(await p.evaluate(() => window.kwLearn.now()) === 'new', 'learning pack fetched and kept');
  const pk = await p.evaluate(() => window.kwLearn.pack());
  T(pk.v === 7 && pk.billers.some((x) => x.name === 'Kalayaan Power'), 'pack billers loaded', JSON.stringify(pk.billers));
  T(!JSON.stringify(pk).match(/<|>|https?:|example\.invalid/), 'pack is data only: markup and links dropped', JSON.stringify(pk.tips));
  T(!pk.billers.some((x) => /Bad/.test(x.name) && x.cat === 'evil'), 'odd entries dropped or made safe', JSON.stringify(pk.billers));
  // a bill: KELSON AI on the phone is handed the pack and gives the everyday name
  const scan = async () => { await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(1200); await p.locator('.app', { hasText: 'Scanner' }).click(); await p.waitForSelector('#scBill');
    const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 8000 }).catch(() => null), p.click('#scBill')]); if (fc) await fc.setFiles(IMG); await p.waitForSelector('#bScanNote', { timeout: 30000 }).catch(() => {}); };
  await scan();
  T(await p.inputValue('#bName').catch(() => '') === 'Kalayaan Power', 'a biller learned from the pack gets its everyday name', await p.inputValue('#bName').catch(() => ''));
  let ask = await p.evaluate(() => window.__asked.slice(-1)[0] || '');
  T(/Known billers[^\n]*Kalayaan Power/.test(ask) && /TIP-BILL-123/.test(ask), 'KELSON AI is handed the pack (billers and tips)', ask.slice(-400));
  await p.fill('#bAcct', '5566778899'); await p.locator('#dlg button.primary', { hasText: 'Add bill' }).click(); await p.waitForTimeout(1200);
  await scan(); ask = await p.evaluate(() => window.__asked.slice(-1)[0] || '');
  T(/This store's bills: Kalayaan Power \(account 5566778899\)/.test(ask), "KELSON AI is handed the store's own saved bills (on the phone)", ask.slice(-400));
  await p.keyboard.press('Escape').catch(() => {});
  // Settings: the card, its switch, and no fetch when it is off
  await p.goto('http://localhost:8765/phone-test.html#home-settings'); await p.waitForTimeout(1500);
  T(/Learning pack #7/.test(await p.textContent('#learnInfo').catch(() => '')), 'Settings shows the pack on this phone', await p.textContent('#learnCard').catch(() => 'no card'));
  T(!/Gemma|Claude/i.test(await p.textContent('#learnCard').catch(() => '')), 'store-facing text says KELSON AI only');
  await p.uncheck('#learnOn'); const before = packHits;
  T(await p.evaluate(() => window.kwLearn.now()) === 'off' && packHits === before, 'switch off: nothing is fetched');
  // no internet: the kept pack still works
  await ctx.setOffline(true); await p.goto('http://localhost:8765/phone-test.html#home').catch(() => {}); await ctx.setOffline(false);
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(1200);
  T((await p.evaluate(() => window.kwLearn.pack()?.v)) === 7, 'the pack stays on the phone for offline use');
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? fails + ' FAILED · errors: ' + (errs.length || 'none') : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})();

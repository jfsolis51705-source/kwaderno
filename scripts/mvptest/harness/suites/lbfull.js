// Logbook photo → "Read the whole page": the paper and what it reads. KELSON AI on the phone (window.kwAI, faked here)
// reads it offline when downloaded; the text can be edited, copied, or turned into sales / stock-in lines to check.
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const DIR = process.argv[2] || '.', IMG = process.env.LBFULL_IMG || path.join(DIR, 'fake-receipt.png'), SHOT = process.env.LBFULL_SHOT || '';
  const TEXT = process.env.LBFULL_TEXT || '555 Tuna Adobo 8\n555 Tuna Caldereta 3';
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOT ? 2 : 1 });
  await ctx.addInitScript((txt) => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-scanai', 'off'); window.__asked = 0;
    window.kwAI = { status: () => ({ capable: true, state: 'ready', size: 3398849280, got: 0, total: 0, ramGB: 8 }), ready: () => true, capable: () => true, download() {}, cancel() {}, remove() {}, on: () => () => {},
      ask: async ({ image }) => { window.__asked++; return image ? txt : 'NONE'; } }; }, TEXT);
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#home-logbook'); await p.waitForTimeout(2500);
  T(await p.isVisible('#lbFullCard'), '"Read the whole page" card shown');
  const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 8000 }).catch(() => null), p.click('#lbFullCard button:not(.primary)')]);
  T(!!fc, 'choose photo opens the picker'); if (fc) await fc.setFiles(IMG);
  await p.waitForSelector('#lbFull', { timeout: 30000 }).catch(() => {});
  const got = await p.inputValue('#lbFull').catch(() => '');
  T(got.trim() === TEXT.trim(), 'KELSON AI on the phone read the page', got);
  T(await p.evaluate(() => window.__asked === 1), 'asked KELSON AI once, with the photo');
  T(await p.isVisible('#lbFullPhoto img'), 'the paper is shown with the text');
  T(/KELSON AI on this phone \(offline\)/.test(await p.textContent('.view')), 'says it was read offline on the phone');
  if (SHOT) { await p.evaluate(() => scrollTo(0, 0)); await p.screenshot({ path: SHOT, fullPage: true }); }
  await p.$eval('#lbFullRows', (el) => { el.scrollIntoView({ block: 'center' }); el.click(); }); await p.waitForTimeout(800);
  const n = await p.$$eval('select[id^="lbp-"]', (s) => s.length).catch(() => 0);
  T(n === TEXT.trim().split('\n').length, 'turned into lines to check (one per line)', n);
  T(!errs.length, 'no page errors', errs.join(' / '));
  await b.close(); console.log(fails ? `FAILED ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();

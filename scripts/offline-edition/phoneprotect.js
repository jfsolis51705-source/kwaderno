// Phone app (downloaded edition) check. Needs: the built app served at http://localhost:8796/app/ (build.py <dir>/app …; python3 -m http.server 8796 in <dir>)
// and the MVP test page at :8767. Owner's report 2026-12-16: "Lagging not working" — the copy protection (watermark + lock screen on leaving the app) was on in the owner's own phone app.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + g)); if (!c) fails++; };
  const errs = [];
  // the downloaded app: owner's own phone
  const p = await b.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://localhost:8796/app/index.html'); await p.waitForTimeout(5000);
  T(!(await p.locator('#kw-mark').count()), 'phone app: no watermark');
  await p.evaluate(() => { window.dispatchEvent(new Event('blur')); document.dispatchEvent(new KeyboardEvent('keyup', { key: 'PrintScreen' })); }); await p.waitForTimeout(300);
  T(!(await p.locator('#kw-shield.on').count()), 'phone app: leaving the app never locks the screen');
  T(await p.evaluate(() => getComputedStyle(document.body).userSelect !== 'none'), 'phone app: text can be selected');
  T(await p.locator('#app, body').first().isVisible(), 'phone app opens');
  // the shared online copy (no shim) keeps its protection
  const q = await b.newPage(); await q.goto('http://localhost:8767/phone-test.html'); await q.waitForTimeout(3000);
  const hasMark = await q.locator('#kw-mark').count(); await q.evaluate(() => window.dispatchEvent(new Event('blur'))); await q.waitForTimeout(200);
  T(!hasMark && await q.locator('#kw-shield.on').count(), 'shared online copy: no watermark, still protected', hasMark);
  // cheap phone: lighter effects
  const c = await b.newContext(); await c.addInitScript(() => { Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 2 }); Object.defineProperty(navigator, 'deviceMemory', { get: () => 2 }); });
  const l = await c.newPage(); await l.goto('http://localhost:8796/app/index.html'); await l.waitForTimeout(3000);
  T(await l.evaluate(() => document.documentElement.classList.contains('lite')), 'cheap phone gets the lighter look');
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? 'FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

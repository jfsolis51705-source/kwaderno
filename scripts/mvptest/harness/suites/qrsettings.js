// Every QR code is reachable from Settings (owner, 2026-12-21: "I cannot see the QR code in the settings"):
// staff QR cards (owner) and the recovery QR (phone app, signed in); the preview explains where the recovery QR is made.
const { chromium, devices } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ ...devices['Pixel 7'] }); await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-autospeak', '0'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(10000);
  await d.goto('http://localhost:8765/phone-test.html#home-settings'); await d.waitForTimeout(2500);
  T(await d.locator('#qrCodesCard').count() === 1, 'Settings has a QR codes card');
  T(await d.locator('#qrRecNote').count() === 1 && /phone app/.test(await d.locator('#qrRecNote').innerText()), 'preview: says where the recovery QR is made');
  await d.click('#qrStaffBtn'); await d.waitForTimeout(800);
  const pin = await d.locator('input[type=password], input[inputmode=numeric]').count();
  T(await d.locator('#opsPeople').count() === 1 || pin > 0, 'staff QR cards open (or ask the owner PIN first)', pin);
  T(!errs.length, 'no page errors', errs.join(' | '));
  await b.close(); process.exit(fails ? 1 : 0); })();

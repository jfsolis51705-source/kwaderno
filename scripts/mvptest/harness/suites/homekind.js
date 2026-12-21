// Home icons and Settings follow the kind of store (owner, 2026-12-20: "all icon is important … customize to the industry needs"):
// sari-sari = goods tools; café / burger = Kitchen, Menu, ingredients; barber / salon = Services, Staff incentives, supplies.
// The business type is chosen at sign-up (Settings shows it); the 5% basic-necessities and Medicines cards are for sari-sari / grocery only.
const { chromium, devices } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ ...devices['Pixel 7'] }); await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-autospeak', '0'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(10000);
  const U = 'http://localhost:8765/phone-test.html';
  await d.goto(U + '#home'); await d.waitForTimeout(2500);
  const setBiz = (biz) => d.evaluate(async (bz) => { const db = await window.claude.use('db'); const p = window.__store.get('store/profile') || {}; await db.doc('store/profile').set({ ...p, bizType: bz }); }, biz);
  const tiles = async () => { await d.goto(U + '#home'); await d.waitForTimeout(900); return d.locator('nav.apps').innerText(); };
  await setBiz('retail'); let t = await tiles();
  T(/Stock.in/.test(t) && /Low stock/.test(t) && /Expiry/.test(t) && !/Kitchen/.test(t) && !/Staff incentives/.test(t), 'sari-sari: goods tools, no Kitchen or staff incentives', t.replace(/\n/g, ' | '));
  await d.goto(U + '#home-settings'); await d.waitForTimeout(900);
  T(await d.locator('h2', { hasText: 'Basic necessities' }).count() === 1 && await d.locator('h2', { hasText: 'Medicines' }).count() === 1 && /Sari-sari/.test(await d.locator('#bizNow').innerText()), 'sari-sari Settings: type shown, 5% basic necessities and Medicines cards');
  await setBiz('coffee'); t = await tiles();
  T(/Kitchen/.test(t) && /Menu/.test(t) && /Low ingredients/.test(t) && !/Staff incentives/.test(t), 'coffee shop: Kitchen, Menu, Low ingredients first', t.replace(/\n/g, ' | '));
  T(t.indexOf('Kitchen') < t.indexOf('Expenses'), '…Kitchen comes before the money tools');
  await d.goto(U + '#home-settings'); await d.waitForTimeout(900);
  T(!(await d.locator('h2', { hasText: 'Basic necessities' }).count()) && !(await d.locator('h2', { hasText: 'Medicines' }).count()) && await d.locator('#kioskChk').count() === 1, 'coffee shop Settings: no sari-sari discount cards; self-order kiosk option (F&B only)');
  await setBiz('svc-barber'); t = await tiles();
  T(/Services/.test(t) && /Staff incentives/.test(t) && /Staff & attendance/.test(t) && /Low supplies/.test(t) && !/Kitchen/.test(t), 'barber shop: Services, Staff incentives, attendance, supplies', t.replace(/\n/g, ' | '));
  await d.goto(U + '#home-settings'); await d.waitForTimeout(900);
  T(!(await d.locator('#kioskChk').count()) && !(await d.locator('h2', { hasText: 'Basic necessities' }).count()), 'barber Settings: no kiosk, no sari-sari discount cards');
  await setBiz('retail');
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();

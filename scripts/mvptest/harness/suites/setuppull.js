// "I cannot see the branches" (owner, 2026-12-20): the store lives on the device, so a setup made online (store kind, branches with
// menus) is pulled in once when the online store/setup mark is newer. Device mode; the device's own products stay.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { sessionStorage.setItem('kw-device-test', '1'); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-dockmin', '0');
    // the "online" copy (the test's in-memory db) gets the setup made online, from the second load on
    let st; Object.defineProperty(window, '__store', { configurable: true, get: () => st, set: (m) => { st = m; if (!sessionStorage.getItem('seed-setup')) return; const now = new Date().toISOString();
      m.set('store/profile', { name: 'Online Store Name', bizType: 'retail', bizBy: 'owner' });
      m.set('store/branches', { list: [{ id: 'bweb1', name: 'Burger Online', biz: 'food-pay', address: null, createdAt: now }, { id: 'bweb2', name: 'Salon Online', biz: 'svc-salon', address: null, createdAt: now }] });
      m.set('branches/bweb1/store/profile', { name: 'Burger Online', bizType: 'food-pay', createdAt: now });
      m.set('branches/bweb1/products/mx1', { name: 'Cheeseburger', category: 'Burgers', price: 8900, cost: 4000, unit: 'pc', reorder: 0, barcodes: [], menu: true, archived: false, createdAt: now });
      m.set('branches/bweb2/store/profile', { name: 'Salon Online', bizType: 'svc-salon', createdAt: now, incent: { on: true, pct: 15, staff: {} } });
      m.set('store/setup', { v: '1' }); } }); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(15000);
  const U = 'http://localhost:8765/phone-test.html';
  await d.goto(U + '#home'); await d.waitForTimeout(4000);
  await d.evaluate(() => sessionStorage.setItem('seed-setup', '1'));
  await d.reload(); await d.waitForTimeout(5000);
  await d.evaluate(() => localStorage.setItem('kw-pick-store', '1')); await d.reload();
  await d.waitForSelector('#storePick [data-store="bweb2"]', { timeout: 20000 }).catch(() => {});
  const txt = await d.evaluate(() => document.getElementById('dlg').textContent).catch(() => '');
  T(/Burger Online[\s\S]*Fast food/.test(txt) && /Salon Online[\s\S]*Salon/.test(txt), 'Which store? shows the online setup on the device', txt);
  await d.locator('#storePick [data-store="bweb1"]').click(); await d.waitForSelector('#openAs'); await d.locator('#openAs-pos').click(); await d.waitForTimeout(800);
  await d.goto(U + '#sell'); await d.waitForTimeout(1500); await d.waitForSelector('.tile').catch(() => {});
  T(/Cheeseburger/.test(await d.locator('body').innerText()), 'the burger branch opens with its online menu');
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `FAILED (${fails})` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

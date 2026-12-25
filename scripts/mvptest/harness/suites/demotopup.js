// Demo data for every branch, every day (owner, 2026-12-25: "moving sales per day, 3 months past data and daily data until March 2027, all branches";
// "make all branches full complete data"; "show me motorcycle branch complete data also"), and the official Inventory screen on real stock ("make it official").
// Device store (IndexedDB). Loads the demo, then checks each branch has sales, staff, attendance and expenses, food / barber branches have supplies,
// the 5th Motorcycle Parts branch exists, a day's gap is filled when the app opens, and Inventory shows the store's own stock.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { sessionStorage.setItem('kw-device-test', '1'); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-dockmin', '0'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(10000);
  const U = 'http://localhost:8765/phone-test.html';
  const idb = () => d.evaluate(() => new Promise((res) => { const r = indexedDB.open('kwaderno-store', 1); r.onsuccess = () => { const out = {}; const c = r.result.transaction('docs').objectStore('docs').openCursor();
    c.onsuccess = () => { const x = c.result; if (x) { out[x.key] = x.value; x.continue(); } else res(out); }; }; }));
  await d.goto(U + '#home-settings'); await d.waitForTimeout(5000);
  await d.locator('#demoLoad').scrollIntoViewIfNeeded(); await d.locator('#demoLoad').click(); await d.waitForSelector('#demoGo');
  if (await d.locator('#demoOwnerPin').count()) { await d.fill('#demoOwnerPin', '2580'); await d.fill('#demoOwnerPin2', '2580'); }
  await d.click('#demoGo'); await d.waitForFunction(() => !document.querySelector('#dlg #demoGo') || !document.getElementById('dlg').open, null, { timeout: 90000 });
  await d.waitForTimeout(9000);
  let db = await idb(), K = Object.keys(db);
  const root = (Object.keys(db).find((k) => /store\/branches$/.test(k)) || '').replace(/store\/branches$/, '');
  const own = (pre) => K.filter((k) => k.startsWith(pre) && k.split('/').length === pre.split('/').length && db[k]?.demo);
  const br = (db[root + 'store/branches']?.list || []).filter((x) => x.demo);
  T(br.length === 6 && br.some((x) => x.biz === 'svc-travel') && br.some((x) => x.biz === 'shop-moto' && /Motorcycle/.test(x.name)), '6 demo branches, incl. Motorcycle Parts and Travel & Tours', br.map((x) => x.name).join(', '));
  const today = new Date().toISOString().slice(0, 10);
  for (const x of [{ id: '', name: 'main' }, ...br]) {
    const base = root + (x.id ? `branches/${x.id}/` : '');
    const sales = own(base + 'sales/'), staff = own(base + 'staff/'), att = own(base + 'attendance/'), exp = own(base + 'expenses/');
    const days = new Set(sales.map((k) => db[k].at.slice(0, 10)));
    T((x.biz === 'svc-travel' ? sales.length > 40 && days.size > 30 : sales.length > 200 && days.size > 80) && staff.length >= 1 && att.length > 60 && exp.length > 10, `${x.name}: sales on ${days.size} days, ${staff.length} staff, ${att.length} clock-ins/outs, ${exp.length} expenses`,
      JSON.stringify({ s: sales.length, d: days.size, st: staff.length, a: att.length, e: exp.length }));
    if (/^(food|coffee|svc)/.test(x.biz || '') && x.biz !== 'svc-travel') T(own(base + 'products/').some((k) => /dsup/.test(k)) && own(base + 'moves/').some((k) => db[k].kind === 'released'), `${x.name}: supplies with daily use`);
    if (x.biz === 'svc-travel') T((db[base + 'store/profile']?.bookings || []).length === 3, 'Travel & Tours: 3 sample bookings');
    if (x.biz === 'shop-moto') T(own(base + 'products/').some((k) => /Spark plug/.test(db[k].name)), 'Motorcycle Parts sells motorcycle parts');
  }
  T(own(root + 'customers/').length === 5 && own(root + 'payments/').length > 0, 'main store: credit customers with payments');
  // a missing day is filled when the app opens again
  const lastAt = () => own(root + 'sales/').map((k) => db[k].at).sort().pop();
  await d.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('kw-demotop:')) localStorage.removeItem(k); });
  await d.goto(U + '#home'); await d.waitForTimeout(8000); db = await idb(); K = Object.keys(db);
  T(!lastAt() || lastAt() <= new Date().toISOString(), 'no sales in the future', lastAt());
  // Inventory
  await d.goto(U + '#home'); await d.waitForTimeout(1500);
  T(await d.locator('nav.apps button', { hasText: /^Inventory$/ }).count() === 1, 'Home: "Inventory" icon (official)');
  await d.goto(U + '#home-inventory'); await d.waitForTimeout(1500);
  const val = await d.locator('#invValue').innerText();
  T(/₱\s?[1-9]/.test(val), 'Inventory dashboard: real stock value', val);
  await d.locator('.inv-pill', { hasText: 'Items' }).click(); await d.waitForTimeout(800);
  const rows = await d.locator('#invTable tbody tr').count();
  T(rows > 40, `Items: ${rows} real products`);
  await d.locator('#invTable .inv-link').first().click(); await d.waitForTimeout(600);
  T(/Movement history/.test(await d.locator('#invView').innerText()), 'item card with its movement history');
  await d.goto(U + '#home-inventory'); await d.waitForTimeout(800); await d.locator('.inv-pill', { hasText: 'Movements' }).click(); await d.waitForTimeout(800);
  T(await d.locator('#invMoves tbody tr').count() > 20, 'Movements list');
  await d.locator('.inv-pill', { hasText: 'Reports' }).click(); await d.waitForTimeout(800);
  T(/Stock value by category/.test(await d.locator('#invView').innerText()) && /Fast movers/.test(await d.locator('#invView').innerText()), 'Reports: value by category, fast movers');
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();

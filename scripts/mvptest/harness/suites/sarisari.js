// "There are no dine in in sari sari store" (owner, 2026-12-15): a food menu never turns the main sari-sari store into a restaurant,
// and a main store that got the restaurant look that way is put back with one tap (the sample dishes are taken off, nothing else).
const { chromium, devices } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ ...devices['Pixel 7'] }); await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-dockmin', '0'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(10000);
  await d.goto('http://localhost:8765/phone-test.html#home'); await d.waitForTimeout(3000);
  // the mistake from before: the main store became a canteen and got sample dishes
  await d.evaluate(async () => { const db = await window.claude.use('db'); const p = window.__store.get('store/profile') || {}; await db.doc('store/profile').set({ ...p, bizType: 'food-tab', bizFrom: 'retail' });
    for (const [i, n] of ['Chicken Adobo with Rice', 'Pork Sinigang', 'Halo-Halo'].entries()) await db.doc('products/mtest' + i).set({ name: n, category: 'Rice meals', price: 9000, cost: 4000, unit: 'pc', reorder: 0, barcodes: [], menu: true, archived: false, sample: true }); });
  const goods0 = await d.evaluate(() => [...window.__store.entries()].filter(([k, v]) => /^products\//.test(k) && !v.menu && !v.archived).length);
  // opening POS: the app sees a sari-sari store with the restaurant look and puts it back by itself (once), saying so
  await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForTimeout(2500);
  T(await d.evaluate(() => window.__store.get('store/profile').bizType) === 'retail', 'the store is a sari-sari store again, by itself');
  await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForTimeout(1500);
  T(!(await d.locator('.ordertype').count()), 'no Dine-in / Takeout in the sari-sari store');
  T(!(await d.locator('#foodFix').count()), 'the banner is gone');
  T(await d.locator('.tile .ph.food').count() >= 1, 'goods with no photo keep their drawing (e.g. coffee) in the sari-sari store too', await d.locator('.tile .ph.food').count());
  T(await d.evaluate(() => ['mtest0', 'mtest1', 'mtest2'].every((i) => window.__store.get('products/' + i).archived)), 'the 3 sample dishes are taken off');
  T(await d.evaluate(() => [...window.__store.entries()].filter(([k, v]) => /^products\//.test(k) && !v.menu && !v.archived).length) === goods0, 'the store\'s own goods are untouched', goods0);
  // the main sari-sari store has no Food menu button; a Food menu asked for from the main store goes to a branch
  await d.goto('http://localhost:8765/phone-test.html#home-branches'); await d.waitForTimeout(800);
  T(!(await d.locator('[data-menu=main]').count()), 'the main sari-sari store has no 🍽️ Food menu button');
  T(!errs.length, 'no page errors', errs.join(' | ')); console.log(fails ? `FAILED (${fails})` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

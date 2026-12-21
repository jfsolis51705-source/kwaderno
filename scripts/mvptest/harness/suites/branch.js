const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const errors = []; let fails = 0;
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-layout', 'desktop'); localStorage.setItem('kw-autospeak', '0'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errors.push(e.message)); d.setDefaultTimeout(8000);
  await d.goto('http://localhost:8765/phone-test.html#home'); await d.waitForSelector('.hero');
  const mainProducts = await d.evaluate(() => [...window.__store.keys()].filter((k) => /^products\/[^/]+$/.test(k)).length);
  await d.waitForTimeout(3000); // main summary
  await d.goto('http://localhost:8765/phone-test.html#home-branches'); await d.waitForSelector('text=Branches');
  await d.getByRole('button', { name: '+ Branch' }).click(); await d.waitForFunction(() => document.activeElement?.id === 'brName'); await d.fill('#brName', 'Nena — Brgy. San Roque'); await d.fill('#brAddr', 'San Roque, Marikina'); await d.fill('#brPin', '4826'); await d.fill('#brPin2', '4826'); await d.fill('#brOwnerPin', '2580'); await d.fill('#brOwnerPin2', '2580'); await d.getByRole('button', { name: 'Create branch account' }).click(); await d.waitForTimeout(300);
  check('branch listed next to the main store', (await d.locator('tbody tr').count()) === 2 && (await d.textContent('tbody')).includes('San Roque'));
  const bid = await d.evaluate(() => window.__store.get('store/branches').list[0].id);
  await d.locator('tbody tr', { hasText: 'San Roque' }).getByRole('button', { name: 'Switch' }).click(); await d.waitForSelector('.hero'); await d.waitForTimeout(300);
  check('switched: the branch has its own name and no sales yet', (await d.locator('.hero').textContent()).includes('Nena — Brgy. San Roque') && (await d.locator('.hero .big').textContent()) === '₱0.00', await d.locator('.hero').textContent());
  // a product, stock and a sale in the branch only
  await d.evaluate(async (bid) => { const db = await window.claude.use('db'); const base = `branches/${bid}/`; await db.doc(base + 'products/bp1').set({ name: 'Branch Coke', category: 'Drinks', price: 2000, cost: 1500, unit: 'pc', reorder: 1 });
    await db.doc(base + 'moves/bm1').set({ productId: 'bp1', kind: 'stock_in', qty: 10, at: new Date().toISOString() });
    await db.doc(base + 'sales/bs1').set({ at: new Date().toISOString(), method: 'cash', total: 6000, subtotal: 6000, discount: 0, voided: false, lines: [{ productId: 'bp1', name: 'Branch Coke', qty: 3, price: 2000, cost: 1500 }] }); }, bid);
  await d.waitForTimeout(300);
  check('branch sale shows in the branch', (await d.locator('.hero .big').textContent()) === '₱60.00', await d.locator('.hero .big').textContent());
  check('main store data untouched', (await d.evaluate(() => [...window.__store.keys()].filter((k) => /^products\/[^/]+$/.test(k)).length)) === mainProducts);
  await d.waitForTimeout(3000); // branch summary
  check('chosen branch remembered on this device', (await d.evaluate(() => localStorage.getItem('kw-branch:tester'))) === bid);
  await d.goto('http://localhost:8765/phone-test.html#home-branches'); await d.waitForTimeout(300);
  await d.locator('tbody tr').first().getByRole('button', { name: 'Switch' }).click(); await d.waitForSelector('.hero'); await d.waitForTimeout(400);
  check('switched back to the main store', !(await d.locator('.hero').textContent()).includes('San Roque') && (await d.locator('.tile, .hero').count()) > 0);
  await d.waitForTimeout(3000);
  await d.goto('http://localhost:8765/phone-test.html#home-branches'); await d.waitForTimeout(300);
  const foot = await d.locator('tfoot').textContent(), sumRows = await d.locator('tbody tr').allTextContents();
  check('totals include the branch (₱60 today)', sumRows.some((r) => r.includes('San Roque') && r.includes('₱60.00')) && /Total₱[\d,.]+/.test(foot), sumRows.join(' | ') + ' || ' + foot);
  await d.goto('http://localhost:8765/phone-test.html#admin-s-tester'); await d.waitForTimeout(400);
  check('Super Admin sees the owner\'s branches', (await d.textContent('body')).includes('Branches (2)') && (await d.textContent('body')).includes('San Roque'));
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'} · errors: ${errors.length ? errors.join('; ') : 'none'}`); await b.close(); })();

// Bulk prices, price levels, quick quantity, stock tiles + sort, busiest hours (owner, 2026-12-22: ideas from videos, our own design).
// A product with bulk prices (10+ ₱17.50) and Wholesale/Suki/Special prices: the POS uses the bulk price at 10, the cashier picks Special on ⋯,
// ¼ sets a quarter; the sale keeps the price used. Products shows All / In stock / Low / Out tiles and sorts; Reports shows Busiest hours.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { try { if (!localStorage.getItem("kw-layout")) localStorage.setItem("kw-layout", "phone"); } catch (e) {} }); // written for the phone POS (a computer now opens in the desktop layout)
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-autospeak', '0'); localStorage.setItem('kw-zvoice', '0'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(15000);
  const U = 'http://localhost:8765/phone-test.html';
  await d.goto(U + '#products-new'); await d.waitForSelector('#pf-name');
  await d.fill('#pf-name', 'Tier Test Milk'); await d.fill('#pf-price', '20'); await d.fill('#pf-cost', '15');
  await d.locator('#pf-prices summary').click(); await d.fill('#pf-tiers', '10+ 17.50, 50+ 16'); await d.fill('#pf-lv-w', '17'); await d.fill('#pf-lv-v', '18.67');
  if (await d.locator('#pf-open').count()) await d.fill('#pf-open', '100').catch(() => {});
  await d.locator('form button[type=submit]').first().click(); await d.waitForTimeout(1500);
  await d.waitForFunction(() => /^#products-p-/.test(location.hash)); const prod = { id: await d.evaluate(() => location.hash.slice('#products-p-'.length)) };
  await d.click('button:has-text("Edit")'); await d.waitForSelector('#pf-tiers', { state: 'attached' });
  const saved = [await d.inputValue('#pf-tiers'), await d.inputValue('#pf-lv-w'), await d.inputValue('#pf-lv-m'), await d.inputValue('#pf-lv-v')];
  T(saved[0] === '10+ 17.50, 50+ 16.00' && saved[1] === '17.00' && saved[2] === '' && saved[3] === '18.67', 'product form saves bulk prices and Wholesale/Special prices (shown again on Edit)', saved.join(' | '));
  const db = async (f) => d.evaluate(f);
  await d.evaluate(async () => { const db = await window.claude.use('db'); await db.doc('customers/ptc1').set({ name: 'Test Suki', phone: null, limit: null, level: 'v', createdAt: new Date().toISOString() }); });
  await d.goto(U + '#sell'); await d.waitForTimeout(1500);
  await d.evaluate((id) => { window.__kwTest = true; }, prod.id);
  await d.locator('input[type=search]').first().fill('Tier Test').catch(() => {}); await d.waitForTimeout(400);
  await d.locator('text=Tier Test Milk').first().click(); await d.waitForTimeout(500);
  if (!(await d.locator('#dlg #q-' + prod.id).isVisible().catch(() => false))) { await d.locator('button:has-text("Charge")').first().click().catch(() => {}); await d.waitForTimeout(600); }
  await d.waitForSelector('#dlg #q-' + prod.id, { state: 'visible' });
  await d.fill('#dlg #q-' + prod.id, '10'); await d.waitForTimeout(600);
  if (!(await d.locator('#dlg #mcart').count())) { await d.locator('button:has-text("Charge")').first().click(); await d.waitForTimeout(500); }
  let cartTxt = await d.locator('#dlg').innerText();
  T(/₱17\.50 · Bulk 10\+/.test(cartTxt) && /₱175\.00/.test(cartTxt), 'POS: 10 pieces use the bulk price ₱17.50 (₱175.00)', cartTxt.match(/Tier Test Milk[\s\S]{0,120}/)?.[0]);
  // customer pricing: a Special-price customer gets that price on 1 piece; bulk still wins at 10
  await d.fill('#dlg #q-' + prod.id, '1'); await d.waitForTimeout(400); await d.selectOption('#dlg #priceCust', 'ptc1'); await d.waitForTimeout(500);
  cartTxt = await d.locator('#dlg').innerText(); T(/₱18\.67 · Special price/.test(cartTxt), 'Customer price: a Special-price customer gets ₱18.67 on 1 piece', cartTxt.match(/Tier Test Milk[\s\S]{0,120}/)?.[0]);
  await d.fill('#dlg #q-' + prod.id, '10'); await d.waitForTimeout(500); cartTxt = await d.locator('#dlg').innerText(); T(/₱17\.50 · Bulk 10\+/.test(cartTxt), 'Customer price: bulk ₱17.50 still wins at 10 (lowest price)', cartTxt.match(/Tier Test Milk[\s\S]{0,120}/)?.[0]);
  await d.selectOption('#dlg #priceCust', ''); await d.waitForTimeout(400);
  await d.click('#dlg #lp-' + prod.id); await d.waitForSelector('#ldQty');
  const lv = await d.locator('#ldLevel').innerText(); T(/Wholesale · ₱17\.00/.test(lv) && /Special price · ₱18\.67/.test(lv) && !/Suki/.test(lv), '⋯ shows only the levels the product has', lv);
  await d.click('#ldLevel button:has-text("Wholesale")'); await d.click('button:has-text("Clear")'); await d.click('button:has-text("¾")');
  T(/0\.75 × ₱17\.00 \(Wholesale\) = ₱12\.75/.test(await d.locator('#ldShow').innerText()), '¾ + Wholesale shows 0.75 × ₱17.00 = ₱12.75', await d.locator('#ldShow').innerText());
  await d.click('button:has-text("+20")'); T(/20\.75 × ₱17\.00 \(Wholesale\)/.test(await d.locator('#ldShow').innerText()), '+20 adds; the lower of Wholesale and bulk wins', await d.locator('#ldShow').innerText());
  await d.click('#ldOk'); await d.waitForTimeout(800);
  cartTxt = await d.locator('#dlg').innerText().catch(() => ''); T(/₱352\.75/.test(cartTxt), 'cart total follows (20.75 × ₱17.00 = ₱352.75)', cartTxt.match(/Tier Test Milk[\s\S]{0,140}/)?.[0]);
  await d.keyboard.press('Escape').catch(() => {});
  // bundle prices: 7 candies with "3 for 10" = 2 bundles (₱20) + 1 at ₱4 = ₱24
  await d.evaluate(async () => { const db = await window.claude.use('db'); await db.doc('products/pb1').set({ name: 'Bundle Candy', unit: 'pc', price: 400, cost: 250, reorder: 0, category: null, barcodes: [], archived: false, bundles: [{ n: 3, price: 1000 }], createdAt: new Date().toISOString() }); await db.doc('moves/pbm1').set({ productId: 'pb1', kind: 'stock_in', qty: 100, at: new Date().toISOString() }); });
  await d.goto(U + '#sell'); await d.waitForTimeout(1200); await d.locator('input[type=search]').first().fill('Bundle Candy').catch(() => {}); await d.waitForTimeout(400);
  await d.locator('text=Bundle Candy').first().click(); await d.waitForTimeout(500);
  if (!(await d.locator('#dlg #q-pb1').isVisible().catch(() => false))) { await d.locator('button:has-text("Charge")').first().click().catch(() => {}); await d.waitForTimeout(600); }
  await d.fill('#dlg #q-pb1', '7'); await d.waitForTimeout(600);
  cartTxt = await d.locator('#dlg').innerText(); T(/3 for ₱10\.00/.test(cartTxt) && /₱24\.00/.test(cartTxt), 'Bundle: 7 × (3 for ₱10) = ₱24.00', cartTxt.match(/Bundle Candy[\s\S]{0,140}/)?.[0]);
  await d.fill('#dlg #q-pb1', '2'); await d.waitForTimeout(500); cartTxt = await d.locator('#dlg').innerText(); T(/₱8\.00/.test(cartTxt) && !/3 for/.test(cartTxt.match(/Bundle Candy[\s\S]{0,80}/)?.[0] || ''), 'Bundle: 2 pieces stay at the regular ₱4.00', cartTxt.match(/Bundle Candy[\s\S]{0,100}/)?.[0]);
  await d.keyboard.press('Escape').catch(() => {});
  // below-cost warning: a Wholesale price under the cost asks before saving
  await d.goto(U + '#products-p-pb1'); await d.waitForTimeout(900); await d.click('button:has-text("Edit")'); await d.waitForSelector('#pf-bundle', { state: 'attached' });
  T(await d.inputValue('#pf-bundle') === '3 for 10.00', 'product form shows the bundle', await d.inputValue('#pf-bundle'));
  if (!(await d.evaluate(() => document.getElementById('pf-prices')?.open))) await d.locator('#pf-prices summary').click(); await d.fill('#pf-lv-w', '2.00'); await d.locator('form button[type=submit]').first().click(); await d.waitForTimeout(600);
  const warn = await d.locator('#dlg').innerText().catch(() => ''); T(/Below your cost/.test(warn) && /Wholesale ₱2\.00/.test(warn), 'below-cost warning names the Wholesale price before saving', warn.slice(0, 200));
  await d.click('#dlg button:has-text("Fix it")'); await d.waitForTimeout(300);
  T(await d.evaluate(() => !!document.getElementById('pf-lv-w')), 'Fix it keeps the form open, nothing saved');
  // sizes of one product: two sizes show as one photo, a tap asks which size
  await d.evaluate(async () => { const db = await window.claude.use('db'); const now = new Date().toISOString();
    await db.doc('products/sz1').set({ name: 'Test Shampoo Sachet', grp: 'Test Shampoo', size: 'Sachet', unit: 'pc', price: 800, cost: 600, reorder: 0, barcodes: [], archived: false, createdAt: now });
    await db.doc('products/sz2').set({ name: 'Test Shampoo 170ml', grp: 'Test Shampoo', size: '170 ml', unit: 'pc', price: 9500, cost: 8000, reorder: 0, barcodes: [], archived: false, createdAt: now });
    await db.doc('moves/szm1').set({ productId: 'sz1', kind: 'stock_in', qty: 50, at: now }); await db.doc('moves/szm2').set({ productId: 'sz2', kind: 'stock_in', qty: 5, at: now }); });
  await d.goto(U + '#sell'); await d.waitForTimeout(1200); await d.locator('input[type=search]').first().fill('').catch(() => {}); await d.waitForTimeout(500);
  const szTile = d.locator('text=Test Shampoo · 2 sizes'); T(await szTile.count() >= 1 && !(await d.locator('.tiles >> text=Test Shampoo 170ml').count()), 'two sizes show as one photo "Test Shampoo · 2 sizes"');
  await szTile.first().click(); await d.waitForSelector('#sizePick'); const sp = await d.locator('#sizePick').innerText();
  T(/Sachet/.test(sp) && /170 ml/.test(sp) && /₱8\.00/.test(sp) && /₱95\.00/.test(sp), 'tapping it asks "Which size?" with each price', sp.replace(/\n/g, ' '));
  await d.click('#sizePick button:has-text("170 ml")'); await d.waitForTimeout(400);
  await d.locator('button:has-text("Charge")').first().click(); await d.waitForTimeout(500); const szCart = await d.locator('#dlg').innerText().catch(() => '');
  T(/Test Shampoo 170ml/.test(szCart) && !/Test Shampoo Sachet/.test(szCart), 'the chosen size goes into the sale', szCart.slice(0, 200)); await d.keyboard.press('Escape').catch(() => {});
  await d.locator('input[type=search]').first().fill('Test Shampoo').catch(() => {}); await d.waitForTimeout(400);
  T(await d.locator('.tiles >> text=Test Shampoo 170ml').count() >= 1, 'searching shows every size');
  await d.locator('input[type=search]').first().fill('').catch(() => {});
  await d.goto(U + '#products-p-sz1'); await d.waitForTimeout(800); await d.click('button:has-text("Edit")'); await d.waitForSelector('#pf-grp', { state: 'attached' });
  T(await d.inputValue('#pf-grp') === 'Test Shampoo' && await d.inputValue('#pf-size') === 'Sachet', 'product form shows the group and size');
  // stock tiles + sort
  await d.goto(U + '#products'); await d.waitForTimeout(1200);
  T(await d.locator('#stockTiles').count() === 1 && /In stock/.test(await d.locator('#stockTiles').innerText()), 'Products shows All / In stock / Low / Out tiles', await d.locator('#stockTiles').innerText().catch(() => ''));
  await d.click('#stTile-out'); await d.waitForTimeout(300); T(!/Tier Test Milk/.test(await d.locator('.view').innerText()), 'Out tile hides a product that has stock');
  await d.click('#stTile-all'); await d.click('#pSort-stock'); await d.waitForTimeout(300); T(await d.locator('#pSort-stock[aria-pressed=true]').count() === 1, 'sort Stock low → high is chosen');
  // busiest hours
  // customer page shows and keeps their price
  await d.goto(U + '#utang-c-ptc1'); await d.waitForTimeout(1200); T(await d.inputValue('#cdLevel').catch(() => '') === 'v', 'Customer page shows their price (Special)', await d.locator('.view').innerText().catch(() => '').then((x) => x.slice(0, 200)));
  await d.evaluate(async (id) => { const db = await window.claude.use('db'); const t = new Date(); t.setHours(17, 40, 0, 0); await db.doc('sales/tp1').set({ at: t.toISOString(), method: 'cash', total: 6000, subtotal: 6000, discount: 0, voided: false, lines: [{ productId: id, name: 'Tier Test Milk', qty: 3, price: 2000, cost: 1500 }] }); }, prod.id);
  await d.evaluate(async () => { const db = await window.claude.use('db'); for (let i = 0; i < 6; i++) { const t = new Date(); t.setHours(i < 4 ? 17 : 9, 10 + i, 0, 0); await db.doc('sales/bh' + i).set({ at: t.toISOString(), method: 'cash', total: 5000, subtotal: 5000, discount: 0, voided: false, lines: [] }); } });
  await d.goto(U + '#reports'); await d.waitForTimeout(1800);
  const busy = await d.locator('#busyCard').innerText().catch(() => ''); T(/Busiest: 5pm–6pm/.test(busy) && /Quietest: 9am/.test(busy), 'Reports: Busiest hours names 5pm–6pm and the quietest hour', busy);
  const top = await d.locator('#topCard').innerText().catch(() => ''); T(/Top products/.test(top) && /1\. Tier Test Milk/.test(top), 'Reports: Top products lists the best seller first', top.slice(0, 200));
  await d.click('#top-profit'); await d.waitForTimeout(200); T(/₱15\.00/.test(await d.locator('#topList').innerText()), 'Top products by profit shows ₱15.00 (3 × ₱5)', await d.locator('#topList').innerText().catch(() => ''));
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? 'FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

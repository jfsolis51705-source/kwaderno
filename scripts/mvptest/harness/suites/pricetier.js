// Bulk prices, price levels, quick quantity, stock tiles + sort, busiest hours (owner, 2026-12-22: ideas from videos, our own design).
// A product with bulk prices (10+ ₱17.50) and Wholesale/Member/VIP prices: the POS uses the bulk price at 10, the cashier picks VIP on ⋯,
// ¼ sets a quarter; the sale keeps the price used. Products shows All / In stock / Low / Out tiles and sorts; Reports shows Busiest hours.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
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
  T(saved[0] === '10+ 17.50, 50+ 16.00' && saved[1] === '17.00' && saved[2] === '' && saved[3] === '18.67', 'product form saves bulk prices and Wholesale/VIP prices (shown again on Edit)', saved.join(' | '));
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
  // customer pricing: a VIP customer gets the VIP price on 1 piece; bulk still wins at 10
  await d.fill('#dlg #q-' + prod.id, '1'); await d.waitForTimeout(400); await d.selectOption('#dlg #priceCust', 'ptc1'); await d.waitForTimeout(500);
  cartTxt = await d.locator('#dlg').innerText(); T(/₱18\.67 · VIP/.test(cartTxt), 'Customer price: a VIP customer gets ₱18.67 on 1 piece', cartTxt.match(/Tier Test Milk[\s\S]{0,120}/)?.[0]);
  await d.fill('#dlg #q-' + prod.id, '10'); await d.waitForTimeout(500); cartTxt = await d.locator('#dlg').innerText(); T(/₱17\.50 · Bulk 10\+/.test(cartTxt), 'Customer price: bulk ₱17.50 still wins at 10 (lowest price)', cartTxt.match(/Tier Test Milk[\s\S]{0,120}/)?.[0]);
  await d.selectOption('#dlg #priceCust', ''); await d.waitForTimeout(400);
  await d.click('#dlg #lp-' + prod.id); await d.waitForSelector('#ldQty');
  const lv = await d.locator('#ldLevel').innerText(); T(/Wholesale · ₱17\.00/.test(lv) && /VIP · ₱18\.67/.test(lv) && !/Member/.test(lv), '⋯ shows only the levels the product has', lv);
  await d.click('#ldLevel button:has-text("Wholesale")'); await d.click('button:has-text("Clear")'); await d.click('button:has-text("¾")');
  T(/0\.75 × ₱17\.00 \(Wholesale\) = ₱12\.75/.test(await d.locator('#ldShow').innerText()), '¾ + Wholesale shows 0.75 × ₱17.00 = ₱12.75', await d.locator('#ldShow').innerText());
  await d.click('button:has-text("+20")'); T(/20\.75 × ₱17\.00 \(Wholesale\)/.test(await d.locator('#ldShow').innerText()), '+20 adds; the lower of Wholesale and bulk wins', await d.locator('#ldShow').innerText());
  await d.click('#ldOk'); await d.waitForTimeout(800);
  cartTxt = await d.locator('#dlg').innerText().catch(() => ''); T(/₱352\.75/.test(cartTxt), 'cart total follows (20.75 × ₱17.00 = ₱352.75)', cartTxt.match(/Tier Test Milk[\s\S]{0,140}/)?.[0]);
  await d.keyboard.press('Escape').catch(() => {});
  // stock tiles + sort
  await d.goto(U + '#products'); await d.waitForTimeout(1200);
  T(await d.locator('#stockTiles').count() === 1 && /In stock/.test(await d.locator('#stockTiles').innerText()), 'Products shows All / In stock / Low / Out tiles', await d.locator('#stockTiles').innerText().catch(() => ''));
  await d.click('#stTile-out'); await d.waitForTimeout(300); T(!/Tier Test Milk/.test(await d.locator('.view').innerText()), 'Out tile hides a product that has stock');
  await d.click('#stTile-all'); await d.click('#pSort-stock'); await d.waitForTimeout(300); T(await d.locator('#pSort-stock[aria-pressed=true]').count() === 1, 'sort Stock low → high is chosen');
  // busiest hours
  // customer page shows and keeps their price
  await d.goto(U + '#utang-c-ptc1'); await d.waitForTimeout(1200); T(await d.inputValue('#cdLevel').catch(() => '') === 'v', 'Customer page shows their price (VIP)', await d.locator('.view').innerText().catch(() => '').then((x) => x.slice(0, 200)));
  await d.evaluate(async (id) => { const db = await window.claude.use('db'); const t = new Date(); t.setHours(17, 40, 0, 0); await db.doc('sales/tp1').set({ at: t.toISOString(), method: 'cash', total: 6000, subtotal: 6000, discount: 0, voided: false, lines: [{ productId: id, name: 'Tier Test Milk', qty: 3, price: 2000, cost: 1500 }] }); }, prod.id);
  await d.evaluate(async () => { const db = await window.claude.use('db'); for (let i = 0; i < 6; i++) { const t = new Date(); t.setHours(i < 4 ? 17 : 9, 10 + i, 0, 0); await db.doc('sales/bh' + i).set({ at: t.toISOString(), method: 'cash', total: 5000, subtotal: 5000, discount: 0, voided: false, lines: [] }); } });
  await d.goto(U + '#reports'); await d.waitForTimeout(1800);
  const busy = await d.locator('#busyCard').innerText().catch(() => ''); T(/Busiest: 5pm–6pm/.test(busy) && /Quietest: 9am/.test(busy), 'Reports: Busiest hours names 5pm–6pm and the quietest hour', busy);
  const top = await d.locator('#topCard').innerText().catch(() => ''); T(/Top products/.test(top) && /1\. Tier Test Milk/.test(top), 'Reports: Top products lists the best seller first', top.slice(0, 200));
  await d.click('#top-profit'); await d.waitForTimeout(200); T(/₱15\.00/.test(await d.locator('#topList').innerText()), 'Top products by profit shows ₱15.00 (3 × ₱5)', await d.locator('#topList').innerText().catch(() => ''));
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? 'FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

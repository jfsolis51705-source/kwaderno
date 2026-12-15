// Self-order kiosk: only for food businesses (Settings switch), customer orders on a tablet → POS takes the payment → kitchen gets K-number.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const S = process.argv[2];
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-layout', 'tablet-land'); window.__kwKioskIdle = 3000; });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(10000);
  const store = () => d.evaluate(() => [...window.__store.entries()].filter(([k]) => /^(kiosk|kitchen)\//.test(k)).map(([k, v]) => [k.split('/')[0], v]));
  const drawer = async () => { if (await d.locator('.sd-tab').count() && !(await d.locator('.sd-wrap.open').count())) { await d.locator('.sd-tab').click(); await d.waitForTimeout(400); } };
  const setBiz = (biz, kiosk) => d.evaluate(async ([bz, ki]) => { const db = await window.claude.use('db'); const p = window.__store.get('store/profile') || {}; await db.doc('store/profile').set({ ...p, bizType: bz, kiosk: ki }); }, [biz, kiosk]);
  await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForSelector('.tile');
  // 1. retail store: no kiosk anywhere
  await setBiz('retail', true); await d.waitForTimeout(400); await d.goto('http://localhost:8765/phone-test.html#home-settings'); await d.waitForTimeout(1200);
  T(await d.locator('#kioskSet').isHidden(), 'retail: Settings hides the kiosk option');
  await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForTimeout(800); await drawer(); T(await d.locator('#kioskBtn, #kioskBtnD').count() === 0, 'retail: no kiosk button in the POS even if switched on');
  // 2. Settings: choosing a food business shows the option; new food types are there
  await d.goto('http://localhost:8765/phone-test.html#home-settings'); await d.waitForTimeout(1000);
  const types = await d.locator('[role=radiogroup] button').allInnerTexts(); console.log('types:', types.join(' | '));
  T(['Milk tea', 'Bakery', 'Food stall', 'Coffee shop', 'Restaurant / canteen'].every((t) => types.some((x) => x.includes(t))), 'business types include restaurant, coffee, milk tea, bakery, food stall');
  await d.locator('[role=radiogroup] button', { hasText: 'Restaurant / canteen' }).click();
  T(await d.locator('#kioskSet').isVisible() && await d.locator('#kioskChk').count() === 1, 'restaurant: Settings shows "Self-order kiosk"');
  await d.locator('[role=radiogroup] button', { hasText: 'Grocery' }).click(); T(await d.locator('#kioskSet').isHidden(), 'switching to grocery hides it again');
  await d.locator('[role=radiogroup] button', { hasText: 'Coffee shop' }).click(); await d.locator('#kioskChk').check();
  await d.locator('button', { hasText: /^Save$/ }).click(); await d.waitForTimeout(800); if (await d.locator('#dlg[open]').count()) { await d.locator('#dlg[open] button', { hasText: /No thanks/ }).click().catch(() => {}); await d.waitForTimeout(400); }
  const prof = await d.evaluate(() => window.__store.get('store/profile')); T(prof.bizType === 'coffee' && prof.kiosk === true, 'saved: coffee shop with kiosk on', JSON.stringify({ b: prof.bizType, k: prof.kiosk }));
  // 3. POS → turn this device into the kiosk
  await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForTimeout(1000); await drawer();
  const kb = d.locator('#kioskBtn:visible, #kioskBtnD:visible').first(); T(await kb.count() === 1, 'coffee shop: 🧍 Kiosk button in the POS');
  await kb.click(); await d.waitForSelector('#kioskOrders'); await d.locator('#kioskStart').click(); await d.waitForSelector('#kiosk');
  T(await d.locator('#kioStart').isVisible() && await d.evaluate(() => document.documentElement.classList.contains('kioskmode')), 'kiosk opens full screen with "Tap to order"');
  await d.screenshot({ path: `${S}/kiosk-hello.png` });
  await d.locator('#kioStart').click(); await d.locator('#kioType-take').click();
  const tiles = d.locator('.kio-add'); T(await tiles.count() > 0, 'menu shows items', await tiles.count());
  const name0 = await d.locator('.kio-tile .n').nth(0).innerText();
  await tiles.nth(0).click(); await tiles.nth(0).click(); await tiles.nth(1).click(); await d.waitForTimeout(200);
  T(/View my order \(3\)/.test(await d.locator('#kioReview').innerText()), 'bottom bar: View my order (3)', await d.locator('#kioReview').innerText());
  await d.screenshot({ path: `${S}/kiosk-menu.png` });
  // idle: "Still ordering?" then start over
  await d.waitForTimeout(4200); T(await d.locator('.kio-warn').count() === 1, 'idle → "Still ordering?"');
  await d.locator('.kio-warn button', { hasText: 'Yes' }).click(); T(await d.locator('.kio-warn').count() === 0 && await d.locator('#kioReview').count() === 1, 'Yes keeps the order');
  await d.locator('#kioReview').click(); const tot = await d.locator('#kioTotal').innerText();
  await d.locator('#kioPlace').click(); await d.waitForSelector('#kioDone');
  const no = await d.locator('#kioNo').innerText(); T(no === 'K1', 'thank-you screen shows order number K1', no);
  await d.screenshot({ path: `${S}/kiosk-done.png` });
  let st = await store(); const ko = st.find(([c]) => c === 'kiosk')?.[1];
  T(ko && ko.status === 'waiting' && ko.type === 'take' && ko.lines.length === 2 && ko.lines[0].q === 2 && ko.lines[0].n === name0, 'kiosk order saved: waiting, takeout, 2 lines', JSON.stringify(ko));
  T(ko && !Object.keys(ko).some((k) => /name|phone|customer/i.test(k)), 'no customer details in the kiosk order');
  T(!st.some(([c]) => c === 'kitchen'), 'not in the kitchen before it is paid');
  // second order gets K2; idle → start over clears a half order
  await d.locator('#kioNew').click(); await d.locator('#kioStart').click(); await d.locator('#kioType-dine').click(); await d.locator('.kio-add').nth(2).click();
  await d.waitForTimeout(4200); await d.waitForTimeout(1800); T(await d.locator('#kioStart').isVisible(), 'no answer → starts over');
  // staff leave: hold 🔒
  const lb = await d.locator('#kioLock').boundingBox(); await d.mouse.move(lb.x + 10, lb.y + 10); await d.mouse.down(); await d.waitForTimeout(300); await d.mouse.up(); await d.waitForTimeout(300);
  T(!(await d.locator('#dlg[open]').count()), 'a short tap on 🔒 does nothing');
  await d.mouse.down(); await d.waitForTimeout(1800); await d.mouse.up(); await d.waitForSelector('#dlg[open]');
  await d.locator('#dlg[open] button', { hasText: 'Close kiosk' }).click(); await d.waitForTimeout(800);
  T(await d.locator('#kiosk').count() === 0 && await d.evaluate(() => localStorage.getItem('kw-kiosk')) === null, 'holding 🔒 → staff closes the kiosk');
  // 4. POS loads K1, charges, kitchen gets K1
  await d.waitForTimeout(800); await drawer(); const kb2 = d.locator('#kioskBtn:visible, #kioskBtnD:visible').first(); T(/1/.test(await kb2.innerText()), 'POS shows 1 kiosk order waiting', await kb2.innerText());
  await kb2.click(); await d.waitForSelector('#kioskOrders .kq'); T((await d.locator('#kioskOrders').innerText()).includes('K1') && (await d.locator('#kioskOrders').innerText()).includes(tot.replace(/\s/g, ' ').trim().slice(0, 3)), 'kiosk order list shows K1 and its total');
  await d.locator('#kioskOrders button', { hasText: 'Load into POS' }).click(); await d.waitForTimeout(500);
  T((await d.locator('.mobile-cart, .cart.desktop').first().innerText()).includes('2'), 'loaded: the sale on screen has the 2 kiosk items');
  if (!(await d.locator('.cart.desktop').isVisible().catch(() => false))) { await d.locator('.mobile-cart').click(); await d.waitForTimeout(300); }
  const scope = (await d.locator('#dlg[open]').count()) ? d.locator('#dlg') : d.locator('.cart.desktop');
  const btn = scope.locator('button', { hasText: /^Charge/ }); await btn.scrollIntoViewIfNeeded(); await btn.click({ force: true }); await d.waitForTimeout(900);
  st = await store(); const ki = st.find(([c]) => c === 'kitchen')?.[1], ko2 = st.find(([c]) => c === 'kiosk')?.[1];
  T(ki && ki.no === 'K1' && ki.type === 'take' && ki.lines.length === 2, 'paid → kitchen gets order K1 (takeout, 2 lines)', JSON.stringify(ki));
  T(ko2 && ko2.status === 'paid' && ko2.saleId, 'kiosk order marked paid with its sale', JSON.stringify(ko2));
  const sale = await d.evaluate(() => [...window.__store.entries()].filter(([k]) => /^sales\//.test(k)).map(([, v]) => v).pop()); T(sale && sale.kioskNo === 'K1' && sale.lines.length === 2, 'the sale keeps K1');
  // 5. reload with kiosk on reopens it
  await d.evaluate(() => localStorage.setItem('kw-kiosk', '1')); await d.reload(); await d.waitForTimeout(1500); if (!(await d.evaluate(() => window.__store.get('store/profile')?.kiosk))) await setBiz('coffee', true); /* the test store lives in memory */ await d.waitForTimeout(1500); T(await d.locator('#kiosk').count() === 1, 'reload keeps the device in kiosk mode');
  // 6. phone width: no sideways scroll
  await d.setViewportSize({ width: 390, height: 844 }); await d.waitForTimeout(400); await d.locator('#kioStart').click(); await d.locator('#kioType-dine').click(); await d.waitForTimeout(300);
  T(await d.evaluate(() => { const o = document.getElementById('kiosk'); return o.scrollWidth <= o.clientWidth + 1; }), 'phone width: kiosk fits, no sideways scroll');
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `FAILED (${fails})` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

// Self-order kiosk: only for food businesses (Settings switch), customer orders on a tablet → POS takes the payment → kitchen gets K-number.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const S = process.argv[2];
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-layout', 'tablet-land'); window.__kwKioskIdle = 3000; });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(10000);
  const store = () => d.evaluate(() => [...window.__store.entries()].filter(([k, v]) => /^(kiosk|kitchen)\//.test(k) && v.kind !== 'assist').map(([k, v]) => [k.split('/')[0], v]));
  const drawer = async () => { if (await d.locator('.sd-tab').count() && !(await d.locator('.sd-wrap.open').count())) { await d.locator('.sd-tab').click(); await d.waitForTimeout(400); } };
  const setBiz = (biz, kiosk) => d.evaluate(async ([bz, ki]) => { const db = await window.claude.use('db'); const p = window.__store.get('store/profile') || {}; await db.doc('store/profile').set({ ...p, bizType: bz, kiosk: ki }); }, [biz, kiosk]);
  await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForSelector('.tile');
  // 1. retail store: no kiosk anywhere
  await setBiz('retail', true); await d.waitForTimeout(400); await d.goto('http://localhost:8765/phone-test.html#home-settings'); await d.waitForTimeout(1200);
  T(!(await d.locator('#kioskChk').count()) && (await d.locator('#dineChk').count()) === 1, 'retail: Settings hides the kiosk option (only "Also sells cooked food")');
  await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForTimeout(800); await drawer(); T(await d.locator('#kioskBtn, #kioskBtnD').count() === 0, 'retail: no kiosk button in the POS even if switched on');
  // 2. Settings: choosing a food business shows the option; new food types are there
  await d.goto('http://localhost:8765/phone-test.html#home-settings'); await d.waitForTimeout(1000);
  T(!(await d.locator('#countryCard ~ .card [role=radiogroup] button', { hasText: 'Coffee shop' }).count()) && await d.locator('#bizNow').count() === 1, 'Settings shows the business type (chosen at sign-up), no type buttons');
  await setBiz('food-tab', false); await d.goto('http://localhost:8765/phone-test.html#home-settings'); await d.waitForTimeout(1000);
  T(await d.locator('#kioskSet').isVisible() && await d.locator('#kioskChk').count() === 1, 'restaurant: Settings shows "Self-order kiosk"');
  await setBiz('grocery', false); await d.goto('http://localhost:8765/phone-test.html#home-settings'); await d.waitForTimeout(1000); T(!(await d.locator('#kioskChk').count()), 'grocery: no kiosk option (F&B only)');
  await setBiz('coffee', false); await d.goto('http://localhost:8765/phone-test.html#home-settings'); await d.waitForTimeout(1000); await d.locator('#kioskChk').check();
  await d.locator('button', { hasText: /^Save$/ }).click(); await d.waitForTimeout(800); if (await d.locator('#dlg[open]').count()) { await d.locator('#dlg[open] button', { hasText: /No thanks/ }).click().catch(() => {}); await d.waitForTimeout(400); }
  const prof = await d.evaluate(() => window.__store.get('store/profile')); T(prof.bizType === 'coffee' && prof.kiosk === true, 'saved: coffee shop with kiosk on', JSON.stringify({ b: prof.bizType, k: prof.kiosk }));
  // 3. POS → turn this device into the kiosk
  await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForTimeout(1000); await drawer();
  const kb = d.locator('#kioskBtn:visible, #kioskBtnD:visible').first(); T(await kb.count() === 1, 'coffee shop: 🧍 Kiosk button in the POS');
  await kb.click(); await d.waitForSelector('#kioskOrders'); await d.locator('#kioskStart').click(); await d.waitForSelector('#kiosk');
  T(await d.locator('#kioType-dine').isVisible() && await d.evaluate(() => document.documentElement.classList.contains('kioskmode')), 'kiosk opens full screen on Dine-in / Takeout');
  T(await d.locator('#kioPwd').isVisible() && /Senior citizen or PWD/.test(await d.locator('#kioPwd').innerText()), 'start screen: senior citizen / PWD note (discount at the counter)');
  await d.locator('#kioA11y').click(); T(await d.evaluate(() => document.getElementById('kiosk').classList.contains('kio-low')), '♿ moves the kiosk lower and bigger'); await d.locator('#kioA11y').click();
  await d.screenshot({ path: `${S}/kiosk-hello.png` });
  await d.locator('#kioType-take').click();
  T(await d.locator('.kio-steps li').count() === 4 && /Choose food/.test(await d.locator('.kio-steps li.now').innerText()) && await d.locator('.kio-steps li.done').count() === 1, 'step bar: 1 done, now 2 Choose food');
  const cats = await d.locator('.kio-cat').count(); T(cats >= 2 && /Favourites/.test(await d.locator('.kio-cat').nth(0).innerText()), 'picture category rail with Favourites first', cats);
  const tiles = d.locator('.kio-add'); T(await tiles.count() > 0, 'menu shows items', await tiles.count());
  // give the 2nd item choices: a drink (one, +₱6) and optional add-ons
  const pid2 = await tiles.nth(1).getAttribute('data-pid');
  await d.evaluate(async (id) => { const db = await window.claude.use('db'); const p = window.__store.get('products/' + id); await db.doc('products/' + id).set({ ...p, opts: [{ g: 'Drink', req: true, c: [{ n: 'Iced tea', a: 0 }, { n: 'Soft drink', a: 600 }] }, { g: 'Add-ons', req: false, c: [{ n: 'Extra rice', a: 2000 }, { n: 'Egg', a: 1500 }] }] }); }, pid2);
  await d.waitForTimeout(500);
  const name0 = await d.locator('.kio-tile .n').nth(0).innerText();
  await tiles.nth(0).click(); await d.waitForSelector('#kioItem'); T(await d.locator('#kioQ').innerText() === '1', 'item screen: quantity starts at 1');
  await d.locator('#kioQp').click(); T(/Add to order/.test(await d.locator('#kioAddItem').innerText()), 'item without choices: Add to order'); await d.locator('#kioAddItem').click();
  await d.locator(`.kio-add[data-pid="${pid2}"]`).first().click(); await d.waitForSelector('#kioItem');
  T(/Drink/.test(await d.locator('.kio-grp').nth(0).innerText()) && /choose 1 of 2/.test(await d.locator('.kio-grp').nth(0).innerText()) && /\+₱6\.00/.test(await d.locator('.kio-grp').nth(0).innerText()), 'item screen: "Drink · choose 1 of 2" with +₱6.00', await d.locator('.kio-grp').nth(0).innerText());
  await d.locator('.kio-opt', { hasText: 'Soft drink' }).click(); await d.locator('.kio-opt', { hasText: 'Egg' }).click();
  await d.screenshot({ path: `${S}/kiosk-item.png` });
  const p2 = await d.evaluate((id) => window.__store.get('products/' + id).price, pid2);
  const want = (p2 + 600 + 1500) / 100; const addTxt = await d.locator('#kioAddItem').innerText();
  T(addTxt.includes(want.toFixed(2)), 'price adds the soft drink and egg', addTxt + ' want ' + want); await d.locator('#kioAddItem').click();
  T(/View my order \(3\)/.test(await d.locator('#kioReview').innerText()) && (await d.locator('#kioCount').innerText()) === '3', 'bottom bar: Items 3, View my order (3)', await d.locator('#kioReview').innerText());
  T(await d.locator('.kio-badge').count() >= 2, 'cards show how many are in the order');
  await d.screenshot({ path: `${S}/kiosk-menu.png` });
  // Assist me calls a staff member (not an order)
  await d.locator('#kioAssist').click(); await d.waitForTimeout(300);
  T(await d.locator('#kioHelped').isVisible(), 'Assist me: "A staff member is coming"');
  const asst = await d.evaluate(() => [...window.__store.entries()].filter(([k, v]) => /^kiosk\//.test(k) && v.kind === 'assist').length); T(asst === 1, 'Assist me sends one help call', asst);
  // idle: "Still ordering?" then start over
  await d.waitForSelector('.kio-warn', { timeout: 7000 }).catch(() => {}); T(await d.locator('.kio-warn').count() === 1, 'idle → "Still ordering?"');
  await d.locator('.kio-warn button', { hasText: 'Yes' }).click(); T(await d.locator('.kio-warn').count() === 0 && await d.locator('#kioReview').count() === 1, 'Yes keeps the order');
  await d.locator('#kioReview').click(); await d.waitForSelector('.kio-review');
  T(/Check order/.test(await d.locator('.kio-steps li.now').innerText()), 'step bar: now 3 Check order');
  T(/Soft drink, Egg/.test(await d.locator('.kio-review').innerText()) && await d.locator('.kio-edit').count() === 1, 'order summary shows the choices and Edit');
  T(await d.locator('#kioMore .kio-mt').count() >= 1 && /Anything else\?/.test(await d.locator('#kioMore').innerText()), '"Anything else?" offers more food');
  await d.locator('.kio-edit').click(); await d.waitForSelector('#kioItem'); await d.locator('.kio-opt', { hasText: 'Egg' }).click(); T(/Save changes/.test(await d.locator('#kioAddItem').innerText()), 'Edit: Save changes'); await d.locator('#kioAddItem').click();
  await d.waitForSelector('.kio-review'); T(!/Egg/.test(await d.locator('.kio-lines').innerText()), 'edited: egg taken off');
  await d.locator('#kioSeg-dine').click(); await d.locator('#kioSeg-take').click();
  await d.screenshot({ path: `${S}/kiosk-review.png` });
  const tot = await d.locator('#kioTotal').innerText();
  await d.locator('#kioPlace').click(); await d.waitForSelector('#kioDone');
  const no = await d.locator('#kioNo').innerText(); T(no === 'K1', 'thank-you screen shows order number K1', no);
  await d.screenshot({ path: `${S}/kiosk-done.png` });
  let st = await store(); const ko = st.find(([c]) => c === 'kiosk')?.[1];
  T(ko && ko.status === 'waiting' && ko.type === 'take' && ko.lines.length === 2 && ko.lines[0].q === 2 && ko.lines[0].n === name0, 'kiosk order saved: waiting, takeout, 2 lines', JSON.stringify(ko));
  T(ko && ko.lines[1].o === 'Soft drink' && ko.lines[1].p === p2 + 600, 'line with choices keeps them and its price', JSON.stringify(ko?.lines?.[1]));
  T(ko && !Object.keys(ko).some((k) => /name|phone|customer/i.test(k)), 'no customer details in the kiosk order');
  T(!st.some(([c]) => c === 'kitchen'), 'not in the kitchen before it is paid');
  // second order gets K2; idle → start over clears a half order
  await d.locator('#kioNew').click(); await d.locator('#kioType-dine').click(); await d.locator('.kio-add').nth(2).click(); await d.locator('#kioAddItem').click();
  await d.locator('#kioCancel').click(); await d.locator('#kioAskYes').click(); T(await d.locator('#kioType-dine').isVisible(), 'Cancel → Yes starts over');
  await d.locator('#kioType-dine').click(); await d.locator('.kio-add').nth(2).click(); await d.locator('#kioAddItem').click();
  await d.waitForTimeout(4200); await d.waitForTimeout(1800); T(await d.locator('#kioType-dine').isVisible(), 'no answer → starts over');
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
  T(ki && ki.lines.some((l) => /\(Soft drink\)/.test(l.n)), 'the kitchen sees the drink choice', JSON.stringify(ki?.lines));
  T(ko2 && ko2.status === 'paid' && ko2.saleId, 'kiosk order marked paid with its sale', JSON.stringify(ko2));
  const sale = await d.evaluate(() => [...window.__store.entries()].filter(([k]) => /^sales\//.test(k)).map(([, v]) => v).pop()); T(sale && sale.kioskNo === 'K1' && sale.lines.length === 2, 'the sale keeps K1');
  T(sale && sale.lines.some((l) => l.productId === pid2 && l.opt && !l.custom && l.price === p2 + 600), 'the choice line stays linked to its product (stock, reports)', JSON.stringify(sale?.lines));
  // 5. reload with kiosk on reopens it
  await d.evaluate(() => localStorage.setItem('kw-kiosk', '1')); await d.reload(); await d.waitForTimeout(1500); if (!(await d.evaluate(() => window.__store.get('store/profile')?.kiosk))) await setBiz('coffee', true); /* the test store lives in memory */ await d.waitForTimeout(1500); T(await d.locator('#kiosk').count() === 1, 'reload keeps the device in kiosk mode');
  // 6. phone width: no sideways scroll
  await d.setViewportSize({ width: 390, height: 844 }); await d.waitForTimeout(400); await d.locator('#kioType-dine').click(); await d.waitForTimeout(300);
  T(await d.evaluate(() => { const o = document.getElementById('kiosk'); return o.scrollWidth <= o.clientWidth + 1; }), 'phone width: kiosk fits, no sideways scroll');
  await d.screenshot({ path: `${S}/kiosk-phone.png` });
  await d.locator(`.kio-add[data-pid="${pid2}"]`).first().click().catch(() => d.locator('.kio-add').first().click()); await d.waitForTimeout(300);
  T(await d.evaluate(() => { const o = document.getElementById('kiosk'); return o.scrollWidth <= o.clientWidth + 1; }), 'phone width: item screen fits');
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `FAILED (${fails})` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

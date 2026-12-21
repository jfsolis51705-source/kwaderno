const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errors = [];
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 }, permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript(() => { window.__kwVoiceTest = true; }); // these checks are about the voice (off in the app for now)
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-layout', 'desktop'); window.__spoken = []; if (window.speechSynthesis) window.speechSynthesis.speak = (u) => { window.__spoken.push(u.text); }; });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errors.push(e.message)); d.setDefaultTimeout(10000);
  await d.goto('http://localhost:8765/lock-test.html#products-orders'); await d.waitForSelector('h1');
  // a merchant store's order already waiting online
  await d.evaluate(() => { const st = 'stores/m1'; window.__merchant = st; window.__store.set(st, { name: 'Kainan ni Rosa', barangay: 'Poblacion', joinedAt: new Date().toISOString(), days: [] });
    window.__store.set(st + '/supplyorders/o1', { id: 'o1', status: 'new', bizType: 'food-tab', supplier: '', lines: [{ name: 'Rice 25kg', unit: 'sack', qty: '2', cost: 120000 }, { name: 'Cooking oil 1L', unit: 'btl', qty: '6', cost: 9000 }], total: 294000, sentAt: new Date().toISOString() }); });
  console.log('merchant', await d.evaluate(() => window.__merchant));
  // own store: make and send an order
  await d.getByRole('button', { name: '+ Order low stock' }).click(); await d.waitForSelector('#poSend');
  await d.click('#poSend'); await d.waitForTimeout(600);
  const own = await d.evaluate(() => [...window.__store.entries()].filter(([k]) => /(^|\/)supplyorders\//.test(k)).map(([k, v]) => [k, v.status, v.bizType, (v.lines || []).length, JSON.stringify(v).includes('customer')]));
  check('sent order goes online for the supplier (status new, store type, items)', own.some(([k, s, bt, n]) => k.startsWith('supplyorders/') && s === 'new' && bt && n > 0), JSON.stringify(own));
  check('store sees "waiting for the supplier"', /waiting for the supplier/.test(await d.locator('#poSupSt').innerText().catch(() => '')));
  // Super Admin: reload so it loads fresh, then the pop-up
  await d.goto('http://localhost:8765/lock-test.html#admin'); await d.reload();
  await d.waitForSelector('#orderAlert', { timeout: 8000 }).catch(() => {});
  const t = await d.locator('#orderAlert').innerText().catch(() => '');
  check('Super Admin gets a pop-up for new supplier orders', /new supplier order/i.test(t), t);
  check('pop-up shows store, type, items and qty', /Restaurant|Sari-sari|Grocery/.test(t) && /\d+ (sack|pc|btl|pack|bottle)/i.test(t), t);
  await d.waitForTimeout(1300); check('voice announces it', await d.evaluate(() => window.__spoken.some((x) => /order/.test(x))), await d.evaluate(() => window.__spoken.join('|')));
  await d.waitForTimeout(400); await d.screenshot({ path: process.argv[2] + '/suporder-alert.png' });
  await d.click('#oaAccept'); await d.waitForTimeout(500);
  const st = await d.evaluate(() => [...window.__store.entries()].filter(([k]) => /supplyorders\//.test(k)).map(([k, v]) => v.status));
  check('Accept marks it accepted', st.includes('accepted'), JSON.stringify(st));
  // the other order pops next (one alert per order batch)
  const t2 = await d.locator('#orderAlert').innerText().catch(() => ''); if (t2) await d.locator('#orderAlert').getByRole('button', { name: 'Later' }).click();
  await d.goto('http://localhost:8765/lock-test.html#admin-orders'); await d.waitForSelector('#supList');
  const lt = await d.locator('#supList').innerText(); check('Orders page lists all stores\' orders with type and status', /Restaurant/.test(lt) && /Accepted/.test(lt) && (await d.locator('#supList > li').count()) >= 2, lt);
  check('admin tab shows Orders', (await d.locator('.admin-groups a', { hasText: 'Orders' }).count()) === 1);
  await d.screenshot({ path: process.argv[2] + '/suporder-list.png' });
  // reload: already seen → no pop-up again
  await d.reload(); await d.waitForTimeout(3000); check('no repeat pop-up for orders already seen', (await d.locator('#orderAlert').count()) === 0);
  // out for delivery → store sees it
  const btn = d.getByRole('button', { name: /Out for delivery/ }).first(); await d.waitForSelector('#supList'); if (await btn.count()) await btn.click(); await d.waitForTimeout(400);
  // admin order detail
  await d.goto('http://localhost:8765/lock-test.html#admin-orders'); await d.waitForSelector('#supList');
  await d.locator('#supList > li', { hasText: 'Kainan ni Rosa' }).first().click(); await d.waitForSelector('#supDetail');
  const dt = await d.locator('#supDetail').innerText();
  check('admin order detail: store, type, items with qty × cost, total, timeline', /Kainan ni Rosa/.test(dt) && /Restaurant/.test(dt) && /Rice 25kg/.test(dt) && /2 sack × ₱1,200\.00/.test(dt) && /₱2,940\.00/.test(dt) && /Timeline/.test(dt) && /Accepted/.test(dt), dt);
  await d.screenshot({ path: process.argv[2] + '/suporder-detail.png', fullPage: true });
  if (await d.locator('#supShip').count()) { await d.click('#supShip'); await d.waitForTimeout(400); }
  check('Out for delivery from the detail page', /Out for delivery/.test(await d.locator('#supDetail .chip').first().innerText()));
  // store order page → Super Admin view button (owner)
  const ownId = await d.evaluate(() => [...window.__store.keys()].find((k) => /^supplyorders\//.test(k)).split('/')[1]);
  await d.goto('http://localhost:8765/lock-test.html#products-orders-' + ownId); await d.waitForSelector('#poAdminView');
  await d.click('#poAdminView'); await d.waitForSelector('#supDetail');
  check('store order page → "Super Admin view" opens the same order in the admin', (await d.evaluate(() => location.hash)) === '#admin-orders-' + ownId && /Your store|Nena|Store/.test(await d.locator('#supDetail h2').first().innerText()), await d.locator('#supDetail').innerText());
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'} · errors: ${errors.length ? errors.join('; ') : 'none'}`); await b.close(); })();

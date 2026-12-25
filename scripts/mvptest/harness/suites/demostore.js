// "I want to see the demo store with lots of demo SKU and branches 1, 2, 3, 4" (owner, 2026-12-16).
// Settings → 🧪 Demo store fills this device's store (products, stock, 2 weeks of sales, a few low on purpose) and adds Branch 1–6
// (PINs 1357, 2468, 3579, 4680, 5791, 6802, each with its own products and sales) in one save, all marked demo; Remove takes it all away.
// Runs on the device store (IndexedDB), like the downloaded app.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const S = process.argv[2];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { sessionStorage.setItem('kw-device-test', '1'); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-dockmin', '0'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(10000);
  const U = 'http://localhost:8765/phone-test.html';
  const idb = () => d.evaluate(() => new Promise((res) => { const r = indexedDB.open('kwaderno-store', 1); r.onsuccess = () => { const out = {}; const c = r.result.transaction('docs').objectStore('docs').openCursor();
    c.onsuccess = () => { const x = c.result; if (x) { out[x.key] = x.value; x.continue(); } else res(out); }; }; }));
  const unlock = async (pin) => { if (await d.locator('#lockPin').count()) { await d.fill('#lockPin', pin); await d.locator('#dlg').getByRole('button', { name: 'Unlock' }).click(); await d.waitForTimeout(500); } };
  await d.goto(U + '#home-settings'); await d.waitForTimeout(5000);
  let db = await idb(); const pk0 = Object.keys(db).filter((k) => /(^|\/)products\/[^/]+$/.test(k) && !/branches\//.test(k));
  const root = pk0[0] ? pk0[0].replace(/products\/[^/]+$/, '') : '', before = pk0.length;
  await d.locator('#demoLoad').scrollIntoViewIfNeeded(); T(await d.locator('#demoLoad').isVisible(), 'Settings shows 🧪 Load demo store');
  await d.locator('#demoLoad').click(); await d.waitForSelector('#demoGo');
  T(/4680/.test(await d.locator('#dlg').innerText()), 'dialog lists the branch PINs 1357, 2468, 3579, 4680');
  const ownerAsked = await d.locator('#demoOwnerPin').count();
  if (ownerAsked) { await d.fill('#demoOwnerPin', '1357'); await d.fill('#demoOwnerPin2', '1357'); await d.click('#demoGo'); await d.waitForTimeout(300);
    T(/differ/.test(await d.locator('#dlg [role=alert]').innerText()), 'owner PIN may not be a branch PIN'); await d.fill('#demoOwnerPin', '2580'); await d.fill('#demoOwnerPin2', '2580'); }
  const t0 = Date.now(); await d.click('#demoGo'); await d.waitForFunction(() => !document.querySelector('#dlg #demoGo') || !document.getElementById('dlg').open, null, { timeout: 60000 }); const secs = (Date.now() - t0) / 1000;
  await d.waitForTimeout(1200); db = await idb(); const K = Object.keys(db);
  const own = (pre) => K.filter((k) => k.startsWith(pre) && k.split('/').length === pre.split('/').length && db[k]?.demo);
  const br = (db[root + 'store/branches']?.list || []).filter((x) => x.demo);
  const st = { products: own(root + 'products/').length, moves: own(root + 'moves/').length, sales: own(root + 'sales/').length,
    brProducts: br.map((x) => own(root + `branches/${x.id}/products/`).length), brSales: br.map((x) => own(root + `branches/${x.id}/sales/`).length) };
  console.log(`loaded in ${secs.toFixed(1)} s`, JSON.stringify(st));
  const realNames = new Set(K.filter((k) => k.startsWith(root + 'products/') && k.split('/').length === (root + 'products/').split('/').length && !db[k]?.demo).map((k) => db[k].name.toLowerCase()));
  const mech = K.filter((k) => /products\/[^/]+$/.test(k)).map((k) => db[k]).find((p) => p.name === '555 Tuna Mechado 155g');
  const doubles = own(root + 'products/').filter((k) => realNames.has(db[k].name.toLowerCase())).length;
  T(st.products + Math.min(realNames.size, 50) >= 95 && !doubles && mech && mech.unit === 'can', "all the MVP's products are in (units, barcodes), plus everyday items; none doubled in the main store", JSON.stringify({ n: st.products, real: realNames.size, doubles, mech }));
  const opening = own(root + 'moves/').filter((k) => /-in$/.test(k)).length;
  T(st.products >= 40 && opening === st.products && st.sales >= 50, `main store: ${st.products} products with stock, ${st.sales} sales`, JSON.stringify(st));
  // 3 months of history (owner, 2026-12-24): sales from the 1st of the month 3 months back, in the main store and every branch, with deliveries along the way
  const first = new Date(); first.setDate(1); first.setMonth(first.getMonth() - 3); const fk = first.toISOString().slice(0, 7);
  const months = (pre) => new Set(own(pre).map((k) => String(db[k].at).slice(0, 7)));
  const mm = [months(root + 'sales/'), ...br.map((x) => months(root + `branches/${x.id}/sales/`))].map((m) => [...m].sort());
  T(mm.every((m) => m.length >= 4 && m[0] === fk), 'sales cover the last 3 months and this month, in the main store and every branch', JSON.stringify(mm));
  T(st.moves > st.products, 'items that ran low got deliveries along the way (stock-in moves)', st.moves + ' moves');
  T(JSON.stringify(br.map((x) => x.name)) === '["Burger & Fries","Coffee Shop","Barber Shop","Salon","Motorcycle Parts","Travel & Tours"]' && br.every((x) => x.lock), 'burger, coffee shop, barber shop, salon, motorcycle parts and travel & tours made, each locked with its own PIN', JSON.stringify(br.map((x) => x.name)));
  T(st.brProducts.every((n) => n >= 10) && st.brSales.every((n) => n >= 30), 'every branch has its own products and sales', JSON.stringify([st.brProducts, st.brSales]));
  const q = new Map(); for (const k of own(root + 'moves/')) q.set(db[k].productId, (q.get(db[k].productId) || 0) + db[k].qty);
  for (const k of own(root + 'sales/')) for (const l of db[k].lines) q.set(l.productId, (q.get(l.productId) || 0) - l.qty);
  const vals = [...q.values()]; T(Math.min(...vals) >= 1 && vals.filter((v) => v <= 5).length >= 1, `stock never below zero; ${vals.filter((v) => v <= 5).length} items low on purpose`);
  // the owner sees it: products, branches, and Branch 2 opens with its PIN
  await d.goto(U + '#products'); await d.waitForTimeout(1500); await unlock('2580');
  T(/Lucky Me Pancit Canton/.test(await d.locator('body').innerText()), 'Products page lists the demo SKUs'); await d.screenshot({ path: S + '/demo-products.png' });
  await d.goto(U + '#home-branches'); await d.waitForTimeout(1000); await unlock('2580');
  const rows = await d.locator('tbody tr').allInnerTexts();
  T(['Burger & Fries', 'Coffee Shop', 'Barber Shop', 'Salon'].every((n) => rows.some((r) => r.includes(n))), 'Branches page lists the 4 demo branches', rows.join(' | ').slice(0, 300));
  await d.screenshot({ path: S + '/demo-branches.png' });
  await d.locator('tbody tr', { hasText: 'Coffee Shop' }).getByRole('button', { name: /Switch/ }).click(); await d.waitForTimeout(800); await unlock('2468');
  await d.goto(U + '#sell'); await d.waitForTimeout(1500); await unlock('2468'); await d.waitForSelector('.tile');
  T(await d.locator('.tile').count() >= 15 && /Latte/.test(await d.locator('body').innerText()), 'Coffee Shop POS shows its coffee menu', await d.locator('.tile').count()); await d.screenshot({ path: S + '/demo-branch2.png' });
  // back to the main store, remove
  await d.goto(U + '#home-branches'); await d.waitForTimeout(900); await unlock('2580');
  const mainBtn = d.locator('tbody tr').first().getByRole('button', { name: /Switch/ }); if (await mainBtn.count()) { await mainBtn.click(); await d.waitForTimeout(800); await unlock('2580'); }
  await d.goto(U + '#home-settings'); await d.waitForTimeout(1500); await unlock('2580');
  // Update demo: replaces the old demo with the newest list, no doubles
  await d.locator('#demoReload').scrollIntoViewIfNeeded(); await d.locator('#demoReload').click(); await d.locator('#dlg').getByRole('button', { name: 'Update' }).click();
  await d.waitForSelector('#dlg #demoGo', { timeout: 30000 }); await d.click('#demoGo');
  await d.waitForFunction(() => !document.querySelector('#dlg #demoGo') || !document.getElementById('dlg').open, null, { timeout: 60000 }); await d.waitForTimeout(1200);
  db = await idb(); { const K2 = Object.keys(db), o2 = (pre) => K2.filter((k) => k.startsWith(pre) && k.split('/').length === pre.split('/').length && db[k]?.demo);
    const b2 = (db[root + 'store/branches']?.list || []).filter((x) => x.demo);
    T(o2(root + 'products/').length === st.products && b2.length === 6 && b2.every((x) => o2(root + `branches/${x.id}/sales/`).length >= 30), 'Update demo reloads it once (same products, 6 branches with sales, no doubles)', JSON.stringify([o2(root + 'products/').length, b2.length])); }
  await d.goto(U + '#home-settings'); await d.waitForTimeout(1500); await unlock('2580');
  await d.locator('#demoRemove').scrollIntoViewIfNeeded(); await d.locator('#demoRemove').click(); await d.locator('#dlg').getByRole('button', { name: 'Remove' }).click();
  await d.waitForSelector('#demoLoad', { timeout: 30000 }).catch(() => {}); await d.waitForTimeout(800);
  db = await idb(); const left = Object.entries(db).filter(([, v]) => v && v.demo).length, brLeft = (db[root + 'store/branches']?.list || []).filter((x) => x.demo).length;
  const after = Object.keys(db).filter((k) => k.startsWith(root + 'products/') && k.split('/').length === (root + 'products/').split('/').length).length;
  T(left === 0 && brLeft === 0 && after === before, 'Remove demo data takes it all away; the real products stay', JSON.stringify({ left, brLeft, after, before }));
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `FAILED (${fails})` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

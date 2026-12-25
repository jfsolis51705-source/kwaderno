// Hardware stock tools (owner, 2026-12-25: "build it icon for hardware only"): Count my stock, Take out stock, Stock helper.
// Only a hardware store shows them; they write to the same stock history, so Products and Reports see the same numbers.
const { chromium, devices } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ ...devices['Pixel 7'] }); await ctx.addInitScript(() => { try { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-autospeak', '0'); } catch {} });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(10000);
  d.on('dialog', (x) => x.accept());
  const U = 'http://localhost:8765/phone-test.html';
  await d.goto(U + '#home'); await d.waitForTimeout(2500);
  const setBiz = (biz) => d.evaluate(async (bz) => { const db = await window.claude.use('db'); const p = window.__store.get('store/profile') || {}; await db.doc('store/profile').set({ ...p, bizType: bz }); }, biz);
  const tiles = async () => { await d.goto(U + '#home'); await d.waitForTimeout(900); return d.locator('nav.apps').innerText(); };
  await setBiz('retail'); let t = await tiles();
  T(!/Count my stock|Take out stock|Stock helper/.test(t), 'sari-sari store: no hardware icons', t.replace(/\n/g, ' | '));
  await setBiz('shop-moto'); t = await tiles();
  T(/Job orders/.test(t) && /Count my stock/.test(t) && !/Take out stock|Stock helper/.test(t), 'motorcycle shop: Job orders + Count my stock (Take out and Stock helper are hardware only)', t.replace(/\n/g, ' | '));
  await setBiz('shop-hardware'); t = await tiles();
  T(/Count my stock/.test(t) && /Take out stock/.test(t) && /Stock helper/.test(t) && /Stock.in/.test(t) && /Low stock/.test(t), 'hardware store: the 3 icons, with the usual Home icons', t.replace(/\n/g, ' | '));
  T(/Stock value/.test(await d.locator('.hw-kpis').innerText()) && /Taken out today/.test(await d.locator('.hw-kpis').innerText()), 'hardware Home: Stock value and Taken out today');
  await setBiz('retail'); await tiles(); T(!(await d.locator('.hw-kpis').count()), 'sari-sari Home: no hardware stock card'); await setBiz('shop-hardware'); await tiles();
  // a product to work with
  const pid = await d.evaluate(async () => { const db = await window.claude.use('db'); const id = 'hwtest' + Date.now(); await db.doc('products/' + id).set({ name: 'Test Hammer 16oz', price: 25000, cost: 18000, unit: 'pc', category: 'Tools', createdAt: new Date().toISOString() });
    await db.doc('moves/' + id + '-o').set({ productId: id, kind: 'opening', qty: 20, at: new Date().toISOString() }); return id; });
  await d.waitForTimeout(800);
  const stock = () => d.evaluate((id) => Object.values(window.__store.all ? window.__store.all('moves') : {}).length, pid).catch(() => null);
  // Take out: more than in stock is blocked, then 5 goes through
  await d.goto(U + '#home-hwout'); await d.waitForTimeout(900);
  await d.fill('#hwmFind', 'Test Hammer'); await d.waitForTimeout(300);
  await d.locator('button', { hasText: 'Test Hammer 16oz' }).first().click(); await d.waitForTimeout(500);
  for (let i = 0; i < 24; i++) await d.locator('.hw-line .hw-sb').nth(1).click();
  T(await d.locator('.hw-line.bad').count() === 1 && await d.locator('#hwmGo').isDisabled() && /Too many/.test(await d.locator('#hwmGo').innerText()), 'take out 25 of 20: red line, button locked');
  for (let i = 0; i < 20; i++) await d.locator('.hw-line .hw-sb').nth(0).click();
  T(/Take out 5/.test(await d.locator('#hwmGo').innerText()) && !(await d.locator('#hwmGo').isDisabled()), 'take out 5: button ready');
  await d.locator('#hwmGo').click(); await d.waitForTimeout(900);
  const mv = await d.evaluate((id) => { const all = window.__store.list ? window.__store.list('moves') : null; return all; }, pid).catch(() => null);
  // Count: 15 on record, count 12, save
  await d.goto(U + '#home-hwcount'); await d.waitForTimeout(900);
  await d.locator('.hw-choice', { hasText: 'Tools' }).click(); await d.waitForTimeout(600);
  let guard = 0; while (!(await d.locator('.hw-name', { hasText: 'Test Hammer 16oz' }).count()) && guard++ < 40) { await d.locator('button', { hasText: 'Skip' }).click(); await d.waitForTimeout(150); }
  const says = await d.locator('.hw-item').innerText();
  T(/KELSON says you have 15/.test(says), 'count: KELSON says 15 after taking out 5', says.replace(/\n/g, ' | '));
  for (let i = 0; i < 3; i++) await d.locator('.hw-item .hw-sb').nth(0).click();
  T(/3 missing/.test(await d.locator('.hw-ver').innerText()), 'count 12: "3 missing"');
  await d.locator('#hwcNext').click(); await d.waitForTimeout(300);
  while (!(await d.locator('#hwcSave').count()) && guard++ < 80) { await d.locator('button', { hasText: 'Skip' }).click(); await d.waitForTimeout(150); }
  await d.locator('#hwcSave').click(); await d.waitForTimeout(1000);
  await d.goto(U + '#home-hwcount'); await d.waitForTimeout(700);
  await d.locator('.hw-choice', { hasText: 'Tools' }).click(); await d.waitForTimeout(500);
  guard = 0; while (!(await d.locator('.hw-name', { hasText: 'Test Hammer 16oz' }).count()) && guard++ < 40) { await d.locator('button', { hasText: 'Skip' }).click(); await d.waitForTimeout(150); }
  T(/KELSON says you have 12/.test(await d.locator('.hw-item').innerText()), 'after saving the count, stock is 12');
  // Stock helper: lock this phone, only stock screens
  await d.goto(U + '#home-hwhelp'); await d.waitForTimeout(800);
  await d.locator('.hw-tog').nth(1).click(); // Take out off
  await d.locator('#hwLock').click(); await d.waitForTimeout(1000);
  const hv = await d.locator('.view').first().innerText();
  T(/Add stock/.test(hv) && /Count stock/.test(hv) && !/Take out stock/.test(hv), 'helper screen: Add + Count, Take out switched off', hv.replace(/\n/g, ' | '));
  await d.goto(U + '#reports'); await d.waitForTimeout(800);
  T(/home-hwhelp/.test(d.url()) || /Stock helper/.test(await d.locator('.view').first().innerText()), 'helper phone: Reports goes back to the helper screen');
  await d.evaluate(() => { localStorage.removeItem('kw-hwhelper'); });
  // Job orders (motorcycle shop): new job with a part and labor → Start → Done → Charge in POS
  await setBiz('shop-moto'); await d.goto(U + '#home-jobs'); await d.waitForTimeout(900);
  await d.click('#jobNew'); await d.waitForTimeout(400);
  await d.locator('#dlg input').first().fill('Honda Click 125'); await d.fill('#jobLabor', '150');
  await d.fill('#jobFind', 'Test Hammer'); await d.waitForTimeout(300); await d.locator('#dlg button', { hasText: 'Test Hammer 16oz' }).first().click(); await d.waitForTimeout(300);
  T(/Total: ₱\s?400/.test(await d.locator('#dlg').innerText()), 'job total = part ₱250 + labor ₱150', await d.locator('#dlg').innerText());
  await d.click('#jobSave'); await d.waitForTimeout(900);
  T(/Honda Click 125/.test(await d.locator('#jobsView').innerText()) && /Waiting/.test(await d.locator('#jobsView').innerText()), 'job order listed as Waiting');
  await d.locator('#jobsView button', { hasText: 'Start' }).click(); await d.waitForTimeout(700); await d.locator('#jobsView button', { hasText: 'Done' }).click(); await d.waitForTimeout(700);
  await d.locator('#jobsView button', { hasText: 'Charge in POS' }).click(); await d.waitForTimeout(1200);
  const pos = await d.locator('body').innerText();
  T(/2 item\(s\)/.test(pos) && /Charge ₱\s?400/.test(pos), 'Charge in POS: the part and the labor are in the sale (2 items, ₱400)');
  await d.evaluate(async () => { const db = await window.claude.use('db'); const p = window.__store.get('store/profile') || {}; delete p.jobs; await db.doc('store/profile').set(p); });
  await d.evaluate(async () => { const db = await window.claude.use('db'); const p = window.__store.get('store/profile') || {}; delete p.hwHelp; await db.doc('store/profile').set({ ...p, bizType: 'retail' }); });
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();

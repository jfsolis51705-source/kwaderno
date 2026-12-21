// Food store: every POS order goes to the Kitchen screen (shared with the store's other devices); crew taps Start → Done → Served.
const { chromium, devices } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const S = process.argv[2];
  for (const [name, opt] of [['phone', { ...devices['Pixel 7'] }], ['tablet', { viewport: { width: 1180, height: 820 }, hasTouch: true }], ['desktop', { viewport: { width: 1440, height: 900 } }]]) {
    const ctx = await b.newContext(opt); await ctx.addInitScript((n) => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-dockmin', '0'); if (n === 'tablet') localStorage.setItem('kw-layout', 'tablet-land'); if (n === 'desktop') localStorage.setItem('kw-layout', 'desktop'); }, name);
    const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(name + ': ' + e.message)); d.setDefaultTimeout(10000);
    await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForSelector('.tile');
    await d.evaluate(async () => { const db = await window.claude.use('db'); const p = window.__store.get('store/profile') || {}; await db.doc('store/profile').set({ ...p, bizType: 'food-pay' }); }); await d.waitForTimeout(500);
    await d.locator('.tile').nth(0).click(); await d.locator('.tile').nth(0).click(); await d.locator('.tile').nth(1).click(); await d.waitForTimeout(200);
    if (name === 'phone') { await d.locator('.sell-head .ordertype button', { hasText: 'Takeout' }).click(); await d.locator('.pos-dock .paybar').click(); await d.waitForSelector('#dlg[open]'); }
    if (name !== 'phone' && !(await d.locator('.cart.desktop').isVisible())) { await d.locator('.mobile-cart').click(); await d.waitForSelector('#dlg[open]'); }
    const scope = (await d.locator('#dlg[open]').count()) ? d.locator('#dlg') : d.locator('.cart.desktop');
    const btn = scope.locator('button', { hasText: /^Charge/ }); await btn.scrollIntoViewIfNeeded(); await btn.click({ force: true }); await d.waitForTimeout(800);
    const k = await d.evaluate(() => [...window.__store.entries()].filter(([k]) => /^kitchen\//.test(k)).map(([, v]) => v));
    T(k.length === 1 && k[0].status === 'new' && k[0].lines.length === 2 && k[0].lines[0].q === 2, `${name}: the order goes to the kitchen (2 lines, qty 2)`, JSON.stringify(k));
    T(k[0] && !('total' in k[0]) && !('customerId' in k[0]), `${name}: only items go to the kitchen, no money or customer`);
    if (name === 'phone') T(k[0]?.type === 'take', 'phone: Takeout goes with it');
    if (await d.locator('#dlg[open]').count()) await d.evaluate(() => document.getElementById('dlg').close());
    if (await d.locator('.sd-tab').count() && !(await d.locator('.sd-wrap.open').count())) { await d.locator('.sd-tab').click(); await d.waitForTimeout(400); }
    T(await d.locator('#kitchenBtn').isVisible(), `${name}: 👨‍🍳 Kitchen button on the POS`);
    await d.locator('#kitchenBtn').click(); await d.waitForTimeout(800);
    T((await d.locator('.kcol').first().innerText()).includes('New (1)') && await d.locator('.kcard.k-new').count() === 1, `${name}: kitchen screen shows the new order`, await d.locator('.view.kitchen').innerText().catch(() => ''));
    await d.screenshot({ path: `${S}/kitchen-${name}.png` });
    await d.locator('.kcard button', { hasText: 'Start' }).click(); await d.waitForTimeout(600);
    T(await d.locator('.kcard.k-preparing').count() === 1, `${name}: Start → Preparing`);
    await d.locator('.kcard button', { hasText: 'Done' }).click(); await d.waitForTimeout(600);
    T(await d.locator('.kcard.k-ready').count() === 1, `${name}: Done → Ready`);
    await d.locator('.kcard button', { hasText: 'Served' }).click(); await d.waitForTimeout(600);
    T(await d.locator('.kcard').count() === 0 && (await d.evaluate(() => [...window.__store.entries()].filter(([k]) => /^kitchen\//.test(k))[0][1].status)) === 'served', `${name}: Served clears it`);
    T(await d.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: no sideways scrolling`);
    await ctx.close();
  }
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `FAILED (${fails})` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

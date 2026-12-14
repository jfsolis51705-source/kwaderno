// POS (universal) on an upright phone: category rail that slides up/down, dock that hides (swipe/handle) with Scan
// still there and a USB/Bluetooth barcode scanner still working, Cancel, order summary with "Anything else?",
// and Dine-in / Takeout for food stores.
const { chromium, devices } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const S = process.argv[2];
  const ctx = await b.newContext({ ...devices['Pixel 7'] }); await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-dockmin', '0'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message));
  await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForSelector('.tile');
  T((await d.locator('#bottom').innerText()).includes('POS'), 'bottom tab is called POS');
  T(/POS/.test(await d.locator('.sell-head h1').innerText()), 'page title is POS');
  T(await d.locator('.kiosk .rail').isVisible() && (await d.locator('.rail-list button').count()) >= 3, 'category rail on the left');
  T(await d.locator('.rail-up').isVisible() && await d.locator('.rail-down').isVisible(), 'rail has up and down buttons');
  const cat = await d.locator('.rail-list button').nth(2).getAttribute('data-cat');
  await d.locator('.rail-list button').nth(2).click(); await d.waitForTimeout(200);
  T((await d.locator('.rail-list button[aria-pressed="true"]').getAttribute('data-cat')) === cat, 'tapping a category selects it', cat);
  await d.locator('.rail-list button').first().click(); await d.waitForTimeout(200);
  T(await d.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scrolling');
  await d.screenshot({ path: S + '/pos-rail.png' });
  // hide the dock: Scan stays, search goes
  await d.locator('.dock-handle').click(); await d.waitForTimeout(200);
  T(!(await d.locator('header.top').isVisible()) && !(await d.locator('#bottom').isVisible()), 'hidden: top bar and bottom menu step aside (full screen)');
  T(!(await d.locator('#sellSearch').count()) && await d.locator('.pos-dock .minrow').isVisible() && /Scan/.test(await d.locator('.pos-dock .minrow').innerText()), 'hidden dock keeps a Scan button');
  const code = await d.evaluate(async () => { const db = await window.claude.use('db'); const [k, v] = [...window.__store.entries()].find(([k, v]) => /^products\/[^/]+$/.test(k) && !v.archived); await db.doc(k).set({ ...v, barcodes: ['4800016644290'] }); return '4800016644290'; }); await d.waitForTimeout(300);
  await d.keyboard.type(code, { delay: 10 }); await d.keyboard.press('Enter'); await d.waitForTimeout(500);
  T(await d.locator('.pos-dock .paybar').count() === 1, 'barcode scanner adds the item while the dock is hidden');
  await d.screenshot({ path: S + '/pos-hidden.png' });
  await d.waitForTimeout(2500); if (await d.locator('#dlg[open]').count()) { await d.evaluate(() => document.getElementById('dlg').close()); await d.waitForTimeout(200); }
  await d.locator('.dock-handle').click(); await d.waitForTimeout(200);
  T(await d.locator('#sellSearch').count() === 1 && await d.locator('#bottom').isVisible() && await d.locator('header.top').isVisible(), 'handle brings search, top bar and menu back');
  await d.locator('.tile').nth(1).click(); await d.waitForTimeout(200);
  await d.locator('.pos-dock .paybar').click(); await d.waitForSelector('#dlg[open]');
  T(/Order summary/.test(await d.locator('#dlgTitle').innerText()), 'order summary opens');
  T(await d.locator('#dlg .upsell-it').count() > 0, '"Anything else?" suggestions in the order');
  const n0 = await d.locator('#dlg .list li').count(); await d.locator('#dlg .upsell-it').first().click(); await d.waitForTimeout(300);
  T((await d.locator('#dlg .list li').count()) === n0 + 1, 'tapping a suggestion adds it');
  await d.screenshot({ path: S + '/pos-summary.png' }); await d.evaluate(() => document.getElementById('dlg').close()); await d.waitForTimeout(200);
  await d.locator('.paycancel').click(); await d.locator('#dlg button', { hasText: 'Cancel order' }).click(); await d.waitForTimeout(300);
  T(!(await d.locator('.pos-dock .paybar').count()), 'Cancel clears the order');
  // food store: Dine-in / Takeout, saved on the sale
  await d.evaluate(async () => { const db = await window.claude.use('db'); const p = window.__store.get('store/profile') || {}; await db.doc('store/profile').set({ ...p, bizType: 'food' }); }); await d.waitForTimeout(500);
  T(await d.locator('.sell-head .ordertype').isVisible(), 'food store: Dine-in / Takeout on the POS');
  await d.locator('.sell-head .ordertype button', { hasText: 'Takeout' }).click(); await d.locator('.tile').first().click(); await d.waitForTimeout(200);
  await d.locator('.pos-dock .paybar').click(); await d.waitForSelector('#dlg[open]');
  T((await d.locator('#dlg .ordertype button[aria-checked="true"]').innerText()).includes('Takeout'), 'the order summary keeps Takeout');
  await d.locator('#dlg button', { hasText: /^Charge/ }).scrollIntoViewIfNeeded(); await d.locator('#dlg button', { hasText: /^Charge/ }).click({ force: true }); await d.waitForTimeout(800);
  const sale = await d.evaluate(() => [...window.__store.entries()].filter(([k]) => /^sales\//.test(k)).map(([, v]) => v).sort((a, b) => b.at.localeCompare(a.at))[0]);
  T(sale?.orderType === 'take', 'the sale is saved as Takeout', JSON.stringify(sale?.orderType));
  // sideways phone: Full screen from the side panel, ⤡ Menu brings the bars back
  const c2 = await b.newContext({ viewport: { width: 915, height: 412 }, hasTouch: true, isMobile: true }); await c2.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-layout', 'phone'); localStorage.setItem('kw-dockmin', '0'); });
  const e = await c2.newPage(); e.on('pageerror', (x) => errs.push(x.message)); await e.goto('http://localhost:8765/phone-test.html#sell'); await e.waitForSelector('.tile');
  await e.locator('.sd-tab').click(); await e.waitForTimeout(300); await e.locator('#posFullBtn').click(); await e.waitForTimeout(300);
  T(!(await e.locator('header.top').isVisible()) && !(await e.locator('#bottom').isVisible()) && await e.locator('.posfull-exit').isVisible(), 'landscape: Full screen hides the top bar and menu');
  await e.screenshot({ path: S + '/pos-land-full.png' });
  await e.locator('.posfull-exit').click(); await e.waitForTimeout(300);
  T(await e.locator('#bottom').isVisible() && await e.locator('header.top').isVisible(), 'landscape: ⤡ Menu brings them back'); await c2.close();
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `FAILED (${fails})` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

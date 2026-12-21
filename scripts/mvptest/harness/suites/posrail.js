// POS (universal) on an upright phone: category rail that slides up/down, dock that hides (swipe/handle) with Scan
// still there and a USB/Bluetooth barcode scanner still working, Cancel, order summary with "Anything else?",
// and Dine-in / Takeout for food stores.
const { chromium, devices } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const S = process.argv[2];
  const ctx = await b.newContext({ ...devices['Pixel 7'] }); await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-dockmin', '0'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message));
  await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForSelector('.tile');
  T((await d.locator('#bottom').innerText()).includes('POS'), 'bottom tab is called POS');
  T(!(await d.locator('header.top').isVisible()) && !(await d.locator('#bottom').isVisible()) && /Home/.test(await d.locator('#posHome').innerText()), 'POS opens full screen with a 🏠 Home button');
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
  T(await d.locator('#sellSearch').count() === 1 && !(await d.locator('#bottom').isVisible()), 'handle brings the search back (POS stays full screen)');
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
  // sideways phone: full screen too; 🏠 Home goes back to Home with the bars
  const c2 = await b.newContext({ viewport: { width: 915, height: 412 }, hasTouch: true, isMobile: true }); await c2.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-layout', 'phone'); localStorage.setItem('kw-dockmin', '0'); });
  const e = await c2.newPage(); e.on('pageerror', (x) => errs.push(x.message)); await e.goto('http://localhost:8765/phone-test.html#sell'); await e.waitForSelector('.tile');
  T(!(await e.locator('header.top').isVisible()) && !(await e.locator('#bottom').isVisible()) && await e.locator('#posHome').isVisible(), 'landscape: POS is full screen');
  await e.locator('#posHome').click(); await e.waitForTimeout(300);
  T(await e.locator('#bottom').isVisible() && await e.locator('header.top').isVisible() && /#home/.test(e.url()), 'landscape: 🏠 Home goes back to Home'); await c2.close();
  // desktop and tablet: full screen too
  for (const lay of ['desktop', 'tablet-land']) {
    const c3 = await b.newContext({ viewport: { width: 1366, height: 800 } }); await c3.addInitScript((l) => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-layout', l); }, lay);
    const f = await c3.newPage(); f.on('pageerror', (x) => errs.push(x.message)); await f.goto('http://localhost:8765/phone-test.html#sell'); await f.waitForSelector('.tile');
    const bar = await f.evaluate(() => ({ h: Math.round(document.querySelector('header.top').getBoundingClientRect().height), tabs: [...document.querySelectorAll('#tabs a')].filter((a) => a.offsetParent).map((a) => a.textContent).join(',') }));
    T(bar.h <= 50 && bar.tabs === 'Home,POS,Stock,Scan,Credit,Reports' && !(await f.locator('#bottom').isVisible()), lay + ': one slim KELSON bar (Home, POS, Stock, Scan, Credit, Reports; no Branch)', JSON.stringify(bar));
    await f.mouse.move(500, 400); await f.mouse.wheel(0, 600); await f.waitForTimeout(400);
    T(await f.evaluate(() => { const hb = document.querySelector('header.top').getBoundingClientRect(), ct = document.querySelector('.cart.desktop').getBoundingClientRect().top; return hb.bottom > 0 && ct >= hb.bottom && ct - hb.bottom < 40; }), lay + ': the bar and the sale panel stay put while the products slide');
    await f.click('#posBarBtn'); await f.waitForTimeout(300);
    T(!(await f.locator('header.top').isVisible()) && await f.locator('#posHome').isVisible() && /Menu/.test(await f.locator('#posBarBtn').innerText()), lay + ': ▴ slides the bar up (🏠 Home and ▾ Menu stay)');
    await f.click('#posBarBtn'); await f.waitForTimeout(300); T(await f.locator('header.top').isVisible(), lay + ': ▾ Menu slides it back down');
    await f.click('#posBarBtn'); await f.waitForTimeout(300);
    T(/Bills/.test(await f.locator('.pos-acts').innerText()), lay + ': a sari-sari store has Bills');
    await f.evaluate(async () => { const db = await window.claude.use('db'); const p = window.__store.get('store/profile') || {}; await db.doc('store/profile').set({ ...p, bizType: 'food' }); }); await f.waitForTimeout(500);
    T(!/Bills/.test(await f.locator('.pos-acts').innerText()), lay + ': a food store has no Bills button');
    await f.locator('#posHome').click(); await f.waitForTimeout(300);
    T(/#home/.test(f.url()) && !(await f.evaluate(() => document.documentElement.classList.contains('posfull'))), lay + ': 🏠 Home leaves full screen'); await c3.close();
  }
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `FAILED (${fails})` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

// POS kitchen box (food stores, desktop and sideways tablet): live orders on the right under the sale, ⛶ maximize,
// then 🔒 Lock screen keeps that device on the kitchen until staff hold 🔒 (owner, 2026-12-20).
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const S = process.argv[2];
  for (const lay of ['desktop', 'tablet-land']) {
    const ctx = await b.newContext({ viewport: { width: 1366, height: 820 } }); await ctx.addInitScript((l) => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-layout', l); }, lay);
    const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(lay + ': ' + e.message)); d.setDefaultTimeout(10000);
    await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForSelector('.tile');
    await d.evaluate(async () => { const db = await window.claude.use('db'); const p = window.__store.get('store/profile') || {}; await db.doc('store/profile').set({ ...p, bizType: 'food-pay' }); }); await d.waitForTimeout(500);
    const g = await d.evaluate(() => { const m = document.querySelector('main.wrap').getBoundingClientRect(), s = document.querySelector('.pos-side').getBoundingClientRect(), k = document.getElementById('kitchenBox')?.getBoundingClientRect(); return { left: Math.round(m.left), sideX: Math.round(s.left), kTop: k && Math.round(k.top), saleBottom: Math.round(document.querySelector('.pos-side > .card').getBoundingClientRect().bottom), vw: innerWidth }; });
    T(g.kTop != null && g.kTop >= g.saleBottom && g.sideX > g.vw / 2, lay + ': the kitchen box sits on the right under the sale', JSON.stringify(g));
    T(lay !== 'desktop' || g.left <= 16, lay + ': POS uses the whole width (no empty space on the left)', JSON.stringify(g));
    await d.locator('.tile').nth(0).click(); await d.locator('.tile').nth(1).click(); await d.waitForTimeout(200);
    const btn = d.locator('.pos-side button', { hasText: /^Charge/ }); await btn.scrollIntoViewIfNeeded(); await btn.click({ force: true }); await d.waitForTimeout(900); if (await d.locator('#dlg[open]').count()) await d.evaluate(() => document.getElementById('dlg').close()); await d.waitForTimeout(200);
    T(await d.locator('#kitchenBox li.k-new').count() === 1 && /Kitchen \(1\)/.test(await d.locator('#kitchenBox h2').innerText()), lay + ': the new order shows in the kitchen box');
    await d.locator('#kitchenBox button', { hasText: 'Start' }).click(); await d.waitForTimeout(600);
    T(await d.locator('#kitchenBox li.k-preparing').count() === 1, lay + ': Start in the box → Preparing');
    const g2 = await d.evaluate(() => { const k = document.getElementById('kitchenBox').getBoundingClientRect(); return { bottom: Math.round(k.bottom), h: Math.round(k.height), vh: innerHeight }; });
    T(lay !== 'desktop' || (g2.vh - g2.bottom < 40 && g2.h > 250), lay + ': the kitchen box fills the space under the sale', JSON.stringify(g2));
    await d.evaluate(() => { window.__spoken = []; const sy = window.speechSynthesis; sy.speak = (u) => window.__spoken.push(u.text); });
    await d.locator('#kitchenBox button', { hasText: 'Done' }).click(); await d.waitForTimeout(800);
    T(await d.locator('#kitchenBox li.k-ready').count() === 1 && await d.locator('#kitchenBox button[aria-label="Call again"]').count() === 1, lay + ': Ready in the box, with 🔊 Call again');
    await d.screenshot({ path: `${S}/kitbox-${lay}.png` });
    await d.locator('#kitMax').click(); await d.waitForTimeout(600);
    if (lay === 'desktop') {
      T(/ON/.test(await d.locator('#kitRecall').innerText()), 'desktop: 🔁 15s ON in the Ready column corner');
      const n0 = await d.evaluate(() => window.__spoken.length); await d.waitForTimeout(16500);
      const n1 = await d.evaluate(() => window.__spoken.length); T(n1 > n0 && /Ready for pick-up/.test(await d.evaluate(() => window.__spoken.slice(-1)[0] || '')), 'desktop: a ready order is called again after 15 s', n0 + ' → ' + n1);
      await d.locator('#kitRecall').click(); await d.waitForTimeout(16500);
      T(/OFF/.test(await d.locator('#kitRecall').innerText()) && (await d.evaluate(() => window.__spoken.length)) === n1, 'desktop: OFF stops the calls');
      await d.locator('#kitRecall').click(); }
    T(/#home-kitchen/.test(d.url()) && await d.evaluate(() => document.documentElement.classList.contains('kitfull')) && await d.locator('#kitLock').isVisible(), lay + ': ⛶ maximizes the kitchen, with 🔒 Lock screen in the top right');
    await d.locator('#kitTitle').click(); await d.waitForSelector('#kitBrand'); await d.fill('#kitNameIn', 'Grill Station'); await d.locator('#kitBrand .kit-emojis button[aria-label="🍔"]').click(); await d.locator('#kitBrandSave').click(); await d.waitForTimeout(500);
    T(/🍔\s*Grill Station/.test(await d.locator('#kitTitle').innerText()), lay + ': tap the title to change the kitchen name and logo', await d.locator('#kitTitle').innerText());
    T((await d.evaluate(() => window.__store.get('store/profile')))?.kitName === 'Grill Station', lay + ': the name is saved in the store profile (every device shows it)');
    await d.locator('#kitLock').click(); await d.waitForTimeout(300);
    T(!(await d.locator('#kitExit').count()) && /Locked/.test(await d.locator('#kitLock').innerText()), lay + ': locked: no way out but holding 🔒');
    await d.evaluate(() => { location.hash = '#sell'; }); await d.waitForTimeout(500);
    T(await d.locator('.view.kitchen').count() === 1, lay + ': a locked device stays on the kitchen');
    await d.reload(); await d.waitForTimeout(1500);
    T(await d.locator('.view.kitchen').count() === 1 && /Locked/.test(await d.locator('#kitLock').innerText()), lay + ': still locked after a reload');
    await d.screenshot({ path: `${S}/kitbox-${lay}-locked.png` });
    await d.locator('#kitLock').click(); await d.waitForTimeout(300); T(!(await d.locator('#dlg[open]').count()), lay + ': a tap does not unlock');
    const bb = await d.locator('#kitLock').boundingBox(); await d.mouse.move(bb.x + 10, bb.y + 10); await d.mouse.down(); await d.waitForTimeout(1700); await d.mouse.up();
    await d.waitForSelector('#dlg[open]'); await d.locator('#dlg button', { hasText: 'Unlock' }).click(); await d.waitForTimeout(400);
    T(/Lock screen/.test(await d.locator('#kitLock').innerText()) && await d.locator('#kitExit').isVisible(), lay + ': holding 🔒 unlocks it');
    await d.locator('#kitExit').click(); await d.evaluate(() => { location.hash = '#sell'; }); await d.waitForTimeout(500);
    T(await d.locator('.tile').count() > 0, lay + ': unlocked device can open the POS again');
    await ctx.close(); }
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `FAILED (${fails})` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

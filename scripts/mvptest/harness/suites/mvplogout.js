// MVP Log out (owner, 2026-12-20: "logout MVP i want to see how it looks like"): the claude.ai MVP has no phone account, so
// KELSON → 🚪 Log out shows the signed-out screens (Choose your country → account); signing in returns to the store, nothing is lost.
// A complete log out (owner, 2026-12-20): no store name or menu, no "Later" skip, unlocked PINs end; with an owner PIN, signing in needs it.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  for (const lay of ['desktop', 'phone']) {
    const ctx = await b.newContext(lay === 'phone' ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1366, height: 820 } });
    await ctx.addInitScript((l) => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-layout', l); }, lay);
    const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(lay + ': ' + e.message)); d.setDefaultTimeout(10000);
    await d.goto('http://localhost:8765/phone-test.html#home'); await d.waitForSelector('#brandMenu'); await d.waitForTimeout(400);
    const country0 = await d.evaluate(() => JSON.stringify((window.__store.get('store/profile') || {}).country || null));
    const n0 = await d.evaluate(() => [...window.__store.keys()].length); const k0 = await d.evaluate(() => [...window.__store.keys()]);
    await d.locator('#brandMenu').click(); await d.waitForSelector('#menuLogout'); await d.locator('#menuLogout').click();
    await d.locator('#dlg button', { hasText: /^Log out$/ }).click(); await d.waitForTimeout(500);
    T(await d.locator('#countryFirst').isVisible() && /Logged out/.test(await d.locator('#outPrevNote').textContent()), lay + ': logged out: "Choose your country"');
    T(!(await d.locator('nav.tabs a:visible, #bottom a:visible').count()), lay + ': no store menus while logged out');
    T(!(await d.locator('#storeName').textContent()).trim(), lay + ': no store name in the header');
    await d.locator('#brandMenu').click(); await d.waitForTimeout(300);
    T(!(await d.locator('#dlg[open]').count()), lay + ': the KELSON menu does not open while logged out');
    await d.reload(); await d.waitForTimeout(800);
    T(await d.locator('#countryFirst').count() === 1, lay + ': stays logged out after a reload');
    await d.locator('#cf-ID').click(); await d.waitForTimeout(400);
    T(await d.locator('#acctFirst').isVisible() && /Create account/.test(await d.locator('#acctFirst').textContent()), lay + ': then the account screen (Create account / Sign in)');
    T((await d.evaluate(() => JSON.stringify((window.__store.get('store/profile') || {}).country || null))) === country0, lay + ': looking at the screens does not change the store country');
    T(!(await d.locator('#afLater').count()), lay + ': no "Later" skip while logged out');
    await d.locator('#afCreate').click(); await d.waitForTimeout(400);
    T(await d.locator('#dlg[open]').count() === 1 && await d.locator('#acctFirst').count() === 1, lay + ': Create account asks to sign in (the account already has a store)');
    await d.locator('#dlg button', { hasText: /^Cancel$/ }).click(); await d.waitForTimeout(300);
    await d.locator('#afSignIn').click(); await d.waitForTimeout(400);
    await d.locator('#dlg button', { hasText: /^Sign in$/ }).click(); await d.waitForTimeout(600);
    T(await d.locator('#acctFirst').count() === 0 && await d.locator('#countryFirst').count() === 0 && await d.locator('#brandMenu').isVisible(), lay + ': Sign in returns to the store');
    { const k1 = await d.evaluate(() => [...window.__store.keys()]); T(k0.every((k) => k1.includes(k)), lay + ': nothing was deleted', k0.filter((k) => !k1.includes(k)).join(',') + ' new:' + k1.filter((k) => !k0.includes(k)).join(',')); }
    // with an owner PIN: signing in needs the PIN; a wrong one is refused
    const salt = 'ab12', hash = require('crypto').createHash('sha256').update(salt + ':2580').digest('hex');
    await d.evaluate(async (l) => { const db = await window.claude.use('db'); const br = window.__store.get('store/branches') || { list: [] }; await db.doc('store/branches').set({ ...br, ownerLock: l }); }, { salt, hash });
    await d.waitForTimeout(300);
    await d.locator('#brandMenu').click(); await d.waitForSelector('#menuLogout'); await d.locator('#menuLogout').click();
    await d.locator('#dlg button', { hasText: /^Log out$/ }).click(); await d.waitForTimeout(500);
    await d.locator('#cf-PH').click(); await d.waitForTimeout(300); await d.locator('#afSignIn').click(); await d.waitForSelector('#outPin');
    await d.fill('#outPin', '1111'); await d.locator('#outPinGo').click(); await d.waitForTimeout(400);
    T(/Wrong/.test(await d.locator('#outPinMsg').textContent()) && await d.locator('#acctFirst').count() === 1, lay + ': a wrong PIN is refused');
    await d.fill('#outPin', '2580'); await d.press('#outPin', 'Enter'); await d.waitForTimeout(600);
    T(await d.locator('#acctFirst').count() === 0 && (await d.locator('#storeName').textContent()).trim().length > 0, lay + ': the owner PIN signs in; the store name is back');
    await ctx.close();
  }
  T(!errs.length, 'no page errors', errs.join(' / '));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();

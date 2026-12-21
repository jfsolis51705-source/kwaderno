// + Branch = a branch account: own PIN (+ fingerprint on this phone), owner can open its products,
// staff in a branch never see other branches, and the owner's reports include every branch.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const errors = []; let fails = 0;
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 412, height: 860 } });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('init')) { sessionStorage.setItem('init', 1); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-layout', 'phone'); localStorage.setItem('kw-autospeak', '0'); } });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errors.push(e.message)); d.setDefaultTimeout(8000);
  const cdp = await ctx.newCDPSession(d); await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasUserVerification: true, isUserVerified: true, hasResidentKey: true } });
  const URL = 'http://localhost:8765/lock-test.html';
  await d.goto(URL + '#home-branches'); await d.waitForSelector('text=Security');
  await d.getByRole('button', { name: '+ Branch' }).click(); await d.waitForFunction(() => document.activeElement?.id === 'brName'); await d.fill('#brName', 'Kiko manok store');
  await d.locator('#brFinger').waitFor({ state: 'visible' });
  check('fingerprint option offered when the phone has one', await d.locator('#brFinger').isVisible());
  await d.fill('#brPin', '4826'); await d.fill('#brPin2', '4826'); await d.fill('#brOwnerPin', '2580'); await d.fill('#brOwnerPin2', '2580'); await d.check('#brFinger');
  await d.getByRole('button', { name: 'Create branch account' }).click(); await d.waitForFunction(() => window.__store.get('store/branches')?.list?.length, null, { timeout: 15000 }); await d.waitForTimeout(1200);
  const bid = await d.evaluate(() => window.__store.get('store/branches').list[0].id);
  check('branch fingerprint registered on this phone', await d.evaluate((bid) => Object.keys(localStorage).some((k) => k.endsWith(':' + bid) && k.startsWith('kw-bio:')), bid));
  check('row shows PIN + fingerprint', (await d.locator('tbody tr', { hasText: 'Kiko manok' }).textContent()).includes('🔒 PIN · 👆'));
  // owner opens the branch's products straight from the list
  await d.locator('tbody tr', { hasText: 'Kiko manok' }).getByRole('button', { name: 'Products' }).click(); await d.waitForTimeout(400);
  check('Products opens that branch\'s products', (await d.evaluate(() => location.hash)) === '#products' && await d.evaluate((bid) => localStorage.getItem('kw-branch:tester') === bid, bid));
  await d.evaluate(async (bid) => { const db = await window.claude.use('db'); const base = `branches/${bid}/`; await db.doc(base + 'products/bp1').set({ name: 'Manok Leg', category: 'Food', price: 9000, cost: 7000, unit: 'pc', reorder: 1 });
    await db.doc(base + 'sales/bs1').set({ at: new Date().toISOString(), method: 'cash', total: 18000, subtotal: 18000, discount: 0, voided: false, lines: [{ productId: 'bp1', name: 'Manok Leg', qty: 2, price: 9000, cost: 7000 }] }); }, bid);
  await d.waitForTimeout(3500); // branch summary written
  // a new session in the branch (staff): lock screen, branch PIN; Branches and all-branch report stay closed
  await d.evaluate(() => sessionStorage.removeItem('kw-unlocked:tester')); await d.goto(URL + '#home'); await d.reload(); await d.waitForSelector('#lock');
  await d.fill('#lockPin', '4826'); await d.locator('#lock').getByRole('button', { name: 'Unlock' }).click(); await d.waitForTimeout(300);
  await d.goto(URL + '#home-branches'); await d.waitForTimeout(300);
  check('branch staff can\'t see the Branches list', (await d.textContent('#app')).includes('owner PIN is needed') && !(await d.textContent('#app')).includes('Sales today'));
  await d.goto(URL + '#reports'); await d.waitForTimeout(300);
  check('branch reports have no all-branch card', (await d.locator('#repAll, #repAllLocked').count()) === 0);
  // owner on the main store: reports include every branch, after the owner PIN
  await d.evaluate(() => { localStorage.setItem('kw-branch:tester', ''); sessionStorage.removeItem('kw-unlocked:tester'); }); await d.goto(URL + '#reports'); await d.reload(); await d.waitForTimeout(500);
  check('main-store reports show "All branches" locked', (await d.locator('#repAllLocked').count()) === 1, await d.textContent('#app'));
  await d.click('#repAllLocked'); await d.fill('#lockPin', '4826'); await d.locator('#dlg').getByRole('button', { name: 'Unlock' }).click(); await d.waitForTimeout(200);
  check('branch PIN does not open owner reports', (await d.locator('#repAll').count()) === 0);
  await d.fill('#lockPin', '2580'); await d.locator('#dlg').getByRole('button', { name: 'Unlock' }).click(); await d.waitForTimeout(400);
  const all = await d.locator('#repAll').textContent().catch(() => '');
  check('owner reports include the branch sales (₱180)', all.includes('Kiko manok store') && /Kiko manok store₱180\.00/.test(all), all);
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'} · errors: ${errors.length ? [...new Set(errors)].join('; ') : 'none'}`); await b.close(); })();

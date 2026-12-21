// ✏️ Edit store: each store's own name and kind (owner, 2026-12-16): main = sari-sari, a branch = coffee shop with its menu and
// Dine-in/Takeout POS, another = burger, another = barber shop with services; goods of the old kind archived, never deleted;
// Reports has 1 year (monthly rows).
const { chromium, devices } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const S = process.argv[2];
  const ctx = await b.newContext({ ...devices['Pixel 7'] }); await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-dockmin', '0'); localStorage.setItem('kw-autospeak', '0'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(10000);
  const U = 'http://localhost:8765/phone-test.html';
  await d.goto(U + '#home'); await d.waitForTimeout(3000);
  const unlock = async (pin = '2580') => { if (await d.locator('#lockPin').count()) { await d.fill('#lockPin', pin); await d.locator('#dlg').getByRole('button', { name: 'Unlock' }).click(); await d.waitForTimeout(600); } };
  const branches = async () => { await d.goto(U + '#home-branches'); await d.waitForTimeout(900); await unlock(); };
  const newBranch = async (name, pin, owner) => { await branches(); await d.locator('#brAdd').click(); await d.waitForSelector('#brName'); await d.fill('#brName', name); await d.selectOption('#brBiz', 'retail');
    await d.fill('#brPin', pin); await d.fill('#brPin2', pin); if (owner) { await d.fill('#brOwnerPin', '2580'); await d.fill('#brOwnerPin2', '2580'); }
    await d.getByRole('button', { name: 'Create branch account' }).click(); await d.waitForTimeout(900); return d.evaluate((n) => window.__store.get('store/branches').list.find((x) => x.name === n).id, name); };
  const b1 = await newBranch('Store A', '7391', true), b2 = await newBranch('Store B', '4826'), b3 = await newBranch('Store C', '6159');
  const edit = async (id, name, kind) => { await branches(); await d.locator(`[data-edit="${id}"]`).click(); await d.waitForTimeout(700); await unlock(); await d.waitForSelector('#seName');
    await d.fill('#seName', name); await d.selectOption('#seKind', kind); await d.waitForTimeout(200); await d.evaluate(() => document.getElementById('seSave').click()); await d.waitForFunction(() => !document.getElementById('dlg')?.open, null, { timeout: 30000 }); await d.waitForTimeout(800); };
  const goodsBefore = await d.evaluate(() => [...window.__store.entries()].filter(([k, v]) => /^products\//.test(k) && !v.archived).length);
  // main → coffee shop (as on the owner's phone), then back to sari-sari
  await edit('main', 'Main Coffee', 'coffee');
  await d.goto(U + '#sell'); await d.waitForTimeout(900); await unlock();
  T(await d.locator('.ordertype').count() > 0 && /Latte/.test(await d.locator('#screen').innerText()), 'main as coffee shop: Dine-in/Takeout and the coffee menu in POS');
  await edit('main', 'Sample Sari-sari Store', 'retail');
  const main = await d.evaluate(() => { const v = [...window.__store.entries()].filter(([k]) => /^products\//.test(k)).map(([, v]) => v); return { goods: v.filter((p) => !p.archived && !p.menu).length, dishes: v.filter((p) => !p.archived && p.menu).length, prof: window.__store.get('store/profile') }; });
  T(main.prof.bizType === 'retail' && main.prof.name === 'Sample Sari-sari Store' && main.goods === goodsBefore && main.dishes === 0, 'main back to sari-sari: its goods back, coffee menu off the POS', JSON.stringify({ ...main, prof: main.prof.bizType, goodsBefore }));
  await d.goto(U + '#sell'); await d.waitForTimeout(900); T(!(await d.locator('.ordertype').count()), '…and no Dine-in in the sari-sari store');
  // a sari-sari store that sells cooked food turns Dine-in / Takeout on in Settings (off by default)
  await d.goto(U + '#home-settings'); await d.waitForTimeout(900); await unlock(); T(await d.locator('#dineChk').count() === 1 && !(await d.locator('#dineChk').isChecked()), 'Settings: sari-sari has "Also sells cooked food", off by default');
  await d.locator('#dineChk').check(); await d.locator('#bizSave').click(); await d.waitForTimeout(800);
  await d.goto(U + '#sell'); await d.waitForTimeout(900); T(await d.locator('.ordertype').count() > 0 && (await d.evaluate(() => window.__store.get('store/profile').bizType)) === 'retail', '…turned on: Dine-in / Takeout in the sari-sari POS');
  await d.goto(U + '#home-settings'); await d.waitForTimeout(900); await d.locator('#dineChk').uncheck(); await d.locator('#bizSave').click(); await d.waitForTimeout(800);
  // the three branches
  await edit(b1, 'My Coffee Shop', 'coffee'); await edit(b2, 'My Burger Store', 'food-pay'); await edit(b3, 'My Barbers', 'svc-barber');
  const br = await d.evaluate(([a, b, c]) => { const p = (id) => [...window.__store.entries()].filter(([k, v]) => k.startsWith(`branches/${id}/products/`) && !v.archived).map(([, v]) => v);
    const prof = (id) => window.__store.get(`branches/${id}/store/profile`); const list = window.__store.get('store/branches').list;
    return { a: p(a).map((x) => x.name), b: p(b).map((x) => x.name), c: p(c), pa: prof(a), pc: prof(c), list: list.map((x) => [x.name, x.biz]) }; }, [b1, b2, b3]);
  T(br.a.includes('Cafe Latte') && br.pa.bizType === 'coffee' && br.pa.kiosk === true, 'branch → coffee shop: coffee menu, kiosk ready', JSON.stringify(br.pa));
  T(br.b.some((n) => /Burger/.test(n)) && br.b.some((n) => /Fries/.test(n)), 'branch → burger, fries & drinks menu');
  T(br.c.length && br.c.every((x) => x.svc) && br.pc.incent?.pct === 20, 'branch → barber shop: services and staff incentive 20%');
  T(JSON.stringify(br.list) === JSON.stringify([['My Coffee Shop', 'coffee'], ['My Burger Store', 'food-pay'], ['My Barbers', 'svc-barber']]), 'names and kinds in the branch list (Which store?)', JSON.stringify(br.list));
  await d.goto(U + '#sell'); await d.waitForTimeout(900); await unlock('6159');
  // reports: 1 year, monthly rows (from the main store)
  await branches(); await d.locator('tbody tr').first().getByRole('button', { name: /Switch/ }).click(); await d.waitForTimeout(600); await unlock();
  await d.goto(U + '#reports'); await d.waitForTimeout(900); await d.locator('#rep365').click(); await d.waitForTimeout(500); await unlock(); await d.waitForTimeout(500);
  const rep = await d.locator('#screen').innerText();
  T(/Monthly sales/.test(rep) && (await d.locator('#rep365[aria-pressed="true"]').count()) === 1, 'Reports → 1 year shows monthly sales', rep.slice(0, 200));
  await d.screenshot({ path: S + '/storeedit.png' });
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();

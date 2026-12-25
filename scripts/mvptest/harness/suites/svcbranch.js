// Barber shop and salon branches with staff incentives, a new sari-sari branch with zero stock, and products never mixed
// between branches (owner, 2026-12-15).
const { chromium, devices } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const S = process.argv[2];
  const ctx = await b.newContext({ ...devices['Pixel 7'] }); await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-dockmin', '0'); localStorage.setItem('kw-autospeak', '0'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(10000);
  const U = 'http://localhost:8765/phone-test.html';
  await d.goto(U + '#home'); await d.waitForTimeout(3000);
  const unlock = async (pin = '2580') => { if (await d.locator('#lockPin').count()) { await d.fill('#lockPin', pin); await d.locator('#dlg').getByRole('button', { name: 'Unlock' }).click(); await d.waitForTimeout(500); } };
  const branches = async () => { await d.goto(U + '#home-branches'); await d.waitForTimeout(900); await unlock(); };
  const mainGoods = await d.evaluate(() => [...window.__store.keys()].filter((k) => /^products\//.test(k)).length);
  const quick = async (biz, pin, owner) => {
    await branches(); await d.locator("#brAdd").click(); await d.waitForSelector("#brName"); await d.locator(`#brQuick [data-new="${biz}"]`).click(); await d.waitForTimeout(400);
    await d.fill('#brPin', pin); await d.fill('#brPin2', pin); if (owner) { await d.fill('#brOwnerPin', '2580'); await d.fill('#brOwnerPin2', '2580'); }
    const nm = await d.inputValue('#brName');
    await d.getByRole('button', { name: 'Create branch account' }).click(); await d.waitForTimeout(900);
    return d.evaluate((n) => window.__store.get('store/branches').list.find((x) => x.name === n), nm); };
  const prods = (id) => d.evaluate((id) => [...window.__store.entries()].filter(([k]) => k.startsWith(`branches/${id}/products/`)).map(([, v]) => v), id);
  const barber = await quick('svc-barber', '7391', true), salon = await quick('svc-salon', '4826', false), sari = await quick('retail', '6159', false);
  const bp = await prods(barber.id), sp = await prods(salon.id);
  T(bp.length >= 8 && bp.every((p) => p.svc && p.menu) && bp.some((p) => /Haircut/.test(p.name)) && bp.some((p) => /shave/i.test(p.name)), 'barber branch: haircut, shave… as services (no stock count)', bp.length);
  T(sp.length >= 8 && sp.some((p) => /Manicure/.test(p.name)) && sp.some((p) => /Rebond/.test(p.name)), 'salon branch: hair, color, nails, face services', sp.length);
  T((await prods(sari.id)).length === 0 && sari.biz === 'retail', 'new sari-sari branch starts with zero products (nothing copied)');
  T(await d.evaluate(() => [...window.__store.keys()].filter((k) => /^products\//.test(k)).length) === mainGoods, 'main store (old data) untouched', mainGoods);
  const prof = (id) => d.evaluate((id) => window.__store.get(`branches/${id}/store/profile`), id);
  T((await prof(barber.id)).incent?.pct === 20 && (await prof(salon.id)).incent?.pct === 15, 'incentives on by default: barber 20%, salon 15%');
  // open the barber shop, add two barbers, set a different % for one
  await branches(); await d.locator('tbody tr', { hasText: 'Barber shop' }).getByRole('button', { name: /Switch/ }).click(); await d.waitForTimeout(700); await unlock('7391');
  await d.goto(U + '#home-hr'); await d.waitForTimeout(1000); await unlock('7391'); // staff are added in HR now (locked: owner PIN)
  if (await d.locator('#hrUnlock').count()) { await d.click('#hrUnlock'); await d.waitForTimeout(300); await unlock('2580'); }
  for (const n of ['Jun', 'Rey']) { await d.getByRole('button', { name: /\+ Staff|Add the first staff member/ }).first().click(); await d.fill('#stName', n); await d.fill('#stPin', n === 'Jun' ? '1357' : '2468'); await d.fill('#stRate', '300'); await d.getByRole('button', { name: 'Save', exact: true }).click(); await d.waitForTimeout(300); }
  await d.goto(U + '#sell'); await d.waitForTimeout(1300); await unlock('7391'); await d.waitForSelector('.tile');
  T(/Service/.test(await d.locator('.tile').first().innerText()) && await d.locator('.tile .ph.food').count() >= 8, 'POS tiles say "Service" with drawings (✂️ 🪒 🎨)');
  T(!(await d.locator('.sell-head .ordertype').count()), 'no Dine-in / Takeout in a barber shop');
  await d.locator('#incentBtn').click(); await d.waitForSelector('#incentRep'); await d.locator('#incentRep button', { hasText: 'Incentive settings' }).click(); await d.waitForSelector('#incentSet');
  const rey = await d.evaluate(() => [...window.__store.entries()].find(([k, v]) => /staff\//.test(k) && v.name === 'Rey')[0].split('/').pop());
  await d.fill(`#incentSet [data-staff="${rey}"]`, '30'); await d.click('#incSave'); await d.waitForTimeout(500);
  T((await d.evaluate((id) => window.__store.get(`branches/${id}/store/profile`).incent, barber.id)).staff?.[rey] === 30, 'Rey gets his own 30%; everyone else 20%');
  const sell = async (tile, who) => {
    await d.locator('.tile', { hasText: tile }).first().click(); await d.waitForTimeout(150); await d.locator('.pos-dock .paybar').click(); await d.waitForSelector('#dlg #posWorker');
    await d.selectOption('#dlg #posWorker', { label: who }); await d.locator('#dlg button', { hasText: /^Charge/ }).click(); await d.waitForTimeout(700); if (await d.locator('#dlg[open]').count()) await d.keyboard.press('Escape'); };
  await sell('Haircut (regular)', 'Jun'); await sell('Fade / undercut', 'Rey');
  const sales = await d.evaluate((id) => [...window.__store.entries()].filter(([k]) => k.startsWith(`branches/${id}/sales/`)).map(([, v]) => v), barber.id);
  T(sales.length === 2 && sales.some((x) => x.incentive === 2000 && x.incentPct === 20) && sales.some((x) => x.incentive === 4500 && x.incentPct === 30), 'incentives worked out per sale: ₱20 (20% of ₱100), ₱45 (30% of ₱150)', JSON.stringify(sales.map((x) => [x.total, x.incentPct, x.incentive])));
  T(!(await d.evaluate((id) => [...window.__store.keys()].some((k) => k.startsWith(`branches/${id}/kitchen/`)), barber.id)), 'services never go to the kitchen');
  await d.goto(U + '#sell'); await d.waitForTimeout(900); await unlock('7391'); await d.locator('#incentBtn').click(); await d.waitForSelector('#incentRep');
  const rep = await d.locator('#incentRep tbody').innerText();
  T(/Jun[\s\S]*₱20\.00/.test(rep) && /Rey[\s\S]*₱45\.00/.test(rep), 'incentive report per staff (this week)', rep);
  await d.screenshot({ path: S + '/barber-incentives.png' });
  // no mixing: the barber shop can't take the burger menu; it offers a new branch instead
  await d.keyboard.press('Escape'); await branches(); await d.locator('tbody tr', { hasText: 'Barber shop' }).locator('[data-menu]').click(); await d.waitForSelector('#menuKits');
  await d.locator('#menuKits [data-kit="burger"]').click(); await d.waitForSelector('#noMix');
  T(!(await prods(barber.id)).some((p) => /Burger/.test(p.name)), 'burger menu NOT mixed into the barber shop');
  await d.locator('#noMix button').click(); await d.waitForTimeout(500); await unlock(); await d.waitForSelector('#brName');
  T(!(await d.locator('#brMainOnly').count()), '…switching to the main store first (only the main store creates branches)'); await d.waitForTimeout(400);
  T(await d.inputValue('#brBiz') === 'food-pay', '…it offers "+ New branch" for the burger shop instead');
  await d.keyboard.press('Escape'); await d.locator('tbody tr', { hasText: 'Barber shop' }).getByRole('button', { name: /Switch/ }).click(); await d.waitForTimeout(500); await unlock('7391'); await d.goto(U + '#home-branches'); await d.waitForTimeout(900); await unlock('7391');
  T(!(await d.locator('#brAdd').count()) && (await d.locator('#brMainOnly').count()) === 1, 'inside a branch: no + Branch, only the main store can create one');
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `FAILED (${fails})` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

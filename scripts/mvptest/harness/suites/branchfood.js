// "make the branch work: branch coffee shop, branch burger fries and drinks fast food" (owner, 2026-12-15).
// On a phone: the quick buttons make each branch with its menu; every branch's buttons sit under its name (no sideways
// scrolling to reach them) with its business type; an old plain branch becomes a burger shop with 🍽️ Food menu.
const { chromium, devices } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const S = process.argv[2];
  const ctx = await b.newContext({ ...devices['Pixel 7'] }); await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-dockmin', '0'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(10000);
  const U = 'http://localhost:8765/phone-test.html';
  await d.goto(U + '#home'); await d.waitForTimeout(3000);
  const unlock = async (pin = '2580') => { if (await d.locator('#lockPin').count()) { await d.fill('#lockPin', pin); await d.locator('#dlg').getByRole('button', { name: 'Unlock' }).click(); await d.waitForTimeout(500); } };
  const branches = async () => { await d.goto(U + '#home-branches'); await d.waitForTimeout(900); await unlock(); };
  const quick = async (biz, pin, owner) => {
    await branches(); await d.locator("#brAdd").click(); await d.waitForSelector("#brName"); await d.locator(`#brQuick [data-new="${biz}"]`).click(); await d.waitForTimeout(400);
    const nm = await d.inputValue('#brName'), sel = await d.inputValue('#brBiz');
    T(sel === biz && nm && await d.locator('#brMenu').isVisible() && await d.locator('#brMenu').isChecked(), `quick button fills the form (${nm}, ${sel}, sample menu ticked)`, nm + ' ' + sel);
    await d.fill('#brPin', pin); await d.fill('#brPin2', pin); if (owner) { await d.fill('#brOwnerPin', '2580'); await d.fill('#brOwnerPin2', '2580'); }
    await d.getByRole('button', { name: 'Create branch account' }).click(); await d.waitForTimeout(900);
    return d.evaluate((n) => window.__store.get('store/branches').list.find((x) => x.name === n), nm); };
  const coffee = await quick('coffee', '7391', true), burger = await quick('food-pay', '4826', false);
  T(coffee?.biz === 'coffee' && burger?.biz === 'food-pay', 'each branch remembers its business type', JSON.stringify([coffee?.biz, burger?.biz]));
  const menu = (id) => d.evaluate((id) => [...window.__store.entries()].filter(([k, v]) => k.startsWith(`branches/${id}/products/`) && v.menu).map(([, v]) => v), id);
  const bm = await menu(burger.id), cm = await menu(coffee.id);
  T(['Burgers', 'Sides', 'Drinks'].every((c) => bm.some((p) => p.category === c)) && bm.some((p) => /Fries/.test(p.name)), 'burger branch has burgers, fries and drinks', bm.length);
  T(cm.length >= 15 && cm.some((p) => /Latte/.test(p.name)), 'coffee branch has its coffee menu', cm.length);
  // an old branch with no type (made before), like the owner's "Kiko"
  await branches(); await d.getByRole('button', { name: '+ Branch' }).click(); await d.waitForSelector('#brName'); await d.waitForTimeout(400);
  await d.fill('#brName', 'Kiko'); await d.fill('#brPin', '5173'); await d.fill('#brPin2', '5173');
  await d.getByRole('button', { name: 'Create branch account' }).click(); await d.waitForTimeout(900);
  await d.evaluate(() => { const doc = window.__store.get('store/branches'); const k = doc.list.find((x) => x.name === 'Kiko'); k.id = k.id; delete k.biz; }); // like a branch made before types were kept
  const kiko = await d.evaluate(() => window.__store.get('store/branches').list.find((x) => x.name === 'Kiko').id);
  await branches();
  await d.screenshot({ path: S + '/branches-phone.png' });
  const vw = d.viewportSize().width;
  for (const n of ['Coffee shop', 'Burger, fries & drinks', 'Kiko']) {
    const row = d.locator('tbody tr', { hasText: n }), sw = row.getByRole('button', { name: /Switch/ }), bx = await sw.boundingBox();
    T(bx && bx.x + bx.width <= vw, `${n}: Switch button is on screen (no sideways scroll)`, JSON.stringify(bx));
    T(await row.locator('[data-menu]').isVisible(), `${n}: 🍽️ Food menu button is on screen`); }
  T(/Coffee shop/.test(await d.locator('[data-brbiz]', { hasText: 'Coffee' }).first().innerText()) && await d.locator('[data-brbiz]', { hasText: 'Fast food' }).count() === 1, 'rows show ☕ Coffee shop and 🍔 Fast food');
  // Kiko → burger shop through 🍽️ Food menu
  await d.locator('tbody tr', { hasText: 'Kiko' }).locator('[data-menu]').click(); await d.waitForTimeout(400); await unlock(); await d.waitForSelector('#menuKits', { timeout: 8000 }).catch(() => {});
  if (await d.locator('#menuKits').count()) { await d.locator('#menuKits [data-kit="burger"]').click(); await d.waitForTimeout(1200); }
  T((await d.evaluate((k) => window.__store.get('store/branches').list.find((x) => x.id === k)?.biz, kiko)) === 'food-pay', 'old branch "Kiko" becomes a fast-food branch with 🍽️ Food menu');
  T((await menu(kiko)).length >= 15, 'Kiko got the burger menu', (await menu(kiko)).length);
  // open each food branch: food POS with drawings
  for (const [br, pin, grp] of [[coffee, '7391', /coffee/i], [burger, '4826', /burgers/i]]) {
    await branches(); await d.locator('tbody tr', { hasText: br.name }).getByRole('button', { name: /Switch/ }).click(); await d.waitForTimeout(700); await unlock(pin);
    await d.goto(U + '#sell'); await d.waitForTimeout(1300); await unlock(pin); await d.waitForSelector('.tile');
    const cats = await d.locator('.rail-list button .rl').allInnerTexts();
    T(cats.some((c) => grp.test(c)) && await d.locator('.sell-head .ordertype').isVisible() && await d.locator('.tile .ph.food').count() > 3, `${br.name}: POS shows its menu, Dine-in/Takeout and food drawings`, cats.join(','));
    await d.screenshot({ path: S + `/branch-${br.biz}.png` }); }
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `FAILED (${fails})` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

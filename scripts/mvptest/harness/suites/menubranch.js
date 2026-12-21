// A burger shop and a coffee shop as branches: business type on + Branch, a sample menu, menu items made to order
// (no stock count), POS with the menu, Dine-in/Takeout, and "Add menu" for new items.
const { chromium, devices } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const S = process.argv[2];
  const ctx = await b.newContext({ ...devices['Pixel 7'] }); await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-dockmin', '0'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(10000);
  await d.goto('http://localhost:8765/phone-test.html#home'); await d.waitForTimeout(3000);
  const unlock = async (pin = '2580') => { if (await d.locator('#lockPin').count()) { await d.fill('#lockPin', pin); await d.locator('#dlg').getByRole('button', { name: 'Unlock' }).click(); await d.waitForTimeout(500); } };
  const mk = async (name, biz, pin, owner) => {
    await d.goto('http://localhost:8765/phone-test.html#home-branches'); await d.waitForTimeout(800); await unlock();
    await d.getByRole('button', { name: '+ Branch' }).click(); await d.waitForSelector('#brName');
    await d.fill('#brName', name); await d.selectOption('#brBiz', biz);
    T(await d.locator('#brMenu').isVisible(), `${name}: "Start with a sample menu" offered`);
    await d.fill('#brPin', pin); await d.fill('#brPin2', pin); if (owner) { await d.fill('#brOwnerPin', '2580'); await d.fill('#brOwnerPin2', '2580'); }
    await d.getByRole('button', { name: 'Create branch account' }).click(); await d.waitForTimeout(800);
    return d.evaluate((n) => window.__store.get('store/branches').list.find((x) => x.name === n)?.id, name); };
  const burger = await mk('Burger shop', 'food-pay', '4826', true), coffee = await mk('Coffee shop', 'coffee', '7391', false);
  const cnt = (id) => d.evaluate((id) => [...window.__store.entries()].filter(([k, v]) => k.startsWith(`branches/${id}/products/`) && v.menu).length, burger && id);
  T(burger && (await cnt(burger)) >= 15, 'burger shop got its sample menu', await cnt(burger));
  T(coffee && (await cnt(coffee)) >= 15, 'coffee shop got its sample menu', await cnt(coffee));
  T(await d.evaluate((id) => window.__store.get(`branches/${id}/store/profile`)?.bizType, coffee) === 'coffee', 'coffee shop saved as a coffee shop');
  await d.goto('http://localhost:8765/phone-test.html#home-branches'); await d.waitForTimeout(800); await unlock();
  await d.locator('tbody tr', { hasText: 'Burger shop' }).getByRole('button', { name: /Switch/ }).click(); await d.waitForTimeout(600); await unlock('4826');
  await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForTimeout(1200); await unlock('4826'); await d.waitForSelector('.tile');
  const cats = await d.locator('.rail-list button .rl').allInnerTexts();
  T(cats.some((c) => /burgers/i.test(c)) && cats.some((c) => /drinks/i.test(c)), 'POS rail shows the menu groups', cats.join(','));
  T(/Made to order/.test(await d.locator('.tile').first().innerText()), 'menu items say "Made to order", not a stock count');
  T(await d.locator('.sell-head .ordertype').isVisible(), 'Dine-in / Takeout on the burger POS');
  T(/Add menu/.test(await d.locator('.pos-dock .acts').innerText()), 'dock button says "Add menu"');
  await d.screenshot({ path: S + '/burger-pos.png' });
  await d.locator('.tile').first().click(); await d.locator('.tile').first().click(); await d.waitForTimeout(200);
  await d.locator('.pos-dock .paybar').click(); await d.waitForSelector('#dlg[open]');
  const can = await d.locator('#dlg button', { hasText: /^Charge/ }).isEnabled();
  T(can, 'menu items can be sold with no stock');
  await d.screenshot({ path: S + '/burger-summary.png' });
  await d.evaluate(() => document.getElementById('dlg').close());
  await d.locator('.pos-dock .acts button', { hasText: 'Add menu' }).click(); await d.waitForTimeout(500);
  T(/Add menu item/.test(await d.locator('h1').first().innerText()) && await d.locator('#pf-menu').isChecked(), 'Add menu opens "Add menu item", made to order ticked');
  await d.screenshot({ path: S + '/burger-addmenu.png' });
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `FAILED (${fails})` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

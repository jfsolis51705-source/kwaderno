const { chromium, devices } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errors = [];
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const S = process.argv[2];
  const ctx = await b.newContext({ ...devices['Pixel 7'] }); await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'tl'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errors.push(e.message));
  await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForSelector('.tile');
  check('phone: bottom dock with search and 3 big buttons', await d.locator('.pos-dock').isVisible() && (await d.locator('.pos-dock .acts .btn').count()) === 3 && await d.locator('.pos-dock #sellSearch').count() === 1);
  const ov = await d.evaluate(() => { const mid = document.querySelector('#bottom a.mid svg').getBoundingClientRect(); return [...document.querySelectorAll('.pos-dock .acts .btn')].map((b) => b.getBoundingClientRect()).some((r) => r.bottom > mid.top + 1 && r.right > mid.left && r.left < mid.right); });
  check('dock buttons clear the raised Kwaderno button', !ov);
  check('Scan is the middle button', /scan/i.test(await d.locator('.pos-dock .acts .btn').nth(1).innerText()));
  check('no duplicate search box', (await d.locator('#sellSearch').count()) === 1);
  await d.locator('.tile').nth(0).click(); await d.locator('.tile').nth(0).click(); await d.locator('.tile').nth(2).click(); await d.waitForTimeout(200);
  check('card shows how many are in the sale', (await d.locator('.tile').nth(0).locator('.inq').innerText()) === '2');
  check('cart chip counts items (3)', (await d.locator('.cartchip b').innerText()) === '3');
  check('charge bar shows on the dock', /Bayaran ₱/.test(await d.locator('.pos-dock .paybar').innerText()));
  await d.locator('.minus').first().click(); await d.waitForTimeout(150);
  check('− removes one', (await d.locator('.tile').nth(0).locator('.inq').innerText()) === '1');
  const lastTile = await d.locator('.tile').last().boundingBox(); await d.evaluate(() => window.scrollTo(0, 1e6)); await d.waitForTimeout(200);
  const dockTop = (await d.locator('.pos-dock').boundingBox()).y, lastAfter = await d.locator('.tile').last().boundingBox();
  check('last products can scroll above the dock', lastAfter.y + lastAfter.height <= dockTop + 2, JSON.stringify({ lastBottom: lastAfter.y + lastAfter.height, dockTop }));
  await d.evaluate(() => window.scrollTo(0, 0)); await d.screenshot({ path: S + '/pos-phone.png' });
  await d.locator('.pos-dock .paybar').click(); await d.waitForSelector('#dlg[open]'); check('charge bar opens the sale', (await d.locator('#dlg').innerText()).includes('Charge') || (await d.locator('#dlg').innerText()).includes('Bayaran')); await d.keyboard.press('Escape');
  await d.getByRole('button', { name: /listahan/ }).click(); await d.waitForTimeout(200);
  check('list view', (await d.locator('.plist li').count()) > 5); await d.screenshot({ path: S + '/pos-phone-list.png' });
  await d.getByRole('button', { name: /grid/ }).click();
  check('no sideways scrolling', await d.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  // landscape phone, tablet, desktop keep the top bar layout
  for (const [vp, lay, name] of [[{ width: 915, height: 412 }, 'phone', 'land'], [{ width: 1180, height: 820 }, 'tablet-land', 'tab'], [{ width: 1440, height: 900 }, 'desktop', 'desk']]) {
    const c2 = await b.newContext({ viewport: vp, hasTouch: name !== 'desk', isMobile: name === 'land' }); await c2.addInitScript((l) => { localStorage.setItem('kw-lang', 'tl'); localStorage.setItem('kw-layout', l); }, lay);
    const e = await c2.newPage(); e.on('pageerror', (x) => errors.push(x.message)); await e.goto('http://localhost:8765/phone-test.html#sell'); await e.waitForSelector('.tile'); await e.locator('.tile').first().click(); await e.waitForTimeout(200);
    check(`${name}: top buttons, no dock, in-sale counter`, !(await e.locator('.pos-dock').isVisible()) && (await e.locator('.pos-acts').isVisible()) && (await e.locator('.tile .inq').first().innerText()) === '1');
    await e.screenshot({ path: `${S}/pos-${name}.png` }); await c2.close();
  }
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'} · errors: ${errors.length ? errors.join('; ') : 'none'}`); await b.close(); })();

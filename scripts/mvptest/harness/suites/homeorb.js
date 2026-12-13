// Home: tiles in order of use, nothing that the bottom bar already has, no Quick-add circle.
// Helper orb: tap opens the chat; drag moves it, it snaps to a side and stays there after reload.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const errors = []; let fails = 0;
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 412, height: 860 }, hasTouch: true });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-layout', 'phone'); localStorage.setItem('kw-autospeak', '0'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errors.push(e.message)); d.setDefaultTimeout(8000);
  await d.goto('http://localhost:8765/phone-test.html#home'); await d.waitForSelector('nav.apps');
  const tiles = (await d.locator('nav.apps > *').allInnerTexts()).map((t) => t.replace(/\d+\n?/g, '').trim());
  check('most-used first: Stock in, Low stock, Cash ledger (Logbook photo moved to Sell 📒 and Stock-in)', tiles.slice(0, 3).join('|') === 'Stock in|Low stock|Cash ledger' && !tiles.includes('Logbook photo'), tiles.join('|'));
  const dup = ['Sell (POS)', 'Products', 'Credit', 'Reports', 'Branches', 'Add product'].filter((x) => tiles.includes(x));
  check('no tiles that repeat the bottom bar', !dup.length, dup.join(','));
  check('no Quick-add circle', (await d.locator('.fab').count()) === 0);
  check('no duplicate Sell / Stock-in buttons in the sales box', (await d.locator('.hero .acts').count()) === 0);
  const orb = d.locator('#zodiacBtn'); await orb.waitFor();
  check('helper is the glowing orb', (await d.locator('#zodiacBtn .zorb').count()) === 1);
  const r0 = await orb.boundingBox();
  await d.mouse.move(r0.x + 29, r0.y + 29); await d.mouse.down(); await d.mouse.move(150, 400, { steps: 8 }); await d.mouse.move(60, 380, { steps: 8 }); await d.mouse.up(); await d.waitForTimeout(400);
  const r1 = await orb.boundingBox();
  check('drag moves it and it snaps to the left side', r1.x < 20 && Math.abs(r1.y - 380 + 29) < 40, JSON.stringify(r1));
  check('drag did not open the chat', (await d.locator('#zChat').count()) === 0);
  await d.reload(); await d.waitForSelector('#zodiacBtn .zorb'); await d.waitForTimeout(300);
  const r2 = await orb.boundingBox();
  check('position kept after reload', r2.x < 20 && Math.abs(r2.y - r1.y) < 30, JSON.stringify(r2));
  await orb.click(); await d.waitForTimeout(400);
  check('tap opens the helper (chat, or birthday first for a new user)', (await d.locator('#zChat').count()) === 1 || /Meet your helper/.test(await d.locator('#dlg[open]').textContent().catch(() => '')), await d.locator('#dlg[open]').textContent().catch(() => 'no dialog'));
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'} · errors: ${errors.length ? [...new Set(errors)].join('; ') : 'none'}`); await b.close(); })();

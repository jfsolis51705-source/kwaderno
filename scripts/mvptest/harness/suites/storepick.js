// "Once logged in, choose Branch 1 or another branch, with its name and kind: Branch 1 (sari-sari store) loads the sari-sari store,
// Branch 2 loads the coffee shop with its menu, POS and order set-up" (owner, 2026-12-16). Device mode, demo store loaded.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const S = process.argv[2];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { sessionStorage.setItem('kw-device-test', '1'); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-dockmin', '0'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(15000);
  const U = 'http://localhost:8765/phone-test.html';
  const gate = async () => { if (await d.locator('#switchGate').count() && await d.locator('#switchGate').isVisible()) { await d.fill('#swPw', '2580'); await d.click('#swGo'); await d.waitForTimeout(400); } };
  const unlock = async (pin) => { if (await d.locator('#lockPin').count()) { await d.fill('#lockPin', pin); await d.locator('#dlg').getByRole('button', { name: 'Unlock' }).click(); await d.waitForTimeout(500); } };
  await d.goto(U + '#home-settings'); await d.waitForTimeout(5000);
  await d.locator('#demoLoad').click(); await d.waitForSelector('#demoGo');
  if (await d.locator('#demoOwnerPin').count()) { await d.fill('#demoOwnerPin', '2580'); await d.fill('#demoOwnerPin2', '2580'); }
  await d.click('#demoGo'); await d.waitForFunction(() => !document.getElementById('dlg').open, null, { timeout: 60000 }); await d.waitForTimeout(1500);
  // as after logging in
  await d.evaluate(() => localStorage.setItem('kw-pick-store', '1')); await d.goto(U + '#home'); await d.reload();
  await d.waitForSelector('#storePick', { timeout: 20000 }).catch(() => {});
  const txt = await d.locator('#storePick').innerText().catch(() => '');
  T(/Main store/.test(txt) && /Burger & Fries[\s\S]*Fast food/.test(txt) && /Coffee Shop[\s\S]*Coffee shop/.test(txt) && /Barber Shop[\s\S]*Barber shop/.test(txt) && /Salon[\s\S]*Salon/.test(txt), 'after log in: "Which store?" lists every store with its name and kind', txt);
  await d.screenshot({ path: S + '/storepick.png' });
  await d.locator('#storePick [data-store="bdemo2"]').click(); await d.waitForTimeout(300); await gate(); await d.waitForSelector('#openAs');
  T(await d.locator('#openAs-pos').isVisible() && await d.locator('#openAs-kitchen').isVisible(), 'a food store asks: POS or Kitchen?');
  await d.locator('#openAs-pos').click(); await d.waitForTimeout(600); await unlock('2468'); await d.waitForTimeout(800);
  T(/#sell/.test(d.url()), 'POS opens the POS', d.url());
  await d.goto(U + '#sell'); await d.waitForTimeout(1500); await unlock('2468'); await d.waitForSelector('.tile');
  const pos = await d.locator('body').innerText();
  T(/Cafe Latte|Americano/.test(pos) && !/Tuna Mechado/.test(pos), 'Coffee Shop opens as the coffee shop with its coffee menu', pos.slice(0, 200));
  T(await d.locator('.ordertype').count() > 0, 'coffee shop POS has Dine-in / Takeout');
  await d.screenshot({ path: S + '/storepick-coffee.png' });
  // "Which store?" always lists every store (owner, 2026-12-23: "what happen to other branches … bring it back")
  await d.click('#posHome'); await d.waitForTimeout(300); await d.click('#brandMenu'); await d.click('#menuStores'); await d.waitForSelector('#storePick');
  T((await d.locator('#storePick [data-store]').count()) === 6 && (await d.locator('#storeInOut').count()) === 0, 'logged in: the KELSON menu\'s "Which store?" still lists every store (main + 5 branches)');
  await d.locator('#storePick [data-store="bdemo3"]').click(); await d.waitForSelector('#switchGate');
  T(await d.locator('#swPw').isVisible() && await d.locator('#swQr').isVisible(), 'changing store asks the owner PIN / password and offers the QR scanner');
  await d.fill('#swPw', '0000'); await d.click('#swGo'); await d.waitForTimeout(300);
  T(/Wrong PIN or password/.test(await d.locator('#swMsg').innerText()), 'a wrong password does not open the store');
  await d.keyboard.press('Escape'); await d.waitForTimeout(600);
  await d.click('#brandMenu'); await d.click('#menuStores'); await d.waitForSelector('#storePick');
  T(await d.locator('#storeQrBtn').count() === 0, '"Which store?" has no QR codes button (owner: "remove this")');
  await d.keyboard.press('Escape'); await d.waitForTimeout(400); await d.click('#brandMenu');
  T(await d.locator('#menuQr').count() === 0, 'the KELSON menu has no QR codes button (owner: "remove this")'); await d.keyboard.press('Escape');
  const relogin = async () => { await d.evaluate(() => { localStorage.removeItem('kw-store-in'); localStorage.setItem('kw-pick-store', '1'); }); await d.goto(U + '#home'); await d.reload(); await d.waitForSelector('#storePick', { timeout: 20000 }); };
  await relogin(); T((await d.locator('#storePick [data-store]').count()) === 6, 'after log out and log in again: every store is listed again');
  await d.locator('#storePick [data-store="bdemo3"]').click(); await d.waitForTimeout(300); await gate(); await d.waitForTimeout(600); await unlock('3579'); await d.waitForTimeout(800);
  await d.goto(U + '#sell'); await d.waitForTimeout(1500); await unlock('3579'); await d.waitForSelector('.tile');
  const pos1 = await d.locator('body').innerText();
  T(!/Cafe Latte/.test(pos1) && !(await d.locator('.ordertype').count()), 'Barber Shop opens with its services (no coffee menu, no Dine-in)', pos1.slice(0, 200));
  // Kitchen: this device shows only the kitchen screen (locked) and gets the POS's orders
  await relogin();
  await d.locator('#storePick [data-store="bdemo1"]').click(); await d.waitForTimeout(300); await gate(); await d.waitForSelector('#openAs'); await d.locator('#openAs-kitchen').click(); await d.waitForTimeout(600); await unlock('1357'); await d.waitForTimeout(1200);
  T(await d.locator('.view.kitchen').count() === 1 && /Locked/.test(await d.locator('#kitLock').innerText().catch(() => '')) && !(await d.locator('#kitExit').count()), 'Kitchen opens the kitchen screen only (locked)', d.url());
  await d.evaluate(() => { location.hash = '#sell'; }); await d.waitForTimeout(500);
  T(await d.locator('.view.kitchen').count() === 1, 'the kitchen device cannot open the POS');
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `FAILED (${fails})` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const errors = []; let fails = 0;
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 412, height: 860 }, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('init')) { sessionStorage.setItem('init', 1); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-layout', 'phone'); localStorage.setItem('kw-autospeak', '0'); } });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errors.push(e.message)); d.setDefaultTimeout(8000);
  const cdp = await ctx.newCDPSession(d); await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasUserVerification: true, isUserVerified: true, hasResidentKey: true } });
  const URL = 'http://localhost:8765/lock-test.html';
  await d.goto(URL + '#home'); await d.waitForSelector('.hero');
  const nav = await d.locator('#bottom a').allTextContents();
  check('bottom bar: Home Sell Stock [Scan] Credit Reports Branch', nav.join(',') === 'Home,Sell,Stock,Scan,Credit,Reports,Branch', nav);
  check('no "Utang" shown on Home (English)', !(await d.textContent('#screen')).includes('Utang'), (await d.textContent('#screen')).match(/.{20}Utang.{20}/)?.[0]);
  await d.locator('#bottom a', { hasText: 'Branch' }).click(); await d.waitForSelector('text=Security');
  check('Branch tab opens Branches and is highlighted', (await d.locator('#bottom a[aria-current=page]').textContent()) === 'Branch');
  await d.getByRole('button', { name: '+ Branch' }).click(); await d.waitForFunction(() => document.activeElement?.id === 'brName'); await d.fill('#brName', 'San Roque'); await d.getByRole('button', { name: 'Create branch account' }).click(); await d.waitForTimeout(200);
  check('a branch account needs its own PIN', (await d.locator('#dlg[open]').count()) === 1 && /Branch PIN/.test(await d.textContent('#dlg')));
  check('the first branch also asks for the owner PIN', await d.locator('#brOwnerPin').count() === 1);
  await d.fill('#brPin', '4826'); await d.fill('#brPin2', '4826'); await d.fill('#brOwnerPin', '1234'); await d.fill('#brOwnerPin2', '1234'); await d.getByRole('button', { name: 'Create branch account' }).click(); await d.waitForTimeout(200);
  check('easy PIN refused', (await d.locator('#dlg[open]').count()) === 1 && /too easy/.test(await d.textContent('#dlg')));
  await d.fill('#brOwnerPin', '4826'); await d.fill('#brOwnerPin2', '4826'); await d.getByRole('button', { name: 'Create branch account' }).click(); await d.waitForTimeout(200);
  check('owner PIN must differ from the branch PIN', /must be different/.test(await d.textContent('#dlg')));
  await d.fill('#brOwnerPin', '2580'); await d.fill('#brOwnerPin2', '2580'); await d.getByRole('button', { name: 'Create branch account' }).click(); await d.waitForTimeout(400);
  const doc = await d.evaluate(() => window.__store.get('store/branches'));
  check('owner PIN saved only as a salted hash', doc.ownerLock && doc.ownerLock.hash.length === 64 && !JSON.stringify(doc).includes('2580'), JSON.stringify(doc));
  check('branch PIN saved, list kept', (await d.evaluate(() => window.__store.get('store/branches').list[0].lock?.hash?.length)) === 64);
  check('the list shows the branch is locked', (await d.locator('tbody tr', { hasText: 'San Roque' }).textContent()).includes('🔒 PIN'));
  // new session: switch requires the branch PIN
  await d.evaluate(() => sessionStorage.removeItem('kw-unlocked:tester'));
  await d.goto(URL + '#home'); await d.reload(); await d.waitForSelector('.hero');
  check('main store has no PIN → opens straight away', (await d.locator('#lock').count()) === 0);
  await d.locator('#bottom a', { hasText: 'Branch' }).click(); await d.waitForSelector('text=Enter owner PIN');
  check('Branches page asks for the owner PIN', (await d.textContent('#app')).includes('owner PIN is needed') && !(await d.textContent('#app')).includes('Sales today'));
  await d.getByRole('button', { name: 'Enter owner PIN' }).click(); await d.fill('#lockPin', '4826'); await d.locator('#dlg').getByRole('button', { name: 'Unlock' }).click(); await d.waitForTimeout(200);
  check('branch PIN does not open the owner page', (await d.textContent('#dlg')).includes('Wrong PIN'));
  for (let i = 0; i < 4; i++) { await d.fill('#lockPin', '1111'); await d.locator('#dlg').getByRole('button', { name: 'Unlock' }).click(); await d.waitForTimeout(150); }
  check('5 wrong PINs → must wait', /Wait \d+ seconds|Too many tries/.test(await d.textContent('#dlg')), await d.textContent('#dlg'));
  await d.evaluate(() => localStorage.removeItem('kw-locktries:tester'));
  await d.fill('#lockPin', '2580'); await d.locator('#dlg').getByRole('button', { name: 'Unlock' }).click(); await d.waitForSelector('text=Sales today');
  check('owner PIN opens the Branches page', true);
  // owner unlocked → can switch without branch PIN; lock and reopen on branch
  await d.locator('tbody tr', { hasText: 'San Roque' }).getByRole('button', { name: /Switch/ }).click(); await d.waitForSelector('.hero'); await d.waitForTimeout(300);
  check('owner switched into the branch', (await d.locator('.hero').textContent()).includes('San Roque'));
  await d.evaluate(() => sessionStorage.removeItem('kw-unlocked:tester')); await d.reload(); await d.waitForSelector('#lock');
  check('app opening on a locked branch shows the lock screen', (await d.textContent('#lock')).includes('San Roque') && await d.evaluate(() => getComputedStyle(document.getElementById('lock')).position) !== 'static');
  await d.fill('#lockPin', '9999'); await d.locator('#lock').getByRole('button', { name: 'Unlock' }).click(); await d.waitForTimeout(200);
  check('wrong PIN keeps it locked', (await d.locator('#lock').count()) === 1);
  await d.fill('#lockPin', '4826'); await d.locator('#lock').getByRole('button', { name: 'Unlock' }).click(); await d.waitForTimeout(300);
  check('branch PIN opens the branch', (await d.locator('#lock').count()) === 0 && (await d.locator('.hero').textContent()).includes('San Roque'));
  // switching back to main (no PIN) is free; switching into branch needs its PIN
  await d.evaluate(() => { localStorage.setItem('kw-branch:tester', ''); sessionStorage.removeItem('kw-unlocked:tester'); }); await d.reload(); await d.waitForSelector('.hero');
  await d.evaluate(() => { window.__test_switch = true; });
  await d.goto(URL + '#home-branches'); await d.waitForSelector('text=Enter owner PIN');
  // a cashier can't reach the list; use the owner flow then lock again and test switch PIN prompt via fingerprint
  await d.getByRole('button', { name: 'Enter owner PIN' }).click(); await d.fill('#lockPin', '2580'); await d.locator('#dlg').getByRole('button', { name: 'Unlock' }).click(); await d.waitForSelector('text=Security');
  // fingerprint for owner on this device (virtual authenticator)
  await d.locator('.card', { hasText: 'Security' }).getByRole('button', { name: 'Use fingerprint' }).first().waitFor();
  await d.locator('.card', { hasText: 'Security' }).getByRole('button', { name: 'Use fingerprint' }).first().click(); await d.waitForTimeout(800);
  const bioKeys = await d.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('kw-bio:')));
  check('fingerprint registered on this device', bioKeys.length === 1, bioKeys);
  await d.getByRole('button', { name: '🔒 Lock now' }).click(); await d.waitForTimeout(200);
  await d.goto(URL + '#home-branches'); await d.waitForSelector('text=Enter owner PIN');
  await d.getByRole('button', { name: 'Enter owner PIN' }).click(); await d.locator('#dlg').getByRole('button', { name: /Fingerprint/ }).waitFor({ state: 'visible' });
  await d.locator('#dlg').getByRole('button', { name: /Fingerprint/ }).click(); await d.waitForSelector('text=Security');
  check('fingerprint unlocks the owner page', true);
  // switch to locked branch needs a PIN when not owner-unlocked
  await d.evaluate(() => sessionStorage.setItem('kw-unlocked:tester', '[]')); await d.evaluate(() => location.hash = '#home'); await d.waitForTimeout(200);
  await d.evaluate(() => location.hash = '#home-branches'); await d.waitForTimeout(300);
  check('locked again after Lock now', (await d.textContent('#app')).includes('owner PIN is needed'));
  // Tagalog: Credit everywhere in the nav
  await d.evaluate(() => { localStorage.setItem('kw-lang', 'tl'); }); await d.goto(URL + '#home'); await d.reload(); await d.waitForSelector('.hero');
  const navTl = await d.locator('#bottom a').allTextContents();
  check('Tagalog nav also says Credit', navTl.some((x) => x === 'Credit') && !navTl.some((x) => /Utang/.test(x)), navTl);
  // landscape phone and tablet: rail shows 6 items, no overflow
  for (const [w, hgt, lay] of [[860, 412, 'phone'], [1180, 820, 'tablet']]) {
    await d.setViewportSize({ width: w, height: hgt }); await d.evaluate((l) => localStorage.setItem('kw-layout', l), lay); await d.goto(URL + '#home'); await d.reload(); await d.waitForSelector('.hero'); await d.waitForTimeout(200);
    const r = await d.evaluate(() => { const as = [...document.querySelectorAll('#bottom a:not(.rail-x)')]; const last = as[as.length - 1].getBoundingClientRect(); return { n: as.length, fits: last.bottom <= innerHeight + 1 && last.right <= innerWidth + 1 }; });
    check(`${lay} ${w}x${hgt}: Branch visible in the rail`, r.n === 7 && r.fits, JSON.stringify(r));
    await d.screenshot({ path: `${process.argv[2] || '.'}/lock-${lay}-${w}.png` });
  }
  await d.setViewportSize({ width: 412, height: 860 }); await d.evaluate(() => localStorage.setItem('kw-layout', 'phone')); await d.goto(URL + '#home'); await d.reload(); await d.waitForSelector('.hero');
  const mid = await d.evaluate(() => { const a = [...document.querySelectorAll('#bottom a')]; const m = document.querySelector('#bottom a.mid'); const r = m.getBoundingClientRect(); return { idx: a.indexOf(m), centre: Math.abs(r.left + r.width / 2 - innerWidth / 2) < 2, wide: document.documentElement.scrollWidth <= innerWidth }; });
  check('Kwaderno button is in the middle of the bar', mid.idx === 3 && mid.centre && mid.wide, JSON.stringify(mid));
  await d.screenshot({ path: `${process.argv[2] || '.'}/nav-phone.png` });
  await d.locator('#bottom a.mid').click(); await d.waitForTimeout(300);
  check('middle button: quick scan (goes to Sell and opens the scanner)', (await d.evaluate(() => location.hash)) === '#sell' && (await d.evaluate(() => !!(document.getElementById('liveScan') || document.getElementById('dlg').open))));
  await d.evaluate(() => { document.querySelector('#liveScan .bar button')?.click(); if (document.getElementById('dlg').open) document.getElementById('dlg').close(); });
  // (PIN reset by KELSON now uses a one-time code: see devstore.js)
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'} · errors: ${errors.length ? errors.join('; ') : 'none'}`); await b.close(); })();

// KELSON Demo app (owner's request 2026-12-20): signed in like the real app, it fills itself with the demo store: sari-sari main store
// + burger & fries, coffee shop, barber shop, salon and shows the 🧪 KELSON Demo card: account, KELSON ID, every store with its kind and PIN,
// Choose store, Change password, Log out, Reset demo. The real app (no KelsonApp "demo") never does.
// Needs the built app at http://localhost:8796/app/ (see phonemenu.js).
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + g)); if (!c) fails++; };
  const run = async (demo) => {
    const errs = []; const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript((demo) => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-country-ok', '1'); if (demo) window.KelsonApp = { edition: () => 'demo' };
      localStorage.setItem('kelson-hub-session', JSON.stringify({ access: 'x', refresh: 'y', exp: Date.now() + 3600e3, email: 'owner@example.com', uid: 'u1', admin: false, stores: [] })); }, demo);
    await ctx.route(/supabase\.co/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://localhost:8796/app/index.html'); await p.waitForTimeout(4000);
    if (await p.locator('#su-name').count()) { const pre = await p.evaluate(() => [document.querySelector('#su-name').value, document.querySelector('#su-city')?.value, document.querySelector('#su-consent')?.checked]);
      T(demo ? pre[0] === 'Demo Sari-sari Store' && pre[1] === 'Quezon City' && pre[2] === true : pre[0] === '', (demo ? 'demo app' : 'real app') + ': store set-up ' + (demo ? 'filled with made-up details' : 'starts empty'), JSON.stringify(pre));
      await p.fill('#su-name', "Nena's Sari-sari Store (demo)"); await p.fill('#su-brgy', 'Bagong Pag-asa').catch(() => {}); await p.fill('#su-city', 'Quezon City').catch(() => {});
      await p.check('#su-consent'); await p.selectOption('#bdMonth', '03').catch(() => {}); await p.selectOption('#bdDay', '21').catch(() => {}); await p.click('button[type=submit]'); await p.waitForTimeout(1500); }
    return { p, ctx, errs };
  };
  const { p, errs } = await run(true);
  await p.waitForFunction(() => (JSON.parse(localStorage.getItem('kw-demoapp-auto') || '0') === 1) && document.querySelectorAll('#demoStores tbody tr').length >= 5, null, { timeout: 90000 }).catch(() => {});
  await p.goto('http://localhost:8796/app/index.html#home'); await p.waitForTimeout(2500);
  const lockTxt = await p.locator('#lock').innerText().catch(() => '');
  if (await p.locator('#lock input').count()) { await p.locator('#lock input').first().fill('2580'); await p.keyboard.press('Enter'); await p.waitForTimeout(800); }
  console.log('lock:', lockTxt.slice(0, 120).replace(/\n/g, ' '));
  const card = await p.locator('#demoGuide').innerText().catch(() => '');
  T(/KELSON Demo/.test(card) && /owner@example\.com/.test(card) && /K-/.test(card), 'demo app: the 🧪 KELSON Demo card shows the account and KELSON ID', card.slice(0, 300));
  T(/Coffee shop/.test(card) && /Fast food/.test(card) && /Barber shop/.test(card) && /Salon/.test(card) && /2580/.test(card) && /2468/.test(card), '…every store with its kind and PIN (owner 2580, coffee 2468, burger, barber, salon)', card);
  T(await p.locator('#demoPw').isVisible() && await p.locator('#demoOut').isVisible() && await p.locator('#demoPick').isVisible() && await p.locator('#demoReset').isVisible(), '…Choose store, Change password, Log out, Reset demo');
  await p.screenshot({ path: process.argv[2] + '/demoapp.png', fullPage: false });
  await p.locator('#demoPick').click(); await p.waitForSelector('#storePick'); const pick = await p.locator('#storePick').innerText();
  T(/Burger & Fries/.test(pick) && /Salon/.test(pick), '…Which store? lists the 4 demo branches', pick.slice(0, 300)); await p.keyboard.press('Escape');
  await p.click('#demoOut'); await p.waitForTimeout(500); T(/Log out\?/.test(await p.locator('#dlg').innerText()), '…Log out asks first'); await p.keyboard.press('Escape');
  T(!errs.length, 'no page errors (demo app)', errs.join(' | '));
  const r = await run(false); await r.p.waitForTimeout(5000);
  T(!(await r.p.locator('#demoGuide').count()) && !(await r.p.evaluate(() => localStorage.getItem('kw-demoapp-auto'))), 'the real app never loads the demo by itself');
  console.log(fails ? 'FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

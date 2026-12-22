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
    // a real store's backup (e.g. from the claude.ai MVP) restored into the Demo app: the demo goes, the real stores come in, nothing asked to become a branch
  { const now = new Date().toISOString(), bk = { app: 'kwaderno', v: 1, at: now, store: 'Test Real Store', docs: [
      ['store/profile', { name: 'Test Real Store', bizType: 'retail', createdAt: now }], ['products/r1', { name: 'Real Soap', price: 4000, cost: 3000, unit: 'pc', barcodes: [], archived: false, createdAt: now }],
      ['store/branches', { list: [{ id: 'bt1', name: 'Test Coffee Branch', biz: 'food-coffee', createdAt: now, lock: null }] }], ['branches/bt1/store/profile', { name: 'Test Coffee Branch', bizType: 'food-coffee', createdAt: now }]] };
    require('fs').writeFileSync('/tmp/kw-realbk.json', JSON.stringify(bk));
    await p.goto('http://localhost:8796/app/index.html#home-settings'); await p.waitForTimeout(2000);
    if (await p.locator('#lock input').count()) { await p.locator('#lock input').first().fill('2580'); await p.keyboard.press('Enter'); await p.waitForTimeout(800); }
    await p.setInputFiles('#restoreFile', '/tmp/kw-realbk.json'); await p.waitForTimeout(500);
    await p.locator('#dlg button', { hasText: /Restore/ }).last().click(); await p.waitForTimeout(3000);
    const asked = await p.locator('#dlg', { hasText: 'as a branch' }).isVisible().catch(() => false);
    const st = await p.evaluate(() => new Promise((res) => { const r = indexedDB.open('kwaderno-store', 1); r.onsuccess = () => { const out = []; const c = r.result.transaction('docs').objectStore('docs').openCursor();
      c.onsuccess = () => { const x = c.result; if (x) { out.push([x.key, x.value]); x.continue(); } else res(out); }; }; }));
    const prods = st.filter(([k]) => /(^|\/)products\/[^/]+$/.test(k) && !/branches\//.test(k)), demoLeft = st.filter(([, v]) => v && v.demo).length;
    const list = (st.find(([k]) => /store\/branches$/.test(k) && !/branches\/[^/]+\/store/.test(k)) || [, {}])[1].list || [];
    T(!asked && prods.length === 1 && /Real Soap/.test(JSON.stringify(prods)) && demoLeft === 0 && list.length === 1 && list[0].name === 'Test Coffee Branch',
      'demo app: a real store backup replaces the demo (no branch question, demo gone, real product and branch in)', JSON.stringify({ asked, prods: prods.length, demoLeft, list: list.map((x) => x.name) })); }
T(!errs.length, 'no page errors (demo app)', errs.join(' | '));
  const r = await run(false); await r.p.waitForTimeout(5000);
  T(!(await r.p.locator('#demoGuide').count()) && !(await r.p.evaluate(() => localStorage.getItem('kw-demoapp-auto'))), 'the real app never loads the demo by itself');
  console.log(fails ? 'FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

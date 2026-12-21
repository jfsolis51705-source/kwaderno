const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const errors = []; let fails = 0;
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-layout', 'desktop'); localStorage.setItem('kw-autospeak', '0'); window.__kwCloudStoreForTests = true; });
  // ---- new Pakistan merchant, Urdu
  const m = await ctx.newPage(); m.on('pageerror', (e) => errors.push('store: ' + e.message)); m.setDefaultTimeout(10000);
  await m.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); });
  await m.goto('http://localhost:8765/merchant-test.html'); await m.waitForSelector('#su-name');
  check('title is KELSON', (await m.title()) === 'KELSON', await m.title());
  check('setup shows country card', await m.locator('#countryCard').count() === 1);
  await m.click('#countryCard #opt-PK'); await m.waitForSelector('#su-dist');
  check('Pakistan setup asks for district', (await m.textContent('body')).includes('District'));
  await m.fill('#su-name', 'Bismillah General Store'); await m.fill('#su-brgy', 'Gulberg III'); await m.selectOption('#su-dist', 'Lahore'); await m.fill('#su-city', 'Model Town');
  await m.check('#su-consent'); await m.selectOption('#bdMonth', '03').catch(() => {}); await m.selectOption('#bdDay', '21').catch(() => {}); await m.click('button[type=submit]'); await m.waitForSelector('.hero'); await m.waitForTimeout(3500);
  const s = await m.evaluate(() => window.__store.get('stores/merchant1'));
  check('summary: country PK, Lahore, Punjab', s && s.country === 'PK' && s.district === 'Lahore' && s.province === 'Punjab' && s.division === 'Lahore', JSON.stringify(s && { c: s.country, d: s.district, p: s.province, v: s.division }));
  const hero = await m.textContent('.hero');
  check('money in rupees', hero.includes('Rs') && !hero.includes('₱'), hero.slice(0, 200));
  await m.evaluate(() => document.getElementById('langToggle').click()); await m.evaluate(() => document.getElementById('langToggle').click()); await m.waitForTimeout(300); // en -> tl -> ur
  const body = await m.textContent('body');
  check('Urdu on: credit word ادھار shows', body.includes('ادھار'), body.slice(0, 300));
  check('no utang word in Urdu/English Pakistan UI nav', !(await m.textContent('#tabs')).toLowerCase().includes('utang'));
  await m.goto('http://localhost:8765/merchant-test.html#sell'); await m.waitForTimeout(800);
  const sell = await m.evaluate(() => document.body.innerText);
  check('no Senior/PWD in Pakistan', !/Senior|PWD/.test(sell));
  check('no GCash anywhere', !/GCash/i.test(sell));
  await m.screenshot({ path: 'pk-sell.png' });
  // English: credit, not utang
  await m.evaluate(() => localStorage.setItem('kw-lang', 'en')); await m.goto('http://localhost:8765/merchant-test.html#home'); await m.waitForSelector('.hero'); await m.evaluate(() => document.getElementById('langToggle').click()); await m.waitForTimeout(300);
  const eb = await m.evaluate(() => document.body.innerText); const ui = eb.search(/utang/i); if (ui >= 0) console.log('UTANG CONTEXT:', eb.slice(Math.max(0, ui - 120), ui + 80));
  console.log('TABS:', await m.textContent('#tabs'), await m.evaluate(() => localStorage.getItem('kw-lang')));
  check('English nav says Credit', (await m.textContent('#tabs')).includes('Credit') && !(await m.evaluate(() => document.body.innerText)).includes('utang'));
  // ---- Super Admin: Pakistan filter
  const a = await ctx.newPage(); a.on('pageerror', (e) => errors.push('admin: ' + e.message)); a.setDefaultTimeout(10000);
  await a.goto('http://localhost:8765/phone-test.html#admin-market'); await a.waitForSelector('#adminCountry');
  check('admin says KELSON', await a.evaluate(() => document.body.innerText.includes('KELSON') && !document.body.innerText.includes('KWADERNO')));
  await a.click('#ac-PK'); await a.waitForTimeout(800);
  const mk = await a.textContent('body');
  check('admin Pakistan: province/division/district levels', mk.includes('Province') && mk.includes('Division') && mk.includes('District') && mk.includes('Tehsil'), mk.slice(0, 400));
  check('admin Pakistan: rupees', mk.includes('Rupees'));
  await a.screenshot({ path: 'pk-admin.png' });
  await a.click('#ac-PH'); await a.waitForTimeout(500);
  check('admin back to Philippines', (await a.textContent('body')).includes('Luzon'));
  check('no page errors', errors.length === 0, errors.join(' | '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASS'); await b.close(); })();

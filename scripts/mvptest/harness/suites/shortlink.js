// Short shop link (owner, 2026-12-21: "the link is too long … like shopee.ph/store"): a signed-in phone keeps the list online and the link
// is site/shop?<store-name>; the shop page loads it from KELSON online. The claude.ai preview keeps the long link and says why.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const errors = []; let fails = 0;
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-layout', 'desktop'); localStorage.setItem('kw-autospeak', '0'); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-scanner-url', 'http://localhost:8765/'); window.__kwCloudStoreForTests = true; });
  // a signed-in phone bridge (fake): keeps what the app publishes
  // (a signed-in phone bridge is put in after sign-up, below)
  const m = await ctx.newPage(); m.on('pageerror', (e) => errors.push('app: ' + e.message)); m.setDefaultTimeout(10000);
  await m.goto('http://localhost:8765/merchant-test.html'); await m.waitForSelector('#su-name');
  await m.fill('#su-name', 'Kape ni Ana'); await m.fill('#su-city', 'Quezon City'); await m.check('#su-consent'); await m.selectOption('#bdMonth', '03').catch(() => {}); await m.selectOption('#bdDay', '21').catch(() => {}); await m.click('button[type=submit]'); await m.waitForSelector('.hero');
  await m.evaluate(async () => { const db = await window.claude.use('db');
    await db.doc('stores/merchant1/products/c1').set({ name: 'Iced Latte 16oz', category: 'Coffee', price: 12000, cost: 4000, unit: 'cup', reorder: 0 });
    const ref = db.doc('stores/merchant1/store/profile'); const p = (await ref.get()).data() || {}; await ref.set({ ...p, bizType: 'coffee' }); });
  await m.goto('http://localhost:8765/merchant-test.html#home-shop'); await m.waitForSelector('#shopMake');
  await m.evaluate(() => { window.__pub = []; window.__kwHub = { status: () => ({ signedIn: true }), shopPublish: async (slug, cat) => { if (slug === 'kape-ni-ana') { const e = new Error('taken'); e.code = 'taken'; throw e; } window.__pub.push({ slug, cat }); return slug; } }; });
  await m.fill('#shop-wa', '639171234567'); await m.click('#shopMake'); await m.waitForSelector('#shopLink');
  const url = await m.inputValue('#shopLink'); const pub = await m.evaluate(() => window.__pub);
  check('short link: site/shop?<store-name>, no long code', /\/shop\?kape-ni-ana-2$/.test(url) && !url.includes('#'), url);
  check('a name already taken by another store gets -2', pub.length === 1 && pub[0].slug === 'kape-ni-ana-2', JSON.stringify(pub).slice(0, 200));
  check('the list sent holds the products and the chat number only', pub[0].cat.p.length === 1 && pub[0].cat.ct.wa === '639171234567');
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:8765' });
  await ctx.route('https://www.facebook.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'fb' }));
  const [pop] = await Promise.all([ctx.waitForEvent('page', { timeout: 5000 }).catch(() => null), m.click('#shopFb')]);
  check('📘 Post on Facebook opens Facebook\'s share page with the short link', pop && pop.url().includes('facebook.com/sharer') && decodeURIComponent(pop.url()).includes('shop?kape-ni-ana-2'), pop && pop.url());
  if (pop) await pop.close().catch(() => {});
  check('only Facebook: no other share button', await m.locator('text=Post to social media').count() === 0);
  check('the app explains the short link', await m.locator('#shopShortNote').count() === 1);
  // signed out on the phone: the app says why the link is long and offers Sign in
  await m.evaluate(() => { window.__kwHub.status = () => ({ signedIn: false }); });
  await m.click('#shopMake'); await m.waitForSelector('#shopLongNote');
  check('signed out: the note says sign in for the short link', await m.getAttribute('#shopLongNote', 'data-why') === 'signin' && /signed in/i.test(await m.textContent('#shopLongNote')), await m.textContent('#shopLongNote'));
  await m.click('#shopSignIn').catch(() => {}); await m.waitForTimeout(300);
  check('signed out: Sign in opens the KELSON sign-in', await m.locator('#hubEmail').count() === 1);
  await m.keyboard.press('Escape').catch(() => {});
  // the customer opens the short link: the page reads the list from KELSON online
  const s = await ctx.newPage(); s.on('pageerror', (e) => errors.push('shop: ' + e.message));
  let asked = null; await s.route('**/rest/v1/rpc/kw_shop_get', (r) => { const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' }; if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors }); asked = r.request().postDataJSON(); r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify(pub[0].cat) }); });
  await s.goto('http://localhost:8799/shop.html?kape-ni-ana-2'); // GitHub Pages serves shop.html at /shop
  await s.waitForFunction(() => document.body.innerText.includes('Iced Latte'), null, { timeout: 8000 }).catch(() => {});
  const txt = await s.evaluate(() => document.body.innerText);
  check('the shop page asks KELSON online for that store only', asked && asked.p_slug === 'kape-ni-ana-2', JSON.stringify(asked));
  check('the shop page shows the store and its products', /Kape ni Ana/i.test(txt) && txt.includes('Iced Latte'), txt.slice(0, 200));
  // without a bridge (claude.ai preview) the long link stays, with a note
  const p2 = await ctx.newPage();
  await p2.goto('http://localhost:8765/merchant-test.html#home-shop'); await p2.waitForSelector('#shopMake'); await p2.fill('#shop-wa', '639171234567'); await p2.click('#shopMake'); await p2.waitForSelector('#shopLink');
  check('MVP, not signed in: long link with a Sign in button', (await p2.inputValue('#shopLink')).includes('#z') && await p2.getAttribute('#shopLongNote', 'data-why') === 'signin' && await p2.locator('#shopSignIn').count() === 1);
  // MVP sign-in (KELSON online mocked): token only, then the short link
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' }; let mvpPub = null, auth = null;
  await p2.route('https://njzuhthfvlaapzgzosbu.supabase.co/**', (r) => { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors }); const u = r.request().url();
    if (u.includes('/auth/v1/token')) { const j = r.request().postDataJSON(); return r.fulfill({ status: j.password === 'goodpass1' ? 200 : 400, headers: cors, contentType: 'application/json', body: JSON.stringify(j.password === 'goodpass1' ? { access_token: 'tok123', expires_in: 3600, user: { email: j.email } } : { error_code: 'invalid_credentials', msg: 'Invalid login credentials' }) }); }
    if (u.includes('kw_shop_publish')) { auth = r.request().headers().authorization; mvpPub = r.request().postDataJSON(); return r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify(mvpPub.p_slug) }); }
    r.fulfill({ status: 404, headers: cors, body: '' }); });
  await p2.click('#shopSignIn'); await p2.fill('#hubEmail', 'owner@example.com'); await p2.fill('#hubPw', 'wrongpass'); await p2.click('#hubGo');
  await p2.waitForFunction(() => /Wrong email/.test(document.querySelector('#hubMsg')?.textContent || ''), null, { timeout: 5000 }).catch(() => {});
  check('MVP: a wrong password says so', /Wrong email or password/.test(await p2.textContent('#hubMsg')));
  await p2.fill('#hubPw', 'goodpass1'); await p2.click('#hubGo');
  await p2.waitForFunction(() => /\/shop\?/.test(document.querySelector('#shopLink')?.value || ''), null, { timeout: 8000 }).catch(() => {});
  const u2 = await p2.inputValue('#shopLink');
  check('MVP signed in: short link site/shop?<store-name>', /\/shop\?[a-z0-9-]+$/.test(u2) && mvpPub && u2.endsWith(mvpPub.p_slug) && auth === 'Bearer tok123', u2);
  check('MVP keeps no password', await p2.evaluate(() => !JSON.stringify(sessionStorage).includes('goodpass1') && !JSON.stringify(localStorage).includes('goodpass1')));
  check('no page errors', !errors.length, errors.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0); })();

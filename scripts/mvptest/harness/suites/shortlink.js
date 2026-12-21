// Short shop link (owner, 2026-12-21: "the link is too long … like shopee.ph/store"): a signed-in phone keeps the list online and the link
// is shop.kelsonstore.workers.dev/<store-name>; the shop page loads it from KELSON online. The claude.ai preview keeps the long link and says why.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const errors = []; let fails = 0;
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-layout', 'desktop'); localStorage.setItem('kw-autospeak', '0'); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-shop-beta', '1'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-scanner-url', 'http://localhost:8765/'); localStorage.setItem('kw-shop-url', 'http://localhost:8765/'); window.__kwCloudStoreForTests = true; });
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
  await m.fill('#shop-wa', '639171234567'); await m.check('#shopTerms').then(() => m.click('#shopMake')); await m.waitForSelector('#shopLink');
  const url = await m.inputValue('#shopLink'); const pub = await m.evaluate(() => window.__pub);
  check('short link: <shop address>/<store-name>, no long code', /:8765\/kape-ni-ana-2$/.test(url) && !url.includes('#'), url);
  check('a name already taken by another store gets -2', pub.length === 1 && pub[0].slug === 'kape-ni-ana-2', JSON.stringify(pub).slice(0, 200));
  check('the list sent holds the products and the chat number only', pub[0].cat.p.length === 1 && pub[0].cat.ct.wa === '639171234567');
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:8765' });
  await ctx.route('https://www.facebook.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'fb' }));
  const [pop] = await Promise.all([ctx.waitForEvent('page', { timeout: 5000 }).catch(() => null), m.click('#shopFb')]);
  check('📘 Post on Facebook opens Facebook\'s share page with the short link', pop && pop.url().includes('facebook.com/sharer') && decodeURIComponent(pop.url()).includes(':8765/kape-ni-ana-2'), pop && pop.url());
  if (pop) await pop.close().catch(() => {});
  check('only Facebook: no other share button', await m.locator('text=Post to social media').count() === 0);
  check('the app explains the short link', await m.locator('#shopShortNote').count() === 1);
  // signed out on the phone: no message box, the store's own key saves the list and the short link stays the same
  await m.evaluate(() => { window.__kwHub.status = () => ({ signedIn: false }); });
  let keyed = null; await ctx.route('https://njzuhthfvlaapzgzosbu.supabase.co/rest/v1/rpc/kw_shop_publish_key', (r) => { const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' }; if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors }); keyed = r.request().postDataJSON(); r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify(keyed.p_slug) }); });
  await m.evaluate(() => { document.querySelector('#shopLink').value = ''; }); await m.check('#shopTerms').then(() => m.click('#shopMake')); await m.waitForFunction(() => /:8765\/[a-z0-9-]+$/.test(document.querySelector('#shopLink')?.value || ''), null, { timeout: 8000 }).catch(() => {});
  check('signed out: still the short link, saved with the store key', /:8765\/kape-ni-ana-2$/.test(await m.inputValue('#shopLink')) && keyed && keyed.p_slug === 'kape-ni-ana-2' && /^[a-f0-9]{64}$/.test(keyed.p_key), JSON.stringify(keyed || {}).slice(0, 120));
  check('no "why the link is long" box, no Sign in', await m.locator('#shopLongNote, #shopSignIn').count() === 0);
  await ctx.unroute('https://njzuhthfvlaapzgzosbu.supabase.co/rest/v1/rpc/kw_shop_publish_key');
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
  await p2.goto('http://localhost:8765/merchant-test.html#home-shop'); await p2.waitForSelector('#shopMake'); await p2.fill('#shop-wa', '639171234567'); await p2.check('#shopTerms').then(() => p2.click('#shopMake')); await p2.waitForSelector('#shopLink');
  // MVP (no phone app): the short link comes straight away, saved with the store's own key; nothing to sign in
  const cors2 = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' }; const keys = []; let firstTry = true;
  await p2.route('https://njzuhthfvlaapzgzosbu.supabase.co/**', (r) => { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors2 }); const j = r.request().postDataJSON(); keys.push(j);
    if (firstTry) { firstTry = false; return r.fulfill({ status: 400, headers: cors2, contentType: 'application/json', body: JSON.stringify({ message: 'taken' }) }); }
    r.fulfill({ status: 200, headers: cors2, contentType: 'application/json', body: JSON.stringify(j.p_slug) }); });
  await p2.check('#shopTerms').then(() => p2.click('#shopMake')); await p2.waitForFunction(() => /:8765\/[a-z0-9-]+-2$/.test(document.querySelector('#shopLink')?.value || ''), null, { timeout: 8000 }).catch(() => {});
  const u2 = await p2.inputValue('#shopLink');
  check('MVP: short link right away (a name in use gets -2)', /:8765\/[a-z0-9-]+-2$/.test(u2) && keys.length === 2 && keys[1].p_key === keys[0].p_key, u2);
  check('MVP: no message box and no Sign in', await p2.locator('#shopLongNote, #shopSignIn').count() === 0);
  await p2.check('#shopTerms').then(() => p2.click('#shopMake')); await p2.waitForTimeout(800);
  check('MVP: making it again keeps the same link and key', (await p2.inputValue('#shopLink')) === u2 && keys.length === 3 && keys[2].p_slug === keys[1].p_slug && keys[2].p_key === keys[1].p_key, JSON.stringify(keys.map((k) => k.p_slug)));
  // claude.ai blocks the MVP from KELSON online: a small KELSON page opens, saves the list with the store key and closes; the MVP shows the short link
  const p3 = await ctx.newPage(); await p3.goto('http://localhost:8765/merchant-test.html#home-shop'); await p3.waitForSelector('#shopMake');
  await p3.route('https://njzuhthfvlaapzgzosbu.supabase.co/**', (r) => r.abort()); await p3.fill('#shop-wa', '639171234567');
  await ctx.route('**/save/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'ok' }));
  const [savePop] = await Promise.all([ctx.waitForEvent('page', { timeout: 8000 }).catch(() => null), p3.check('#shopTerms').then(() => p3.click('#shopMake'))]); await p3.waitForSelector('#shopLink');
  const u3 = await p3.inputValue('#shopLink'), su = savePop ? savePop.url() : '';
  check('blocked: the MVP still shows the short link', /:8765\/[a-z0-9-]+$/.test(u3), u3);
  check('blocked: the KELSON save page opens with the store key, name and list (after #, never sent)', /\/save\/#k=[a-f0-9]{64}&s=[a-z0-9-]+&d=z/.test(su) && su.includes('&s=' + u3.split('/').pop() + '&'), su.slice(0, 120));
  if (savePop) await savePop.close().catch(() => {}); await ctx.unroute('**/save/**');
  // the save page itself (served from the site): saves with the key, shows the link, clears the address
  const sp = await ctx.newPage(); let saved = null;
  await sp.route('https://njzuhthfvlaapzgzosbu.supabase.co/rest/v1/rpc/kw_shop_publish_key', (r) => { const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' }; if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors }); saved = r.request().postDataJSON(); r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify(saved.p_slug) }); });
  await sp.goto(su.replace(/^https?:\/\/[^/]+\/(kwaderno\/)?/, 'http://localhost:8799/'));
  await sp.waitForFunction(() => /saved/i.test(document.querySelector('#t')?.textContent || ''), null, { timeout: 8000 }).catch(() => {});
  check('save page: saves the list with the key under that name', saved && saved.p_slug === u3.split('/').pop() && /^[a-f0-9]{64}$/.test(saved.p_key) && Array.isArray(saved.p_catalog?.p), JSON.stringify(saved || {}).slice(0, 100));
  check('save page: the key is cleared from the address', !(await sp.evaluate(() => location.hash)).includes('k='));
  check('no page errors', !errors.length, errors.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0); })();

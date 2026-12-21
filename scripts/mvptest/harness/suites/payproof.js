// Online shop orders paid by e-wallet, and online shop terms (owner, 2026-12-21: "lets just have inventory, sales, they mark up its
// already payed", "add terms using online store we are not liable for any scam or fraud"). POS → E-wallet → tick 🛒 Online shop order → Paid ✅:
// a normal sale (stock and Reports), tagged channel "online"; no screenshot, no swipe, no "not checked" flags.
// The shop link needs the terms ticked; the customer's shop page shows the terms and "the store checks your payment".
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const errors = []; let fails = 0;
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-layout', 'desktop'); localStorage.setItem('kw-autospeak', '0'); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-shop-beta', '1'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-dockmin', '0'); localStorage.setItem('kw-shop-url', 'http://localhost:8765/'); window.open = () => null; });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errors.push('app: ' + e.message)); d.setDefaultTimeout(10000);
  await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForSelector('.tile');
  const cartScope = async () => { if (!(await d.locator('.cart.desktop').isVisible())) { await d.locator('.mobile-cart').click(); await d.waitForSelector('#dlg[open]'); } return (await d.locator('#dlg[open]').count()) ? d.locator('#dlg') : d.locator('.cart.desktop'); };
  const sales = () => d.evaluate(() => [...window.__store.entries()].filter(([k]) => /(^|\/)sales\//.test(k)).map(([, v]) => v));
  await d.locator('.tile').nth(0).click(); await d.waitForTimeout(150);
  let sc = await cartScope(); await sc.locator('button[role="radio"]', { hasText: /^E-wallet$/ }).click(); sc = await cartScope();
  const txt = await sc.innerText();
  check('E-wallet: one "Paid ✅" button, no screenshot and no swipe', await sc.locator('button', { hasText: /^Paid ✅/ }).count() === 1 && await sc.locator('#proofAdd, .swipe').count() === 0, txt.slice(0, 300));
  check('the note says KELSON doesn\'t check payments', /KELSON doesn't check payments/.test(txt));
  await sc.locator('#onlineOrder').check();
  const btn = sc.locator('button', { hasText: /^Paid ✅/ }); await btn.scrollIntoViewIfNeeded(); await btn.click({ force: true }); await d.waitForTimeout(700);
  const on = (await sales()).filter((v) => v.channel === 'online');
  check('the online order is saved as a paid e-wallet sale (goes into sales and stock)', on.length === 1 && on[0].method === 'gcash' && !('payOk' in on[0]) && on[0].lines.length === 1, JSON.stringify(on));
  const rc = await d.locator('#dlg').innerText();
  check('the receipt says Online shop · Paid and "Order slip · Not an official receipt"', /Online shop · ✅ Paid/.test(rc) && /Order slip · Not an official receipt/.test(rc), rc.slice(0, 400));
  check('no payment-proof box on the receipt', await d.locator('#dlg #proofPanel').count() === 0);
  await d.evaluate(() => document.getElementById('dlg').close());
  await d.goto('http://localhost:8765/phone-test.html#home'); await d.waitForSelector('.hero'); await d.waitForTimeout(300);
  check('Home has no "not checked" warning', await d.locator('#payWarn').count() === 0);
  await d.goto('http://localhost:8765/phone-test.html#home-history'); await d.waitForTimeout(500);
  check('Sales history marks it 🛒 e-wallet', /🛒 e-wallet/.test(await d.locator('.view').innerText()));
  await d.goto('http://localhost:8765/phone-test.html#home-shop'); await d.waitForSelector('#shopTermsBox');
  check('no separate Online shop payments card', await d.locator('#onlinePayCard').count() === 0);
  // shop terms gate
  const m = await ctx.newPage(); m.on('pageerror', (e) => errors.push('shop-owner: ' + e.message)); m.setDefaultTimeout(10000);
  await m.goto('http://localhost:8765/merchant-test.html'); await m.waitForSelector('#su-name');
  await m.fill('#su-name', 'Tindahan ni Lito'); await m.fill('#su-city', 'Quezon City'); await m.check('#su-consent'); await m.selectOption('#bdMonth', '03').catch(() => {}); await m.selectOption('#bdDay', '21').catch(() => {});
  await m.locator('button', { hasText: /Start|Create|Continue/ }).first().click().catch(() => {}); await m.waitForTimeout(500);
  await m.evaluate(async () => { const db = await window.claude.use('db'); await db.doc('stores/merchant1/products/p1').set({ name: 'Coffee 3in1', category: 'Drinks', price: 1000, cost: 700, unit: 'pc', reorder: 0 }); });
  await m.goto('http://localhost:8765/merchant-test.html#home-shop'); await m.waitForSelector('#shopTermsBox');
  await m.evaluate(() => { window.__pub = []; window.__kwHub = { status: () => ({ signedIn: true }), shopPublish: async (slug, cat) => { window.__pub.push({ slug, cat }); return slug; } }; });
  const tb = await m.locator('#shopTermsBox').innerText();
  check('owner sees the terms: not liable for any scam or fraud', /isn't liable for any scam, fraud/.test(tb) && /doesn't take, hold or check payments/.test(tb), tb);
  await m.fill('#shop-wa', '639171234567'); await m.getByLabel('Show only items in stock').uncheck(); await m.click('#shopMake'); await m.waitForTimeout(500);
  check('no link until the terms are ticked', await m.locator('#shopLink').count() === 0 && !(await m.evaluate(() => window.__pub.length)));
  await m.check('#shopTerms'); await m.click('#shopMake'); await m.waitForSelector('#shopLink');
  const cat = (await m.evaluate(() => window.__pub))[0]?.cat || {};
  check('with the terms ticked the link is made', !!cat.p);
  // customer page
  const cat2 = { ...cat, pm: { cod: 1, qr: '', bk: [['Sample Bank', 'Juan Dela Cruz', '1234 5678 9012']] } };
  const s = await ctx.newPage(); s.on('pageerror', (e) => errors.push('shop: ' + e.message));
  await s.goto('http://localhost:8799/shop.html#j' + Buffer.from(JSON.stringify(cat2)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')); await s.waitForFunction(() => document.body.innerText.includes('Coffee 3in1'), null, { timeout: 8000 }).catch(() => {});
  check('the customer page shows the terms', /KELSON only makes this shop page/.test(await s.locator('#shopTerms').innerText().catch(() => '')) && /isn't liable for any scam, fraud/.test(await s.locator('#shopTerms').innerText().catch(() => '')));
  await s.click('.qty button'); await s.click('#orderBtn'); await s.waitForSelector('#paySel');
  check('cash: no "store checks your payment" note', await s.locator('#payNote').count() === 0);
  await s.selectOption('#paySel', '1');
  check('bank: "the store checks your payment" shows', /store checks your payment itself/.test(await s.locator('#payNote').innerText().catch(() => '')));
  const wa = decodeURIComponent((await s.locator('a[href^="https://wa.me/"]').getAttribute('href')) || '');
  check('the order message says the payment is to be checked and that it is an order slip, not an official receipt', /Payment: to be checked by the store/.test(wa) && /Order slip · Not an official receipt/.test(wa), wa);
  check('no page errors', !errors.length, errors.join(' | '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('ERROR', e.message); process.exit(2); });

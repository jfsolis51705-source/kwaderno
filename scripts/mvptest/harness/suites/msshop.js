// Messenger for the online shop (owner, 2026-12-21: "shop owner put there facebook messenger link or facebook page messenger and directed to
// facebook with out orders que"). The owner pastes any Facebook Page / m.me / messenger.com link; KELSON keeps only the m.me name. With
// "Messenger only" the shop page shows one "Order on Messenger" button (no WhatsApp or SMS); tapping it copies the order first, because
// Messenger often drops pre-filled text, and says "Order copied. Paste it in the chat." KELSON keeps no order list.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const errors = []; let fails = 0;
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:8799' });
  await ctx.addInitScript(() => { localStorage.setItem('kw-layout', 'desktop'); localStorage.setItem('kw-autospeak', '0'); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-shop-beta', '1'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-shop-url', 'http://localhost:8765/'); });
  const m = await ctx.newPage(); m.on('pageerror', (e) => errors.push('app: ' + e.message)); m.setDefaultTimeout(10000);
  await m.goto('http://localhost:8765/merchant-test.html'); await m.waitForSelector('#su-name');
  await m.fill('#su-name', 'Tindahan ni Lito'); await m.fill('#su-city', 'Quezon City'); await m.check('#su-consent'); await m.selectOption('#bdMonth', '03').catch(() => {}); await m.selectOption('#bdDay', '21').catch(() => {});
  await m.locator('button', { hasText: /Start|Create|Continue/ }).first().click().catch(() => {}); await m.waitForTimeout(500);
  await m.evaluate(async () => { const db = await window.claude.use('db'); await db.doc('stores/merchant1/products/p1').set({ name: 'Coffee 3in1', category: 'Drinks', price: 1000, cost: 700, unit: 'pc', reorder: 0 }); });
  await m.goto('http://localhost:8765/merchant-test.html#home-shop'); await m.waitForSelector('#shop-ms');
  await m.evaluate(() => { window.__pub = []; window.__kwHub = { status: () => ({ signedIn: true }), shopPublish: async (slug, cat) => { window.__pub.push({ slug, cat }); return slug; } }; });
  await m.getByLabel('Show only items in stock').uncheck();
  await m.fill('#shop-ms', 'https://www.facebook.com/share/xyz');
  check('a link it can\'t read says so', /Can't read this link/.test(await m.locator('#msHint').innerText()));
  await m.fill('#shop-ms', 'https://www.facebook.com/aling.nena.store?ref=bookmarks');
  check('a Facebook Page link becomes m.me/aling.nena.store', /m\.me\/aling\.nena\.store$/.test(await m.locator('#msHint').innerText()), await m.locator('#msHint').innerText());
  await m.fill('#shop-wa', '639171234567'); await m.check('#msOnly'); await m.check('#shopTerms'); await m.click('#shopMake'); await m.waitForSelector('#shopLink');
  const cat = (await m.evaluate(() => window.__pub))[0]?.cat || {};
  check('Messenger only: the shop list carries only Messenger', cat.ct?.ms === 'aling.nena.store' && cat.ct?.mo === 1 && !cat.ct?.wa && !cat.ct?.sms, JSON.stringify(cat.ct));
  // customer
  const s = await ctx.newPage(); s.on('pageerror', (e) => { if (!/Access is denied for this document/.test(e.message)) errors.push('shop: ' + e.message); }); // about:blank between loads can't use localStorage (test setup only)
  const go = async (c) => { await s.goto('about:blank'); await s.goto('http://localhost:8799/shop.html#j' + Buffer.from(JSON.stringify(c)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')); await s.waitForFunction(() => document.body.innerText.includes('Coffee 3in1'), null, { timeout: 8000 }).catch(() => {}); await s.click('.qty button'); await s.click('#orderBtn'); await s.waitForSelector('#msGo'); };
  await go(cat);
  check('one "Order on Messenger" button, no WhatsApp or SMS', (await s.locator('#msGo').innerText()).includes('Order on Messenger') && await s.locator('#dbody a[href^="https://wa.me/"], #dbody a[href^="sms:"]').count() === 0);
  check('it opens m.me/aling.nena.store', /^https:\/\/m\.me\/aling\.nena\.store\?text=/.test(await s.locator('#msGo').getAttribute('href')));
  const [pop] = await Promise.all([ctx.waitForEvent('page', { timeout: 5000 }).catch(() => null), s.click('#msGo')]); if (pop) await pop.close().catch(() => {});
  await s.waitForSelector('#msCopied:not([hidden])', { timeout: 5000 }).catch(() => {});
  check('it says "Order copied. Paste it in the chat."', /Order copied\. Paste it in the chat\./.test(await s.locator('#msCopied').innerText().catch(() => '')) && await s.locator('#msCopied').isVisible());
  const clip = await s.evaluate(() => navigator.clipboard.readText()).catch((e) => 'ERR ' + e.message);
  check('the order is on the clipboard to paste', /Coffee 3in1/.test(clip) && /Order slip · Not an official receipt/.test(clip), clip);
  // without Messenger only: all buttons, Messenger small
  await go({ ...cat, ct: { wa: '639171234567', sms: '', ms: 'https://m.me/aling.nena.store' } });
  check('without "Messenger only", WhatsApp and Messenger both show', await s.locator('#dbody a[href^="https://wa.me/"]').count() === 1 && (await s.locator('#msGo').innerText()) === 'Messenger' && /m\.me\/aling\.nena\.store\?/.test(await s.locator('#msGo').getAttribute('href')));
  // on hold in the real store app (owner, 2026-12-21; open in the MVP and the Demo app since 2026-12-22): the phone app without the beta
  // switch shows "Coming soon" on the tile, the Settings button and the screen
  const c2 = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await c2.addInitScript(() => { window.__kwOwnDevice = true; localStorage.setItem('kw-layout', 'desktop'); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); });
  const q = await c2.newPage(); q.on('pageerror', (e) => errors.push('hold: ' + e.message)); q.setDefaultTimeout(10000);
  await q.goto('http://localhost:8765/phone-test.html#home'); await q.waitForSelector('.hero');
  check('the Online shop tile is locked: "Coming soon"', /Coming soon/.test(await q.locator('#shopSoon').innerText().catch(() => '')));
  await q.locator('#shopSoon').click({ force: true }); await q.waitForTimeout(300);
  check('tapping it doesn\'t open the shop', !/home-shop/.test(q.url()) && await q.locator('#shop-ms').count() === 0);
  await q.goto('http://localhost:8765/phone-test.html#home-shop'); await q.waitForTimeout(500);
  check('the shop screen itself says coming soon', /coming soon/.test(await q.locator('#shopSoonView').innerText().catch(() => '')) && await q.locator('#shop-ms').count() === 0);
  const c3 = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await c3.addInitScript(() => { localStorage.setItem('kw-layout', 'desktop'); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); });
  const q3 = await c3.newPage(); await q3.goto('http://localhost:8765/phone-test.html#home'); await q3.waitForSelector('.hero');
  check('the MVP (no phone app) has the online shop open, no "Coming soon"', !(await q3.locator('#shopSoon').count()) || !/Coming soon/.test(await q3.locator('#shopSoon').innerText()));
  const c4 = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await c4.addInitScript(() => { window.__kwOwnDevice = true; window.__kwDemoApp = true; localStorage.setItem('kw-layout', 'desktop'); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); });
  const q4 = await c4.newPage(); await q4.goto('http://localhost:8765/phone-test.html#home'); await q4.waitForSelector('.hero');
  check('the Demo app has the online shop open too', !(await q4.locator('#shopSoon').count()) || !/Coming soon/.test(await q4.locator('#shopSoon').innerText()));
  check('no page errors', !errors.length, errors.join(' | '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('ERROR', e.message); process.exit(2); });

// Delivery choices, QR Ph and bank accounts on the shop page (owner, 2026-12-21: "choose logistic", "QRPh payments", "bank account details").
// The owner sets them in Online shop & chat; the customer picks a delivery (fee added) and a payment (QR shown, bank details to copy),
// and the order message carries both.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const errors = []; let fails = 0;
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-layout', 'desktop'); localStorage.setItem('kw-autospeak', '0'); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-shop-beta', '1'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-scanner-url', 'http://localhost:8765/'); localStorage.setItem('kw-shop-url', 'http://localhost:8765/'); window.__kwCloudStoreForTests = true; });
  const m = await ctx.newPage(); m.on('pageerror', (e) => errors.push('app: ' + e.message)); m.setDefaultTimeout(10000);
  await m.goto('http://localhost:8765/merchant-test.html'); await m.waitForSelector('#su-name');
  await m.fill('#su-name', 'Tindahan ni Lito'); await m.fill('#su-city', 'Quezon City'); await m.check('#su-consent'); await m.selectOption('#bdMonth', '03').catch(() => {}); await m.selectOption('#bdDay', '21').catch(() => {}); await m.click('button[type=submit]'); await m.waitForSelector('.hero');
  await m.evaluate(async () => { const db = await window.claude.use('db'); await db.doc('stores/merchant1/products/p1').set({ name: 'Coffee 3in1', category: 'Drinks', price: 1000, cost: 700, unit: 'pc', reorder: 0 }); });
  await m.goto('http://localhost:8765/merchant-test.html#home-shop'); await m.waitForSelector('#shipPay');
  await m.evaluate(() => { window.__pub = []; window.__kwHub = { status: () => ({ signedIn: true }), shopPublish: async (slug, cat) => { window.__pub.push({ slug, cat }); return slug; } }; });
  await m.fill('#shop-wa', '639171234567'); await m.getByLabel('Show only items in stock').uncheck();
  await m.click('button[data-ship="Pickup at the store"]'); await m.click('button[data-ship="Our own rider"]');
  await m.locator('.ship-f').nth(1).fill('35');
  await m.click('#bankAdd'); await m.fill('.bank-b', 'Sample Bank'); await m.fill('.bank-a', 'Juan Dela Cruz'); await m.fill('.bank-n', '1234 5678 9012');
  const png = Buffer.from((await m.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 200; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 200, 200); g.fillStyle = '#000'; for (let i = 0; i < 20; i++) for (let j = 0; j < 20; j++) if ((i * 7 + j * 3) % 5 < 2) g.fillRect(i * 10, j * 10, 10, 10); return c.toDataURL('image/png').split(',')[1]; })), 'base64');
  await m.setInputFiles('#qrFile', { name: 'qr.png', mimeType: 'image/png', buffer: png }); await m.waitForSelector('#qrPrev');
  check('owner: the QR Ph picture shows in the settings', await m.locator('#qrPrev').count() === 1);
  await m.check('#shopTerms').then(() => m.click('#shopMake')); await m.waitForSelector('#shopLink');
  const cat = (await m.evaluate(() => window.__pub))[0]?.cat || {};
  check('the shop list carries the delivery choices with their fees', JSON.stringify(cat.do) === JSON.stringify([['Pickup at the store', 0], ['Our own rider', 3500]]), JSON.stringify(cat.do));
  check('the shop list carries cash, the QR Ph picture and the bank account', cat.pm?.cod === 1 && /^data:image\/png;base64,/.test(cat.pm?.qr || '') && JSON.stringify(cat.pm?.bk) === JSON.stringify([['Sample Bank', 'Juan Dela Cruz', '1234 5678 9012']]), JSON.stringify({ ...cat.pm, qr: (cat.pm?.qr || '').slice(0, 30) }));
  const post = await m.inputValue('#shopPost');
  check('the ready post names the delivery choices and payments', /Pickup at the store · Our own rider/.test(post) && /Cash · QR Ph · Bank transfer/.test(post), post);
  // after leaving and coming back the settings are still there
  await m.goto('http://localhost:8765/merchant-test.html#home'); await m.waitForSelector('.hero'); await m.goto('http://localhost:8765/merchant-test.html#home-shop'); await m.waitForSelector('#shipPay');
  check('owner: the choices are kept', await m.locator('.ship-n').count() === 2 && (await m.inputValue('.bank-n')) === '1234 5678 9012' && await m.locator('#qrPrev').count() === 1);
  // the customer's side
  const s = await ctx.newPage(); s.on('pageerror', (e) => errors.push('shop: ' + e.message));
  const packed = 'j' + Buffer.from(JSON.stringify(cat)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  await s.goto('http://localhost:8799/shop.html#' + packed); await s.waitForFunction(() => document.body.innerText.includes('Coffee 3in1'), null, { timeout: 8000 }).catch(() => {});
  const info = await s.evaluate(() => document.body.innerText);
  check('the shop shows how to get it and how to pay', /Pickup at the store · Our own rider/.test(info) && /Cash · QR Ph · Bank transfer/.test(info), info.slice(0, 400));
  await s.click('.qty button'); await s.click('#orderBtn'); await s.waitForSelector('#shipSel');
  await s.selectOption('#shipSel', '1');
  const ptxt = (await s.locator('#dbody').innerText());
  check('choosing the rider shows the address box', await s.locator('#dbody input[placeholder*="ddress"]').isVisible(), ptxt.slice(0, 200));
  await s.selectOption('#paySel', '1'); // QR Ph
  check('choosing QR Ph shows the store\'s QR to scan', await s.locator('#payOut img[alt="QR Ph"]').isVisible());
  const wa = decodeURIComponent((await s.locator('a[href^="https://wa.me/"]').getAttribute('href')) || '');
  check('the order message has the delivery, its fee, the total with fee and the payment', /Get it by: Our own rider \(\+₱35\.00\)/.test(wa) && /Total with fee: ₱45\.00/.test(wa) && /Payment: QR Ph/.test(wa), wa);
  await s.selectOption('#paySel', '2'); // bank
  const bank = await s.locator('#payOut').innerText();
  check('choosing the bank shows the account name and number to copy', /Juan Dela Cruz/.test(bank) && /1234 5678 9012/.test(bank), bank);
  // a bad picture in the list is never shown
  const bad = { ...cat, pm: { ...cat.pm, qr: 'javascript:alert(1)' } };
  const s2 = await ctx.newPage(); s2.on('pageerror', (e) => errors.push('shop2: ' + e.message));
  await s2.goto('http://localhost:8799/shop.html#j' + Buffer.from(JSON.stringify(bad)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')); await s2.waitForFunction(() => document.body.innerText.includes('Coffee 3in1'), null, { timeout: 8000 }).catch(() => {});
  await s2.click('.qty button'); await s2.click('#orderBtn'); await s2.waitForSelector('#paySel');
  check('a QR that isn\'t a picture is left out', !(await s2.locator('#paySel option').allInnerTexts()).includes('QR Ph'));
  check('no page errors', !errors.length, errors.join(' | '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('ERROR', e.message); process.exit(2); });

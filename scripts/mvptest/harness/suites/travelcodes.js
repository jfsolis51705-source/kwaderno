// 🧳 Travel & tours branch (owner, 2026-12-25: "add travel and tour branch, add special icons … built for travel agencies"), special icons with a switch each
// in Store settings ("all branch icons and settings built per branch use"), and the QR / barcode makers ("have qr code generator and barcode generator icon").
// The made codes are read back with the app's own barcode reader (ZXING=<zxing-library min.js>, copied next to the test page as zxing-test.js).
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); } catch {} });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(10000);
  const U = 'http://localhost:8765/phone-test.html';
  const setBiz = (biz) => d.evaluate(async (biz) => { const db = await window.claude.use('db'); const p = window.__store.get('store/profile') || {}; await db.doc('store/profile').set({ ...p, bizType: biz }); }, biz);
  const home = async () => { await d.goto(U + '#home'); await d.waitForTimeout(1300); return d.locator('nav.apps').innerText(); };
  await d.goto(U + '#home'); await d.waitForTimeout(2500);
  let t = await home();
  T(/QR maker/.test(t) && /Barcode maker/.test(t) && !/Bookings/.test(t), 'sari-sari Home: QR maker and Barcode maker, no Bookings', t.replace(/\n/g, ' | '));
  await setBiz('svc-travel'); t = await home();
  T(/Bookings/.test(t) && /Tour packages/.test(t) && /QR maker/.test(t), 'travel Home: Bookings, Tour packages, QR and barcode makers', t.replace(/\n/g, ' | '));
  // booking → collect deposit (30%) in the POS
  await d.goto(U + '#home-bookings'); await d.waitForTimeout(800); await d.click('#bkNew'); await d.waitForTimeout(400);
  await d.fill('#bkPkgName', 'Island tour 3D2N'); await d.fill('#bkDate', new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10)); await d.fill('#bkTotal', '10000');
  await d.click('#bkSave'); await d.waitForTimeout(900);
  let v = await d.locator('#bkView').innerText();
  T(/Island tour 3D2N/.test(v) && /Inquiry/.test(v) && /in 5 days/.test(v), 'booking listed: Inquiry, in 5 days', v.slice(0, 300));
  await d.locator('#bkView button', { hasText: '✅ Book' }).first().click(); await d.waitForTimeout(700);
  await d.locator('#bkView button', { hasText: 'Collect deposit' }).first().click(); await d.waitForTimeout(1200);
  T(/Charge ₱\s?3,000/.test(await d.locator('body').innerText()), 'Collect deposit: 30% (₱3,000) in the POS');
  await d.goto(U + '#home-bookings'); await d.waitForTimeout(800); v = await d.locator('#bkView').innerText();
  T(/Collect balance/.test(v) && /Balance ₱\s?7,000/.test(v), 'then the balance ₱7,000 is left to collect', v.slice(0, 400));
  // special icons switches
  await d.goto(U + '#home-settings'); await d.waitForTimeout(1200);
  const sp = await d.locator('#specialIcons').innerText();
  T(/Bookings/.test(sp) && /Tour packages/.test(sp) && /Agent commissions/.test(sp) && /Deposit when booking/.test(sp), 'Store settings: travel special icons + deposit %', sp.replace(/\n/g, ' | '));
  await d.locator('#specialIcons input[data-tile="qrmake"]').uncheck(); await d.waitForTimeout(700);
  t = await home(); T(!/QR maker/.test(t) && /Barcode maker/.test(t), 'QR maker switched off → off Home (nothing deleted)');
  await d.goto(U + '#home-settings'); await d.waitForTimeout(1000); await d.locator('#specialIcons input[data-tile="qrmake"]').check(); await d.waitForTimeout(700);
  t = await home(); T(/QR maker/.test(t), 'switched on again → back on Home');
  // makers + read back with the app's barcode reader
  await d.addScriptTag({ url: 'http://localhost:8765/zxing-test.js' }).catch(() => {});
  const readBack = () => d.evaluate(() => { try { const c = document.getElementById('codeCanvas'); const Z = window.ZXing; const src = new Z.HTMLCanvasElementLuminanceSource(c);
    const r = new Z.MultiFormatReader(); const hints = new Map(); hints.set(Z.DecodeHintType.TRY_HARDER, true); r.setHints(hints); return r.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(src))).getText(); } catch (e) { return 'ERR ' + e; } });
  await d.goto(U + '#home-barmake'); await d.waitForTimeout(900); await d.addScriptTag({ url: 'http://localhost:8765/zxing-test.js' });
  await d.fill('#codeText', '480000000001'); await d.waitForTimeout(300);
  T(/EAN-13 · 4800000000019/.test(await d.locator('#codeInfo').innerText()), 'EAN-13 with the check digit added', await d.locator('#codeInfo').innerText());
  T(await readBack() === '4800000000019', 'EAN-13 read back by the barcode reader', await readBack());
  await d.fill('#codeText', 'KELSON-123 ab'); await d.waitForTimeout(300);
  T(/Code 128/.test(await d.locator('#codeInfo').innerText()) && await readBack() === 'KELSON-123 ab', 'Code 128 read back', await readBack());
  T(await d.locator('#codeSave').isVisible(), 'Save picture button');
  await d.goto(U + '#home-qrmake'); await d.waitForTimeout(900); await d.addScriptTag({ url: 'http://localhost:8765/zxing-test.js' });
  await d.fill('#codeText', 'https://example.com/shop'); await d.waitForTimeout(300);
  T(await readBack() === 'https://example.com/shop', 'QR read back', await readBack());
  // store code for a product without a barcode (saved only on tap)
  await d.goto(U + '#home-barmake'); await d.waitForTimeout(900);
  const noBc = await d.evaluate(() => { const o = [...document.querySelectorAll('#codeProd option')].find((x) => /no barcode/.test(x.textContent)); return o ? o.value : ''; });
  if (noBc) { await d.selectOption('#codeProd', noBc); await d.waitForTimeout(300); await d.click('#codeMakeStore'); await d.waitForTimeout(300);
    const code = (await d.locator('#codeInfo').innerText()).match(/2\d{12}/)?.[0];
    T(!!code, 'store code made (starts with 2)', await d.locator('#codeInfo').innerText());
    await d.click('#codeSaveProd'); await d.waitForTimeout(800);
    T(await d.evaluate(({ id, code }) => (window.__store.get('products/' + id)?.barcodes || [])[0] === code, { id: noBc, code }), 'Save puts the code on the product'); }
  else T(true, 'every product already has a barcode (store code not tried)');
  await setBiz('retail');
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();

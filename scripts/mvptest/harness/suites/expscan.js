// 📷 Expenses → Scan receipt / bill (owner, 2026-12-24: "Add scanner here"): the photo is read on the phone only (offline, nothing sent),
// and the amount, kind and name fill the Add expense form for the owner to check and save.
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const IMG = path.join(process.argv[2] || '.', 'exp-bill.png');
  const pg = await b.newPage({ viewport: { width: 900, height: 1000 } });
  await pg.setContent(`<body style="font:22px Arial;margin:40px;color:#222"><b style="font-size:30px">LUZON ELECTRIC COMPANY</b><br>Billing Invoice No. 99887766
    <h1>Your electric bill</h1>Customer Account Number 1122334455<br>Due Date 15 Dec 2026<br><br>Please Pay<br><b style="font-size:40px">₱3,456.78</b>
    <p>Generation 2,100.00<br>Transmission 300.25<br>Distribution 600.40<br>Government Taxes 456.13<br><b>Total Amount Due ₱3,456.78</b></p></body>`);
  await pg.screenshot({ path: IMG }); await pg.close();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-scanai-ok', '1');
    window.__OCR_CDN = location.origin + '/cdn/npm'; window.__OCR_TIMEOUT = 180000; });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(20000);
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  await p.evaluate(() => { window.__sent = 0; const use = window.claude.use; window.claude.use = async (n) => (n === 'sample' ? Object.assign(async () => { window.__sent++; return { text: '' }; }, { json: async () => { window.__sent++; return {}; }, limits: async () => ({ images: true }) }) : use(n)); });
  await p.evaluate(() => { location.hash = '#home-expenses'; }); await p.waitForSelector('#expScan');
  T(/Scan receipt \/ bill/.test(await p.innerText('#expScan')) && await p.locator('#expScanPick').count() === 1, 'Add expense has 📷 Scan receipt / bill and From the gallery');
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#expScanPick')]); await fc.setFiles(IMG);
  await p.waitForSelector('#expScanNote', { timeout: 200000 });
  const note = await p.innerText('#expScanNote'), amt = await p.inputValue('#expAmt'), nm = await p.inputValue('#expNote');
  T(amt === '3456.78', 'the amount is filled in from the photo', amt);
  T(/Read on this phone \(offline, \d+\.\d s\)/.test(note) && /Check it before saving/.test(note), 'it says it was read on this phone, offline, with the time, and to check before saving', note);
  T(await p.evaluate(() => window.__sent) === 0, 'nothing is sent online');
  T(await p.evaluate(() => [...window.__store.keys()].filter((k) => k.startsWith('expenses/')).length) === 0, 'nothing is saved until the owner taps Save');
  console.log('name filled:', JSON.stringify(nm));
  T(!errs.length, 'no page errors', errs.join(' | '));
  await b.close(); console.log(fails ? `FAILED ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0); })();

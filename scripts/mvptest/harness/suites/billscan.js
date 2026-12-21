// Bills Scan reads like a person: the company's name (a well-known biller gets its everyday name), the account number,
// the amount due and the due date, with the phone's own reader (offline, no AI) on a made-up bill photo drawn here, and
// with KELSON AI on the phone (faked through the real bridge). Scanning a bill again updates the saved one (same account).
// Needs the reader files at ./ocr and ./cdn/npm (as in rcpt.js). BILL_IMG=<photo> reads that photo instead (kept private).
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const BRIDGE = fs.readFileSync(path.join(process.env.ROOT || path.join(__dirname, '../../../..'), 'scripts/offline-edition/ai-bridge.js'), 'utf8');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const DIR = process.argv[2] || '.';
  // a made-up two-column bill (no real company, person or account), photographed slightly soft
  let IMG = process.env.BILL_IMG;
  if (!IMG) { IMG = path.join(DIR, 'fake-bill.png'); const pg = await b.newPage({ viewport: { width: 900, height: 1300 } });
    await pg.setContent(`<body style="font:22px Arial;margin:40px;color:#222"><div style="display:flex;justify-content:space-between"><div>JUAN D. CRUZ<br>12 SAMPLE ST<br>BRGY. HALIMBAWA</div>
      <div style="text-align:right"><b style="font-size:30px">LUZON ELECTRIC COMPANY</b><br>Billing Invoice No. 99887766</div></div>
      <h1 style="margin:40px 0 10px">Your electric bill</h1><div style="display:flex;gap:60px"><div>Billing Period<br><b>01 Nov 2026 to 30 Nov 2026</b><br><br>Bill Date<br><b>30 Nov 2026</b><br><br>Date of Next Meter Reading<br><b>31 Dec 2026</b></div>
      <div style="background:#dfeff7;padding:20px;width:420px">Customer Account Number (CAN) &nbsp; Due Date<br><b style="font-size:28px">1122334455 &nbsp; 15 Dec 2026</b><br><br>Please Pay<br><b style="font-size:40px">₱3,456.78</b></div></div>
      <p style="margin-top:40px">Generation 2,100.00<br>Transmission 300.25<br>Distribution 600.40<br>Government Taxes 456.13<br><b>Total Amount Due ₱3,456.78</b></p>
      <p style="margin-top:40px">Payment Instruction &nbsp;&nbsp; Customer Account No. (CAN) 1122334455 &nbsp; Please Pay ₱3,456.78</p></body>`);
    await pg.screenshot({ path: IMG }); await pg.close(); }
  const want = process.env.BILL_IMG ? null : { name: 'Luzon Electric Company', acct: '1122334455', amt: '3456.78', due: '2026-12-15' };
  const open = async (ai) => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript((ai) => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-scanai', 'off'); window.__OCR_CDN = location.origin + '/cdn/npm'; window.__OCR_TIMEOUT = 180000;
      if (ai) window.KelsonAI = { status: () => JSON.stringify({ capable: true, state: 'ready', size: 1, got: 0, total: 1, ramGB: 8, err: '' }),
        generate: (id) => { setTimeout(() => window.__kwAIev('done', id, '{"biller": "MANILA ELECTRIC COMPANY", "account": "04-1026-8576", "amount": 7208.35, "due": "2026-12-10", "category": "power"}'), 50); return 'queued'; },
        stop() {}, download: () => 'started', cancel() {}, remove() {} }; }, ai);
    if (ai) await ctx.addInitScript({ content: BRIDGE });
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); return p; };
  const scan = async (p) => { await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(1500); await p.locator('.app', { hasText: 'Scanner' }).click(); await p.waitForSelector('#scBill');
    const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 8000 }).catch(() => null), p.click('#scBill')]); if (fc) await fc.setFiles(IMG);
    const t0 = Date.now(); await p.waitForSelector('#bScanNote', { timeout: 240000 }).catch(() => {}); return Date.now() - t0; };
  const val = (p, s) => p.inputValue(s).catch(() => '');

  // 1) the phone's own reader, offline, no AI
  let p = await open(false); const ms = await scan(p);
  const got = { name: await val(p, '#bName'), acct: await val(p, '#bAcct'), amt: await val(p, '#bAmt'), due: await val(p, '#bDue'), cat: await val(p, '#bCat'), note: await p.textContent('#bScanNote').catch(() => '') };
  console.log('read in ' + ms + ' ms: ' + JSON.stringify(got));
  if (want) {
    T(got.name === want.name, 'offline: company name read from the bill', got.name);
    T(got.acct === want.acct, 'offline: account number (CAN) read', got.acct);
    T(got.amt === want.amt, 'offline: amount due read', got.amt);
    T(got.due === want.due, 'offline: due date read (not the bill date or the next reading)', got.due);
    T(got.cat === 'power', 'offline: electricity', got.cat);
    T(/Read by the phone's reader \(offline\)/.test(got.note), 'offline: says the phone read it, check before saving', got.note);
    await p.locator('#dlg button.primary', { hasText: 'Add bill' }).click(); await p.waitForTimeout(1200);
    T(/Luzon Electric Company/.test(await p.textContent('.view')) && /Acct 1122334455/.test(await p.textContent('.view')), 'saved after Add bill, shown in Bills with its account no.');
    // the same bill again → same account → update the saved one, no twin
    await scan(p);
    T(/will be updated/.test(await p.textContent('#bScanNote').catch(() => '')) && await p.locator('#dlg button.primary', { hasText: 'Update bill' }).count() === 1, 'same account again: offers to update the saved bill');
    await p.locator('#dlg button.primary', { hasText: 'Update bill' }).click(); await p.waitForTimeout(1200);
    T((await p.textContent('.view')).split('Luzon Electric Company').length - 1 === 1, 'still one bill after the second scan');
  } else T(!!(got.name && got.amt), 'private photo: name and amount read', JSON.stringify(got));
  await p.context().close();

  // 2) KELSON AI on the phone: a long official name becomes the everyday one; the account keeps digits only
  p = await open(true); await scan(p);
  T(await val(p, '#bName') === 'Meralco', 'KELSON AI: "Manila Electric Company" shown as Meralco', await val(p, '#bName'));
  T(await val(p, '#bAcct') === '0410268576', 'KELSON AI: account number, digits only', await val(p, '#bAcct'));
  T(await val(p, '#bAmt') === '7208.35' && await val(p, '#bDue') === '2026-12-10', 'KELSON AI: amount and due date');
  await p.context().close();
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? fails + ' FAILED · errors: ' + (errs.length || 'none') : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})();

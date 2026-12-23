// 🧾 Transaction report (owner, 2026-12-24): Reports → every sale as a plain-text receipt to copy onto the owner's own receipt, a summary
// (gross, discounts, senior/PWD, net, by payment, voided), search by txn no. / item / amount / date, Today open, week / month / year
// behind the owner PIN, per-day (month) or per-month (year) rows, and a text + CSV download. No credit customer names in it.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 400))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-autospeak', '0'); localStorage.setItem('kw-zvoice', '0'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(15000);
  const U = 'http://localhost:8765/phone-test.html';
  await d.goto(U + '#reports'); await d.waitForTimeout(3000);
  T(await d.locator('#txnCard').count() === 1, 'Reports has the Transaction report card');
  await d.evaluate(async () => { const db = await window.claude.use('db'); const at = (daysAgo, h) => { const t = new Date(); t.setDate(t.getDate() - daysAgo); t.setHours(h, 5, 0, 0); return t.toISOString(); };
    await db.doc('customers/txc1').set({ name: 'Secret Customer Name', balance: 0 });
    await db.doc('sales/tx1').set({ at: at(0, 9), method: 'cash', subtotal: 13000, total: 13000, discount: 0, lines: [{ productId: 'p1', name: 'Txn Softdrink 1L', qty: 2, price: 6500, cost: 5000 }] });
    await db.doc('sales/tx2').set({ at: at(0, 10), method: 'credit', customerId: 'txc1', subtotal: 2000, total: 2000, discount: 0, lines: [{ name: 'Txn Kape 3in1', qty: 2, price: 1000 }] });
    await db.doc('sales/tx3').set({ at: at(0, 11), method: 'cash', subtotal: 10000, total: 8000, discount: 2000, discountInfo: { type: 'senior', name: 'Lolo Test', idNo: 'SC-0001', mode: 'goods', medDisc: 2000, medVat: 0 }, lines: [{ name: 'Txn Gamot', qty: 1, price: 10000 }] });
    await db.doc('sales/tx4').set({ at: at(0, 12), method: 'gcash', ref: 'R123', subtotal: 5000, total: 5000, discount: 0, voided: true, voidReason: 'wrong item', lines: [{ name: 'Txn Bigas', qty: 1, price: 5000 }] });
    const mo = new Date(); const old = new Date(mo.getFullYear(), 0, 2, 8).toISOString();
    await db.doc('sales/tx5').set({ at: old, method: 'cash', subtotal: 3000, total: 3000, discount: 0, lines: [{ name: 'Txn Old Item', qty: 3, price: 1000 }] }); });
  await d.goto(U + '#home'); await d.waitForTimeout(400); await d.goto(U + '#reports'); await d.waitForTimeout(2000);
  const card = await d.locator('#txnCard').innerText();
  const items = await d.locator('#txnCard .txItem').count();
  T(items === 4, 'Today: 4 transactions shown (the voided one marked)', items + ' ' + card.slice(0, 300));
  T(/Gross sales\s+₱250\.00/.test(card) && /Net sales\s+₱230\.00/.test(card) && /Senior Citizen \/ PWD\s+-₱20\.00/.test(card) && /Voided\s+1 · ₱50\.00/.test(card), 'summary: gross, discounts, senior/PWD, net, voided', card.slice(0, 700));
  T(/Txn \d{8}-00\d/.test(card) && /2 x Txn Softdrink 1L\s+₱130\.00/.test(card) && /@ ₱65\.00/.test(card) && /TOTAL\s+₱130\.00/.test(card), 'each sale is a text receipt: txn no., lines, price each, total', card.slice(0, 900));
  T(/Senior Citizen discount\s+-₱20\.00/.test(card) && /ID SC-0001/.test(card), 'senior discount and ID on its receipt');
  T(/VOIDED: wrong item/.test(card), 'voided sale is marked with its reason');
  T(!/Secret Customer Name/.test(card) && /Credit \(pay later\)/.test(card), 'credit sale shows "Credit (pay later)", never the customer name');
  T(!/\bBIR\b|\btax\b/i.test(card), 'no mention of any government office or tax in the report');
  T(!/Txn Old Item/.test(card), 'Today does not show older sales');
  await d.locator('#txnCard .txCopy').first().click(); await d.waitForTimeout(300);
  const clip = await d.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  T(/^.+\nTxn \d{8}-\d{3}\n/.test(clip) && /TOTAL/.test(clip), 'Copy puts that one receipt as plain text on the clipboard', clip.slice(0, 200));
  await d.fill('#txSearch', 'softdrink'); await d.waitForTimeout(900);
  T(await d.locator('#txnCard .txItem').count() === 1, 'search by item finds that sale only');
  await d.fill('#txSearch', '80.00'); await d.waitForTimeout(900);
  T(await d.locator('#txnCard .txItem').count() === 1 && /Txn Gamot/.test(await d.locator('#txnCard .txItem').innerText()), 'search by amount');
  const no = await d.evaluate(() => { const x = window.__store?.get ? null : null; return null; });
  await d.fill('#txSearch', ''); await d.waitForTimeout(900);
  const txno = (await d.locator('#txnCard .txItem').last().getAttribute('data-tx'));
  await d.fill('#txSearch', txno); await d.waitForTimeout(900);
  T(await d.locator('#txnCard .txItem').count() === 1, 'search by txn no. ' + txno);
  await d.fill('#txSearch', ''); await d.waitForTimeout(900);
  // longer periods need the owner PIN
  await d.locator('#tx-year').click(); await d.waitForTimeout(600);
  const gated = await d.locator('#dlg[open]').count();
  T(gated === 1 || (await d.locator('#tx-year[aria-pressed="true"]').count()) === 0, 'This year asks for the owner PIN first');
  if (await d.locator('#repSetPin').count()) { await d.click('#repSetPin'); await d.waitForTimeout(500); await d.fill('#newPin', '2580'); await d.fill('#newPin2', '2580'); await d.locator('#dlg button', { hasText: /Save|I-save/ }).first().click(); await d.waitForTimeout(1200); }
  if (!(await d.locator('#tx-year[aria-pressed="true"]').count())) { if (await d.locator('#dlg[open]').count()) await d.keyboard.press('Escape'); await d.waitForTimeout(300); await d.locator('#tx-year').click(); await d.waitForTimeout(700); }
  if (await d.locator('#lockPin').count()) { await d.fill('#lockPin', '2580'); await d.locator('#dlg').getByRole('button', { name: 'Unlock' }).click(); await d.waitForTimeout(900); }
  const yr = await d.locator('#txnCard').innerText();
  const opened = (await d.locator('#tx-year[aria-pressed="true"]').count()) === 1;
  T(opened && /Txn Old Item/.test(yr) && /Month\s+Txns/i.test(yr), 'This year (after the PIN): older sales too, with monthly rows', yr.slice(0, 500));
  // download
  const dl = await d.evaluate(async () => { let got = null; const orig = window.claude.use; window.claude.use = async (n) => n === 'downloads' ? { save: async (o) => { got = o; } } : orig(n); document.getElementById('txDlCsv').click(); await new Promise((r) => setTimeout(r, 400)); const c = got; got = null; document.getElementById('txDlTxt').click(); await new Promise((r) => setTimeout(r, 400)); window.claude.use = orig; return [c, got]; });
  T(dl[0] && /\.csv$/.test(dl[0].filename) && /Txn no\.,Date,Time,Item/.test(dl[0].data) && /Txn Old Item/.test(dl[0].data), 'Download CSV: one row per item with txn no., date, time', JSON.stringify(dl[0] || {}).slice(0, 200));
  T(dl[1] && /\.txt$/.test(dl[1].filename) && /Sales summary/.test(dl[1].data) && /TOTAL/.test(dl[1].data), 'Download (text): summary and every receipt', JSON.stringify(dl[1] || {}).slice(0, 200));
  // Indonesia: follows the store's country (Rp, "Omzet"; no Philippine senior/PWD lines)
  await d.evaluate(async () => { const db = await window.claude.use('db'); const r = await db.doc('store/profile').get(); await db.doc('store/profile').set({ ...(r.exists ? r.data() : {}), country: 'ID' }); });
  await d.goto(U + '#home'); await d.waitForTimeout(400); await d.goto(U + '#reports'); await d.waitForTimeout(2000);
  const idc = await d.locator('#txnCard').innerText();
  T(/Omzet \(penjualan kotor\)/.test(idc) && /Rp/.test(idc) && !/Senior Citizen \/ PWD/.test(idc), 'Indonesian store: Rp and "Omzet", no Philippine senior/PWD line', idc.slice(0, 400));
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

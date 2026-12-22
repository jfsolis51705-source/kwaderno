// Forecast engine: demand 2 weeks ahead (pending list, built 2026-12-21). Reports → "Next 2 weeks (forecast)": expected units and
// sales, a bar per day, products that will run out (day + suggested order), and how far off it was on the store's own last 2 weeks
// (vs the plain average). Worked out on the phone; the store's own last 2 weeks pick the way (steady / trend / average).
// Here: 6 weeks of made-up sales for two products — one sells ~5-6 a day with only 10 left, one sells more on weekends with plenty left.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-autospeak', '0'); localStorage.setItem('kw-zvoice', '0'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(15000);
  const U = 'http://localhost:8765/phone-test.html';
  await d.goto(U + '#reports'); await d.waitForTimeout(3000);
  T(await d.locator('#fcCard').count() === 1, 'Reports has the "Next 2 weeks (forecast)" card');
  const real = await d.evaluate(async () => {
    const db = await window.claude.use('db'); let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const pois = (l) => { let L = Math.exp(-l), k = 0, p = 1; do { k++; p *= rnd(); } while (p > L); return k - 1; };
    await db.doc('products/fc1').set({ name: 'Forecast Kape 3in1', category: 'Coffee', price: 1000, cost: 800, unit: 'pc', reorder: 2 });
    await db.doc('products/fc2').set({ name: 'Forecast Softdrink 1L', category: 'Drinks', price: 6500, cost: 5500, unit: 'pc', reorder: 2 });
    await db.doc('moves/fcm1').set({ productId: 'fc1', kind: 'stock_in', qty: 400, at: new Date(Date.now() - 50 * 864e5).toISOString() });
    await db.doc('moves/fcm2').set({ productId: 'fc2', kind: 'stock_in', qty: 900, at: new Date(Date.now() - 50 * 864e5).toISOString() });
    let sold1 = 0, last30 = 0;
    for (let i = 42; i >= 1; i--) { const t = new Date(); t.setHours(12, 0, 0, 0); t.setDate(t.getDate() - i); const we = t.getDay() === 0 || t.getDay() === 6;
      const q1 = pois(6), q2 = pois(we ? 6 : 2); sold1 += q1; if (i <= 30) last30 += q1; const lines = [];
      if (q1) lines.push({ productId: 'fc1', name: 'Forecast Kape 3in1', qty: q1, price: 1000, cost: 800 });
      if (q2) lines.push({ productId: 'fc2', name: 'Forecast Softdrink 1L', qty: q2, price: 6500, cost: 5500 });
      if (lines.length) { const total = lines.reduce((a, l) => a + l.qty * l.price, 0); await db.doc('sales/fcs' + i).set({ at: t.toISOString(), method: 'cash', total, subtotal: total, discount: 0, voided: false, lines }); } }
    await db.doc('moves/fcm3').set({ productId: 'fc1', kind: 'adjust', qty: -(400 - sold1 - 10), at: new Date().toISOString(), reason: 'count' }); // 10 left
    return last30 / 30 * 14;
  });
  await d.goto(U + '#home'); await d.waitForTimeout(500); await d.goto(U + '#reports'); await d.waitForTimeout(2500);
  const card = await d.locator('#fcCard').innerText();
  T(await d.locator('#fcBars > div').count() === 14, 'a bar for each of the next 14 days', card);
  T(/Expected to sell/.test(card) && /pcs/.test(card) && /Expected sales/.test(card), 'expected units and sales for 2 weeks');
  const cells = await d.locator('#fcTable tbody tr').filter({ hasText: 'Forecast Kape' }).locator('td').allInnerTexts(), row = cells.join(' | ').replace(/\n/g, ' / ');
  const m = (cells[1] || '').match(/~(\d+)/), order = (cells[3] || '').match(/\+(\d+)/);
  T(m && Math.abs(+m[1] - real) <= real * 0.15, `Kape: 2-week forecast close to its real pace (${Math.round(real)})`, row);
  T(/Runs out/.test(row), '…with the day it runs out under its name', row);
  T(order && +order[1] >= 60, '…only 10 left: runs out within days, suggested order covers 2 weeks', row);
  T(!(await d.locator('#fcTable tr', { hasText: 'Forecast Softdrink' }).count()), 'Softdrink has plenty: not in the order list');
  T(/Checked on your last 2 weeks: off by \d+% \(simple average: \d+%\)/.test(card), 'says how far off it was on the store\'s own last 2 weeks', card);
  await d.click('#fcOrderBtn'); await d.waitForSelector('#fcOrderTxt'); const om = await d.inputValue('#fcOrderTxt');
  T(/^Order for /.test(om) && /• \d+ pc Forecast Kape 3in1/.test(om) && /Estimated cost: ₱/.test(om) && !/Softdrink/.test(om), 'supplier order message lists what runs out, with amounts and cost', om);
  T(await d.locator('#fcCopy').count() === 1 && await d.locator('#dlg a:has-text("SMS")').count() === 1, 'order message can be copied or sent by SMS (nothing sent by itself)');
  await d.keyboard.press('Escape');
  T(!errs.length, 'no page errors', errs.join(' / '));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();

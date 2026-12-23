// 📋 Sales plan in the chat (owner's screenshots 2026-12-23: "I need sales" only got the bare numbers; wanted "prediction or sales
// recommendations and business tips … using historical data … better plan and strategy"). Made-up history: 6 weeks of sales for a fast
// seller with only 10 left, a weekend drink, and a product that never sells. Worked out on the phone; nothing is sent.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 400))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-autospeak', '0'); localStorage.setItem('kw-zvoice', '0'); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(20000);
  const U = 'http://localhost:8765/phone-test.html';
  await p.goto(U + '#home'); await p.waitForTimeout(2500);
  await p.evaluate(async () => {
    const db = await window.claude.use('db'); let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const pois = (l) => { let L = Math.exp(-l), k = 0, q = 1; do { k++; q *= rnd(); } while (q > L); return k - 1; };
    await db.doc('products/sp1').set({ name: 'Plan Kape 3in1', category: 'Coffee', price: 1000, cost: 800, unit: 'pc', reorder: 2 });
    await db.doc('products/sp2').set({ name: 'Plan Softdrink 1L', category: 'Drinks', price: 6500, cost: 5500, unit: 'pc', reorder: 2 });
    await db.doc('products/sp3').set({ name: 'Plan Dusty Sardines', category: 'Canned', price: 2500, cost: 2000, unit: 'pc', reorder: 2 });
    for (const [id, q] of [['sp1', 400], ['sp2', 900], ['sp3', 30]]) await db.doc('moves/spm' + id).set({ productId: id, kind: 'stock_in', qty: q, at: new Date(Date.now() - 50 * 864e5).toISOString() });
    let sold1 = 0;
    for (let i = 42; i >= 1; i--) { const t = new Date(); t.setHours(17, 20, 0, 0); t.setDate(t.getDate() - i); const we = t.getDay() === 0 || t.getDay() === 6;
      const q1 = pois(6), q2 = pois(we ? 6 : 2); sold1 += q1; const lines = [];
      if (q1) lines.push({ productId: 'sp1', name: 'Plan Kape 3in1', qty: q1, price: 1000, cost: 800 });
      if (q2) lines.push({ productId: 'sp2', name: 'Plan Softdrink 1L', qty: q2, price: 6500, cost: 5500 });
      if (lines.length) { const total = lines.reduce((a, l) => a + l.qty * l.price, 0); await db.doc('sales/sps' + i).set({ at: t.toISOString(), method: 'cash', total, subtotal: total, discount: 0, voided: false, lines }); } }
    for (const [k, c, d, sup] of [['a', 5500, 50, 'Supplier A'], ['b', 5800, 25, 'Supplier A'], ['c', 6100, 3, 'Supplier B']]) await db.doc('moves/spc' + k).set({ productId: 'sp2', kind: 'stock_in', qty: 12, cost: c, supplier: sup, at: new Date(Date.now() - d * 864e5).toISOString() });
    await db.doc('moves/spm4').set({ productId: 'sp1', kind: 'adjust', qty: -(400 - sold1 - 10), at: new Date().toISOString(), reason: 'count' });
  });
  await p.goto(U + '#reports'); await p.waitForTimeout(1500); await p.goto(U + '#home'); await p.waitForTimeout(2000);
  await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
  if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
  await p.waitForTimeout(1500);
  const ask = async (q) => { const n0 = await p.locator('#zChat .zmsg:not(.ztyping)').count(); await p.fill('#zIn', q); await p.press('#zIn', 'Enter');
    await p.waitForFunction((n) => document.querySelectorAll('#zChat .zmsg:not(.ztyping)').length >= n + 2 && !document.querySelector('#zChat .ztyping'), n0, { timeout: 20000 });
    return (await p.locator('#zChat .zmsg.zfrom').last().innerText()).trim(); };
  let r = await ask('I need sales');
  T(/Where you are/.test(r) && /Last 7 days/.test(r), '"I need sales" → where the store stands (numbers)', r);
  T(/Next 7 days \(forecast\)/.test(r) && /About ₱|About PHP|About P/.test(r) && /Strongest day/.test(r), 'a 7-day forecast in money and the strongest day', r);
  T(/Your plan this week/.test(r) && /Plan Kape 3in1 \+\d+/.test(r), 'the plan says to order the fast seller that will run out, with an amount', r);
  T(/Plan Dusty Sardines/.test(r) && /no sales in 14 days/.test(r), 'the plan names the product that is not selling and how to move it', r);
  T(/Most buyers come 5pm–6pm/.test(r), 'the busiest hour from the store\'s own sales', r);
  T(/Business tips/.test(r) && /estimate from your own sales/.test(r), 'business tips + "an estimate, you decide"', r);
  console.log('--- reply ---\n' + r + '\n---');
  r = await ask('sad'); r = await ask('Need sales');
  T(/I understand\. Let's turn this into a plan/.test(r) && /Your plan this week/.test(r), 'after "sad", "Need sales" gets a kind lead and the same plan', r.slice(0, 200));
  r = await ask('sales plan'); T(/Your plan this week/.test(r), '"sales plan" → the plan', r.slice(0, 150));
  r = await ask('how do we grow sales?'); T(/(from your own sales|sales history)/.test(r) && /Your plan this week/.test(r) && /Business tips/.test(r), '"how do we grow sales?" → the plan from history with the tips', r.slice(0, 200));
  // days, weeks, months, years (owner 2026-12-23: "Days weeks months yrs data to answer")
  r = await ask('best sellers'); r = await ask('Yesterday?'); T(/Best sellers yesterday \(/.test(r) && !/last 30 days/.test(r), '"Yesterday?" after best sellers → yesterday\'s own list', r.slice(0, 200));
  r = await ask('2 days ago?'); T(/Best sellers 2 days ago \(/.test(r) && /Total:/.test(r), '"2 days ago?" → that day\'s best sellers, not a tip', r.slice(0, 200));
  r = await ask('last month?'); T(/needs the owner PIN/.test(r), 'a month needs the owner PIN, like Reports', r.slice(0, 200));
  const pr = await p.evaluate(() => ['last week', '3 months ago', 'this year', 'last 6 months', 'nakaraang buwan', 'tahun lalu', '2 weeks ago', 'kamakalawa', 'past 2 years', 'dalawang araw na ang nakaraan'].map((q) => [q, window.__kwPeriod(q)]));
  const okP = (i, u, n, roll) => pr[i][1] && pr[i][1].u === u && pr[i][1].n === n && !!pr[i][1].roll === !!roll;
  T(okP(0, 'w', 1) && okP(1, 'm', 3) && okP(2, 'y', 0) && okP(3, 'm', 6, true) && okP(4, 'm', 1) && okP(5, 'y', 1) && okP(6, 'w', 2) && okP(7, 'd', 2) && okP(8, 'y', 2, true) && okP(9, 'd', 2), 'periods read in EN / TL / ID: weeks, months, years, rolling windows', JSON.stringify(pr.map(([q, r]) => [q, r && r.u + r.n + (r.roll ? 'r' : '')])));
  const lw = pr[0][1], ty = pr[2][1]; T(new Date(lw.a).getDay() === 1 && (new Date(lw.b) - new Date(lw.a)) === 7 * 864e5 && new Date(ty.a).getMonth() === 0 && new Date(ty.a).getDate() === 1, 'last week = Monday to Monday; this year starts Jan 1', JSON.stringify([lw, ty]));
  r = await ask('sales last week'); T(/report last week .* needs the owner PIN/.test(r), '"sales last week" without the owner PIN → asks for it (like Reports)', r.slice(0, 200));
  // price movement (owner 2026-12-23: "product price movement history … over price or cheap to buy")
  r = await ask('price history of Plan Softdrink 1L');
  T(/Price movement: Plan Softdrink 1L/.test(r) && /₱55\.00/.test(r) && /₱61\.00 ▲5%/.test(r) && /Supplier B/.test(r), 'price history lists each buy with the change and the supplier', r);
  T(/HIGH now/.test(r) && /margin is shrinking/.test(r) && /Cheapest supplier/.test(r), 'verdict: high now, margin shrinking, cheapest supplier', r);
  console.log('--- price ---\n' + r + '\n---');
  r = await ask('price movement'); T(/HIGH now/.test(r) && /Plan Softdrink 1L/.test(r), '"price movement" with no product → the products whose cost moved most', r.slice(0, 300));
  r = await ask('sales today'); T(!/Your plan this week/.test(r), '"sales today" still gets just the numbers', r.slice(0, 150));
  // barcodes first (owner 2026-12-23: "It's must promote barcode")
  r = await ask('Paano mag add ng stocks'); T(/BARCODE/.test(r) && /Stock in/.test(r) && /I-scan ang barcode/.test(r), '"Paano mag add ng stocks" → the barcode way first (Tagalog)', r.slice(0, 200));
  r = await ask('Using barcode?'); T(/BARCODES|barcode/i.test(r) && /Scan barcodes/.test(r), '"Using barcode?" → the barcode steps', r.slice(0, 200));
  r = await ask('how do I sell with a barcode?'); T(/Sell with barcodes/.test(r) && /POS/.test(r), 'selling with a barcode → POS scan steps', r.slice(0, 200));
  r = await ask('Your funny'); T(/Haha|Hehe/.test(r) && !/don't know/.test(r), '"Your funny" → a person\'s reply, not "I don\'t know"', r.slice(0, 150));
  T(!errs.length, 'no page errors', errs.join(' | '));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0); })();

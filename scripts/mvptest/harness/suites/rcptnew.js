// Receipt Scan → stock-in: lines not yet linked to a product get smart recognition ("Already in your inventory?"),
// then New stock (just the selling price; GS1 barcode + photo, or a reminder to take one) or Additional stock (added to a
// product the store has). Total cost does the math (qty × cost, lines still to decide, check against the receipt's total),
// and the confirmed stock-in shows in Reports. KELSON AI on the phone is faked through the real bridge.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const BRIDGE = fs.readFileSync(path.join(process.env.ROOT || path.join(__dirname, '../../../..'), 'scripts/offline-edition/ai-bridge.js'), 'utf8');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const DIR = process.argv[2] || '.', IMG = path.join(DIR, 'fake-receipt.png');
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-stockalert3', '1'); localStorage.setItem('kw-reminders3', '1'); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-scanai', 'off'); window.__aiAsked = [];
    const receipt = { supplier: 'Test Wholesale', ref: 'INV-88', total: 516, lines: [
      { description: '555 Tuna Adobo 155g', qty: 12, unitCost: 25.5, amount: 306 },
      { description: 'ArgCrndBf150', name: null, qty: 6, unitCost: null, amount: 180 },
      { description: 'Mystery Snack XL', name: null, qty: 3, unitCost: 10, amount: 30 }] };
    window.KelsonAI = { status: () => JSON.stringify({ capable: true, state: 'ready', size: 3398849280, got: 0, total: 3398849280, ramGB: 8, err: '' }),
      generate: (id, image, system, user) => { window.__aiAsked.push({ image: !!image, system, user });
        const out = image && /supplier receipt/.test(user) ? JSON.stringify(receipt) : /receipt line to a store's product list/.test(system) ? '1' : 'ok';
        setTimeout(() => window.__kwAIev('done', id, out), 50); return 'queued'; },
      stop() {}, download: () => 'started', cancel() {}, remove() {} }; });
  await ctx.addInitScript({ content: BRIDGE });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.route(/openfoodfacts|openbeautyfacts|openproductsfacts/, (r) => r.fulfill({ status: 404, body: '{}' }));
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  await p.locator('.app', { hasText: 'Scanner' }).click(); await p.waitForSelector('#scReceipt');
  const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 8000 }).catch(() => null), p.click('#scReceipt')]); if (fc) await fc.setFiles(IMG);
  // fast first: the phone's basic reader (seconds); KELSON AI on the phone only when asked, or when the basic reader read nothing
  await p.waitForFunction(() => /Read on your phone \(offline|Read by KELSON AI on this phone/.test(document.querySelector('.view')?.textContent || ''), null, { timeout: 120000 }).catch(() => {});
  const fast = /Read on your phone \(offline/.test(await p.textContent('.view'));
  T(fast ? await p.isVisible('#siMore') && /\(\d+(\.\d)? s\)/.test(await p.textContent('.view')) : true, 'basic reader first, with its seconds and a "Read again with KELSON AI" button', fast ? 'fast' : 'basic read nothing, KELSON AI used');
  if (fast) { T(!(await p.evaluate(() => window.__aiAsked.some((a) => a.image))), 'KELSON AI is not started before the person asks'); await p.click('#siMore'); }
  await p.waitForFunction(() => /Read by KELSON AI on this phone/.test(document.querySelector('.view')?.textContent || ''), null, { timeout: 20000 }).catch(() => {});
  T(!(await p.isVisible('#siMore')), 'KELSON AI\'s reading replaces the basic one (no duplicate lines)');
  await p.waitForTimeout(1500);
  const v = await p.textContent('.view');
  T(/1 matched/.test(v) && /ArgCrndBf150/.test(v) && /Mystery Snack XL/.test(v), 'receipt read: 1 matched, 2 lines to decide', v.slice(0, 300));
  T(!/Skip/.test(v), 'no Skip button');
  T(await p.locator('[id^=umPrice-]').count() === 2 && await p.locator('[id^=umMore-]').count() === 0, 'a line not in the products is new stock: the selling price is asked at once, no "Additional stock" button');
  // the math
  const txt = async (s) => (await p.textContent(s).catch(() => '')) || '';
  T(/306\.00/.test(await txt('#siTotal')), 'Total cost = 12 × 25.50 = 306.00', await txt('#siTotal'));
  T(/1 line\(s\) · 12 pcs = ₱306\.00/.test(await txt('#siMath')), 'math line: lines · pcs = amount', await txt('#siMath'));
  T(/2 receipt line\(s\) still to decide: ₱210\.00/.test(await txt('#siWait')) && /₱516\.00/.test(await txt('#siWait')), 'lines still to decide are counted: 180 (amount ÷ qty = 30.00 each) + 30 = 210 → 516', await txt('#siWait'));
  T(/Receipt total: ₱516\.00 · ✓ matches/.test(await txt('#siCheck')), 'checked against the receipt\'s printed total', await txt('#siCheck'));
  T(/= ₱306\.00/.test(await txt('#sia-p002')), 'each line shows qty × cost', await txt('#sia-p002'));
  // smart recognition: the shorthand line is found in the inventory
  const argRow = p.locator('[id^=um-]', { hasText: 'ArgCrndBf150' });
  const inv = argRow.locator('[id^=umInv-]');
  T(await inv.count() === 1 && /Argentina Corned Beef 150g/.test(await inv.textContent()), 'smart match: "ArgCrndBf150" → Argentina Corned Beef 150g', await inv.textContent().catch(() => 'no suggestions'));
  T(!/Argentina Meat Loaf/.test(await inv.textContent().catch(() => '')), 'smart match: a different product of the same brand is not offered first');
  const myRow = p.locator('[id^=um-]', { hasText: 'Mystery Snack XL' });
  T(await myRow.locator('[id^=umInv-]').count() === 0, 'no false inventory match for an unknown product');
  // Additional stock: tap the suggestion, then add
  await inv.locator('.zchip').first().click(); await p.waitForTimeout(300);
  T(await p.locator('[id^=umProd-]').count() === 1, 'tapping the suggestion opens Additional stock with the product picked');
  const sel = await p.locator('[id^=umProd-]').inputValue(); T(sel === 'p015', 'the picker has Argentina Corned Beef selected', sel);
  await p.locator('[id^=umMoreAdd-]').click(); await p.waitForTimeout(500);
  T(/180\.00/.test(await txt('#sia-p015')) && /486\.00/.test(await txt('#siTotal')), 'Additional stock: 6 × 30.00 added, total 486.00', (await txt('#sia-p015')) + ' / ' + (await txt('#siTotal')));
  // New stock: just the selling price
  await p.waitForTimeout(1500);
  await p.locator('[id^=umPrice-]').fill('15'); await p.locator('[id^=umAdd-]').click();
  await p.waitForSelector('#siAdded', { timeout: 10000 }).catch(() => {}); await p.waitForTimeout(2500);
  T(/Mystery Snack XL/.test(await txt('#siAdded')), 'New stock: product added with only the selling price', await txt('#siAdded'));
  T(await p.locator('[id^=adPhoto-]').count() === 1, 'no photo found → reminder button to take one');
  T(/516\.00/.test(await txt('#siTotal')) && /✓ matches/.test(await txt('#siCheck')) && !(await p.locator('#siWait').count()), 'all lines decided: 516.00 matches the receipt', (await txt('#siTotal')) + ' / ' + (await txt('#siCheck')));
  // confirm → Reports
  await p.locator('button', { hasText: 'Confirm stock-in' }).click(); await p.waitForTimeout(2000);
  await p.goto('http://localhost:8765/phone-test.html#reports'); await p.waitForTimeout(2000);
  T(/516\.00/.test(await txt('#repInTot')), 'Reports: stock-in total cost 516.00', await txt('#repInTot'));
  T((await txt('#repNewRc')).trim() === '1', 'Reports: 1 new product from receipts', await txt('#repNewRc'));
  T(/Test Wholesale/.test(await txt('#repStockIn')), 'Reports: by supplier');
  T(errs.length === 0, 'no page errors', errs.join(' | '));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();

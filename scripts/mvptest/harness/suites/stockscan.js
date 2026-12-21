// Stock-in by barcode: each scan is +1 pc on the delivery line; type the barcode; − / + to change pcs; unknown code → new product with the count.
const { chromium } = require('playwright');
(async () => { let fails = 0; const errors = [];
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 412, height: 860 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-layout', 'phone'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errors.push(e.message)); d.setDefaultTimeout(15000);
  await d.goto('http://localhost:8765/phone-test.html#products'); await d.waitForTimeout(800);
  const { pid, name } = await d.evaluate(async () => { const db = await window.claude.use('db'); const [k, v] = [...window.__store.entries()].find(([k, v]) => /^products\/[^/]+$/.test(k) && !v.archived);
    await db.doc(k).set({ ...v, barcodes: ['4800016644290'] }); return { pid: k.split('/')[1], name: v.name }; });
  await d.goto('http://localhost:8765/phone-test.html#products-stockin'); await d.waitForSelector('#siScan');
  check('Stock-in has a "Scan barcodes" button and a type-the-barcode box', /each scan \+1 pc/.test(await d.locator('#siScan').innerText()) && await d.locator('#siCode').count() === 1);
  const qty = () => d.locator('#siq-' + pid).inputValue().catch(() => '');
  // a Bluetooth/USB scanner types fast and presses Enter, with no box in focus
  const hid = async (code) => { await d.evaluate(() => document.activeElement?.blur()); await d.keyboard.type(code, { delay: 5 }); await d.keyboard.press('Enter'); await d.waitForTimeout(150); };
  await hid('4800016644290');
  check('1 scan = 1 pc', (await qty()) === '1', await qty());
  await hid('4800016644290');
  check('2 scans = 2 pcs (same line, not a new one)', (await qty()) === '2' && (await d.locator('[id^="siq-"]').count()) === 1, await qty());
  for (let i = 0; i < 8; i++) await hid('4800016644290');
  check('10 scans = 10 pcs', (await qty()) === '10', await qty());
  await d.fill('#siCode', '4800016644290'); await d.press('#siCode', 'Enter'); await d.waitForTimeout(150);
  check('typed barcode adds 1 more', (await qty()) === '11', await qty());
  await d.click('#sip-' + pid); check('+ button adds 1', (await qty()) === '12', await qty());
  await d.click('#sim-' + pid); await d.click('#sim-' + pid); check('− button takes 1 away', (await qty()) === '10', await qty());
  await d.fill('#siq-' + pid, '24'); check('pcs can be typed by hand', (await qty()) === '24', await qty());
  // an unknown barcode, scanned 3 times
  await d.fill('#siCode', '4806502170014'); await d.click('#siCodeAdd');
  await d.locator('#unknownCode').waitFor();
  check('an unknown barcode asks which product (or a new one)', /not in your products yet/.test(await d.locator('#dlg').innerText()));
  await d.getByRole('button', { name: '+ Add as a new product' }).click();
  await d.waitForSelector('#pf-open');
  check('a new product from Stock-in goes onto this delivery, barcode filled in', (await d.locator('#pf-code').inputValue()) === '4806502170014' && /New product for this stock-in/.test(await d.locator('h1').innerText()), await d.locator('h1').innerText());
  // the old line is still on the delivery
  await d.getByRole('button', { name: '‹ Stock in' }).click(); await d.waitForSelector('#siScan');
  check('the delivery keeps its lines', (await qty()) === '24', await qty());
  check('nothing saved before Confirm', await d.evaluate(() => ![...window.__store.keys()].some((k) => k.startsWith('moves/') && window.__store.get(k).kind === 'stock_in')));
  // edit, delete, cancel
  await d.click('#sie-' + pid); await d.fill('#seQty', '30'); await d.fill('#seCost', '18.50'); await d.click('#seSave');
  check('Edit changes pcs and cost', (await qty()) === '30' && (await d.locator('#sic-' + pid).inputValue()) === '18.50', await qty());
  await d.click('#sid-' + pid);
  check('Delete removes the line', (await d.locator('#siq-' + pid).count()) === 0);
  await hid('4800016644290'); await hid('4800016644290');
  await d.click('#siCancel'); await d.click('#siCancelYes'); await d.waitForTimeout(200);
  await d.goto('http://localhost:8765/phone-test.html#products-stockin'); await d.waitForSelector('#siScan');
  check('Cancel clears the whole stock-in', (await d.locator('[id^="siq-"]').count()) === 0);
  // Add product: "How many (pcs)" with − / + / +10, saved as the opening stock
  await d.goto('http://localhost:8765/phone-test.html#products-new'); await d.waitForSelector('#pf-open');
  check('Add product asks "How many" (e.g. 10 pcs) with − / +', /How many do you have now\? \(e\.g\. 10 pcs\)/.test(await d.locator('form').innerText()));
  await d.click('#pf-open-10'); await d.click('#pf-open-p'); await d.click('#pf-open-m');
  check('+10, +1, −1 = 10', (await d.inputValue('#pf-open')) === '10', await d.inputValue('#pf-open'));
  await d.fill('#pf-name', 'Test Soap 60g'); await d.fill('#pf-price', '25'); await d.fill('#pf-cost', '20');
  await d.getByRole('button', { name: 'Add product', exact: true }).click(); await d.waitForTimeout(600);
  const open = await d.evaluate(() => { const k = [...window.__store.entries()].find(([k, v]) => /^products\//.test(k) && v.name === 'Test Soap 60g'); if (!k) return null; const id = k[0].split('/')[1]; return [...window.__store.values()].filter((m) => m.productId === id && m.kind === 'opening').map((m) => m.qty); });
  check('saved with 10 pcs in stock', JSON.stringify(open) === '[10]', JSON.stringify(open));
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'} · errors: ${errors.length ? [...new Set(errors)].join('; ') : 'none'}`); await b.close(); })();

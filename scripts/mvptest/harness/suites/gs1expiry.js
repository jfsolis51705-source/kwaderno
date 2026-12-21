// "Read expiry and batch from GS1 DataMatrix / GS1-128 codes" (pending list, built 2026-12-21): a GS1 code carries the product code
// (01), expiry (17) or best-before (15) and batch (10). It is read on the phone (no internet): in POS it sells the product, elsewhere it opens
// Track expiry already filled in (no photos needed). Here a USB/Bluetooth scanner is simulated (fast typing + Enter). Demo store loaded.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { sessionStorage.setItem('kw-device-test', '1'); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-dockmin', '0'); localStorage.setItem('kw-storelock', '0'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(15000);
  const U = 'http://localhost:8765/phone-test.html';
  await d.goto(U + '#home-settings'); await d.waitForTimeout(5000);
  await d.locator('#demoLoad').click(); await d.waitForSelector('#demoGo');
  if (await d.locator('#demoOwnerPin').count()) { await d.fill('#demoOwnerPin', '2580'); await d.fill('#demoOwnerPin2', '2580'); }
  await d.click('#demoGo'); await d.waitForFunction(() => !document.getElementById('dlg').open, null, { timeout: 60000 }); await d.waitForTimeout(1500);
  const unlock = async () => { if (await d.locator('#lockPin').count()) { await d.fill('#lockPin', '2580'); await d.locator('#dlg').getByRole('button', { name: 'Unlock' }).click(); await d.waitForTimeout(600); } };
  const scan = async (code) => { await d.evaluate(() => document.activeElement?.blur()); await d.keyboard.type(code, { delay: 5 }); await d.keyboard.press('Enter'); await d.waitForTimeout(900); };
  // 555 Tuna Mechado 155g, barcode 0748485700045 → GTIN-14 00748485700045
  await d.goto(U + '#products'); await d.waitForTimeout(1500); await unlock();
  await scan('0100748485700045' + '17270331' + '10AB12');
  T(await d.locator('#exCodeRead').count() === 1 && /2027-03-31 · batch AB12/.test(await d.locator('#exCodeRead').innerText()), 'GS1-128 (01)(17)(10): Track expiry opens with the date and batch read from the code',
    await d.locator('#dlg').innerText().catch(() => 'no dialog'));
  T(await d.locator('#exProd').inputValue() !== '' && await d.locator('#exBatch').inputValue() === 'AB12' && await d.locator('#exDate').inputValue() === '2027-03-31', '…product, date and batch are filled in, to check');
  await d.locator('#dlg').getByRole('button', { name: 'Save expiry' }).click(); await d.waitForTimeout(1200);
  T(/Tuna Mechado[\s\S]*batch AB12/.test(await d.locator('body').innerText()), 'saved without photos: the expiry list shows the batch');
  // typed with brackets, day 00 = last day of the month, best before (15)
  await d.goto(U + '#products'); await d.waitForTimeout(800);
  await scan('(01)00748485700045(15)270200(10)LOT9');
  T(await d.locator('#exDate').inputValue() === '2027-02-28' && await d.locator('#exBatch').inputValue() === 'LOT9', 'bracket form, best before, day 00 → 2027-02-28', await d.locator('#exDate').inputValue().catch(() => ''));
  await d.keyboard.press('Escape'); await d.waitForTimeout(300);
  // a wrong check digit is not taken as a GS1 code
  await d.goto(U + '#products'); await d.waitForTimeout(800);
  await scan('0100748485700046' + '17270331');
  T(await d.locator('#exCodeRead').count() === 0, 'bad check digit: no expiry is filled in from it');
  await d.keyboard.press('Escape'); await d.waitForTimeout(300);
  // in the POS the same code just sells the product
  await d.goto(U + '#sell'); await d.waitForTimeout(1500); await unlock();
  await scan('0100748485700045' + '17270331' + '10AB12');
  T(await d.locator('#exCodeRead').count() === 0 && /Tuna Mechado/.test(await d.locator('body').innerText()), 'POS: the GS1 code adds the product to the sale');
  T(!errs.length, 'no page errors', errs.join(' / '));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();

// Shelf photos screen (owner, 2026-12-25: "The agreement must be in the settings"; "Just make it take photo or upload and get results"):
// Take photo / Upload run the Shelf Scan reader and land on its results; the agreement is shown from Settings, no checkbox here.
const { chromium } = require('playwright'); const SP = process.argv[2];
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-tour-after', '1'); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(20000);
  await p.goto('http://localhost:8765/phone-test.html#home-shelf'); await p.waitForTimeout(3000);
  T(await p.locator('#shelfGo').count() === 1, 'Take photo / Upload card on the Shelf photos screen');
  T(await p.locator('#shelfConsent').count() === 0 && await p.locator('#shelfAgree').count() === 1, 'no consent checkbox here; the agreement is shown from Settings', await p.locator('#shelfAgree').innerText().catch(() => ''));
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.locator('#shelfGoPick').click()]);
  await fc.setFiles(SP + '/fake-receipt.png'); await p.waitForTimeout(4000);
  const url = p.url(), shown = await p.locator('#ssReading, #ssErr, #ssList, #ssNone').count();
  T(/shelfscan/.test(url) && shown >= 1, 'an upload goes to Shelf Scan and reads (or says why)', url + ' ' + (await p.locator('.view').first().innerText()).slice(0, 200));
  const txt = await p.evaluate(() => window.__kwShelfText([{ name: 'Argentina Corned Beef 150g', count: 12, facings: 4 }, { name: 'Ligo Sardines', fixed: 'Ligo Sardines Red 155g', count: NaN, facings: 6 }]));
  T(/Argentina Corned Beef 150g  12 pcs\n/.test(txt) && /Ligo Sardines Red 155g  6 pcs/.test(txt) && /Estimated total: ~18 pcs/.test(txt), 'shelf results as text (fixed names, pieces, total)', txt);
  // the owner's shelf (2026-12-25): 4 shelves, top to bottom, as a table
  const rows = await p.evaluate(() => { const B = (x, y) => [[x, y, 0.1, 0.18]];
    const it = [['Ligo Sardines', 0.3, 0.62], ['CDO Karne Norte', 0.1, 0.12], ['Century Tuna', 0.8, 0.38], ['Club Mix', 0.4, 0.86], ['Argentina Corned Beef', 0.25, 0.14], ['555 Tuna Adobo', 0.3, 0.37], ['Mega Sardines', 0.5, 0.63], ['Emperador Light', 0.55, 0.87], ['Unboxed item', 0, 0]]
      .map(([name, x, y]) => ({ name, count: 3, boxes: y ? B(x, y) : [] }));
    return { r: window.__kwShelfRows(it), t: window.__kwShelfText(it) }; });
  T(rows.r.rows.length === 4 && rows.r.rows[0].join() === 'CDO Karne Norte,Argentina Corned Beef' && rows.r.rows[3].join() === 'Club Mix,Emperador Light' && rows.r.rest.join() === 'Unboxed item' && rows.r.total === 27, 'shelf by shelf, top to bottom', JSON.stringify(rows.r));
  T(/^Shelf · Products\n\nCDO Karne Norte  3 pcs\nArgentina Corned Beef  3 pcs\n555 Tuna Adobo  3 pcs\nCentury Tuna  3 pcs\n/.test(rows.t) && /\nUnboxed item  3 pcs\n\nEstimated total: ~27 pcs$/.test(rows.t), 'text copy = the owner\'s sample: one product a line with its pieces, shelf by shelf, estimated total', rows.t);
  await p.goto('http://localhost:8765/phone-test.html#home-shelf'); await p.waitForTimeout(2500);
  if (await p.locator('#shelfAgreeOn').count()) { await p.locator('#shelfAgreeOn').click(); await p.waitForTimeout(1500); }
  T(/Agreed in Settings/.test(await p.locator('#shelfAgree').innerText()), 'the agreement can be turned on here (same Settings switch) and then shows as agreed');
  // "Choose photos and send" in the phone app (local assets stand-in) or without the agreement: reads here, never opens Settings
  await p.evaluate(() => { window.__kwOwnDevice = true; });
  const send = p.locator('button', { hasText: 'Choose photos and send' });
  if (await send.count()) { const [fc2] = await Promise.all([p.waitForEvent('filechooser'), send.first().click()]); await fc2.setFiles(SP + '/fake-receipt.png'); await p.waitForTimeout(3000); }
  T(/shelfscan/.test(p.url()) && !/settings/.test(p.url()), 'Choose photos and send reads the photo in the app (not Settings)', p.url());
  // the owner's sample picture: one numbered box per group "N ~count", ESTIMATE banner, list below; a group's own count and the shelf tag price
  const pic = await p.evaluate(async () => { const c = document.createElement('canvas'); c.width = 600; c.height = 800; const g = c.getContext('2d'); g.fillStyle = '#777'; g.fillRect(0, 0, 600, 800);
    const url = await new Promise((r) => c.toBlob((b) => r(URL.createObjectURL(b)), 'image/png'));
    const items = [{ name: 'Argentina Corned Beef', count: 9, facings: 9, boxes: [[0.1, 0.1, 0.1, 0.2], [0.5, 0.1, 0.1, 0.2]], bc: [3, 6], price: 45, p: {} }, { name: 'Ligo Sardines', count: 8, facings: 8, boxes: [[0.2, 0.6, 0.2, 0.2]], bc: [8] }];
    const d = await window.__kwShelfPicture({ url, items }); const im = new Image(); await new Promise((r) => { im.onload = r; im.src = d; }); return { ok: /^data:image\/jpeg/.test(d), w: im.width, h: im.height }; });
  T(pic.ok && pic.w === 600 && pic.h > 800, 'Picture with counts: a JPEG of the shelf with the banner and the list below', JSON.stringify(pic));
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); await b.close(); })();

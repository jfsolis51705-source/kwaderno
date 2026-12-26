// SKU universe from Philippine GS1 barcodes (owner, 2026-12-24: "build sku universe using philippine gs1 add to super admin sync to kelson
// app and desktop and terminal"; "store phones can read offline … add offline expiration date every sku").
// Super Admin: the base list shows (+N from the Philippine GS1 list), GS1 check digit and country, checking a base row makes it the
// Super Admin's own synced item, Delete hides a base row for all stores, 📋 Paste a list checks barcodes and shelf life.
// Store phone: Track expiry shows the product's typical shelf life and an estimate, also with no internet.
// Needs the app's gs1/ folder beside the test pages (cp -r demo/gs1 scripts/mvptest/harness/gs1).
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = [];
  const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ean = (d12) => { const s = d12.split('').reverse().reduce((a, x, i) => a + Number(x) * (i % 2 === 0 ? 3 : 1), 0); return d12 + ((10 - (s % 10)) % 10); };
  // ----- Super Admin -----
  const c2 = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await c2.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-layout', 'desktop'); });
  const d = await c2.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.on('dialog', (x) => x.accept());
  await d.goto('http://localhost:8765/lock-test.html#admin-skus'); await d.waitForTimeout(800);
  // POS look (owner, 2026-12-25): tiles with pictures and a category rail; a tap opens the editor
  T(await d.locator('#skuTiles .skuTile').count() > 0 && await d.locator('#skuCats button').count() > 1, 'SKU universe shows product tiles and a category rail like the POS', await d.locator('#skuTiles .skuTile').count());
  await d.locator('#skuTiles .skuTile').first().click(); await d.waitForTimeout(300);
  T(await d.locator('#dlgBody .skuOk').count() === 1, 'tapping a tile opens its check / edit box'); await d.keyboard.press('Escape');
  T(await d.locator('#skuPos #skuCats .skuRail').count() > 1 && !(await d.locator('#skuPos').innerText()).match(/Scan/), 'POS look: category rail on the left with counts, no scanner');
  T(/GS1 \d{8,14}/.test(await d.locator('#skuTiles .skuTile').first().innerText()), 'tiles show the details (size, GS1 barcode, shelf life)', await d.locator('#skuTiles .skuTile').first().innerText());
  T(await d.locator('#skuTiles .skuTile img').count() > 0, 'GS1 products show their pack photo from the base list');
  // 🖼 Photos + fingerprints for all GS1: barcode lookups saved apart (network/gs1ph-<k>), shown on the tiles
  await d.evaluate(() => { window.__kwPhotoApi = { gap: 0, getJson: async (u) => { const c = (u.match(/product\/(\d+)\.json/) || [])[1]; return c ? { status: 1, product: { code: c, image_front_url: 'https://images.openfoodfacts.org/images/products/t/' + c + '.jpg' } } : { status: 0 }; }, getBlob: async () => { throw new Error('offline'); } }; });
  await d.locator('#skuGs1Photos').click(); await d.waitForTimeout(3000); if (await d.locator('#skuGs1Photos', { hasText: 'Stop' }).count()) { await d.locator('#skuGs1Photos').click(); await d.waitForTimeout(1500); }
  const gp = await d.evaluate(() => { let n = 0; for (let k = 0; k < 40; k++) n += Object.keys(window.__store.get('network/gs1ph-' + k)?.items || {}).length; return n; });
  T(gp > 0, 'Photos for all GS1: found photos are saved for every phone (apart from the checked list), stoppable', gp);
  await d.locator('#skuListBtn').click(); await d.waitForTimeout(300); await d.reload(); await d.waitForTimeout(1000);
  await d.waitForFunction(() => /from the Philippine GS1 list/.test(document.getElementById('skuBaseCount')?.innerText || ''), null, { timeout: 15000 }).catch(() => {});
  const baseTxt = await d.innerText('#skuBaseCount').catch(() => '');
  const baseN = Number((baseTxt.match(/\+ (\d+)/) || [])[1] || 0);
  T(baseN > 3000, 'the Philippine GS1 base list shows in the SKU universe', baseTxt);
  await d.fill('#skuSearch', '4800249013719'); await d.waitForTimeout(600);
  const row = d.locator('#skuList .skuRow').first(), rowTxt = await row.innerText().catch(() => '');
  T(/PH GS1/.test(rowTxt) && /GS1 · Philippines/.test(rowTxt) && /typical/.test(rowTxt), 'a base row: 📦 PH GS1, check digit OK · Philippines, typical shelf life', rowTxt);
  T(await row.locator('input').nth(5).inputValue() !== '', 'the base row has a shelf life', await row.locator('input').nth(5).inputValue());
  await row.locator('input').nth(5).fill('5m'); await row.locator('.skuOk').click(); await d.waitForTimeout(800);
  const net = await d.evaluate(() => JSON.parse(JSON.stringify(window.__store.get('network/skus') || {})));
  const mine = (net.items || []).find((x) => x.code === '4800249013719');
  T(mine && mine.ok && mine.life === 152 && !mine.base && !mine.lifeTyp, 'checking a base row saves it as the Super Admin\'s own item (synced to stores)', JSON.stringify(mine));
  await d.fill('#skuSearch', '4800249013719'); await d.waitForTimeout(600);
  T(await d.locator('#skuList .skuRow').count() === 1, 'the checked item replaces the base row (no double)', await d.locator('#skuList .skuRow').count());
  // a wrong barcode is flagged
  const r1 = d.locator('#skuList .skuRow').first(); await r1.locator('input').nth(4).fill('4800249013718'); await r1.locator('.skuOk').click(); await d.waitForTimeout(800);
  T(/1 barcode problem/.test(await d.innerText('#skuBadCode')), 'a wrong check digit is counted as a barcode problem', await d.innerText('#skuBadCode'));
  // hide a base row
  await d.fill('#skuSearch', ''); await d.waitForTimeout(300); await d.fill('#skuSearch', '4806502725290'); await d.waitForTimeout(600);
  if (await d.locator('#skuList .skuRow').count()) { await d.locator('#skuList .skuRow').first().locator('.skuDel').click(); await d.waitForTimeout(800); }
  const net2 = await d.evaluate(() => window.__store.get('network/skus'));
  T((net2.hide || []).includes('4806502725290') && await d.locator('#skuList .skuRow').count() === 0, 'Delete on a base row hides it for all stores', JSON.stringify(net2.hide));
  // paste a list
  const good = ean('480999900001'), bad = good.slice(0, 12) + ((Number(good[12]) + 1) % 10);
  await d.fill('#skuSearch', ''); await d.click('#skuPaste'); await d.waitForSelector('#skuPasteText');
  await d.fill('#skuPasteText', `Brand, Product, Variant, Size, Barcode, Shelf life, Category\nTestbrand, Corned Beef, , 150g, ${good}, 3y, Canned goods\nOtherbrand, Sardines, Spicy, 155g, ${bad}, 24m, Canned goods`);
  await d.waitForTimeout(300); const note = await d.innerText('#skuPasteNote');
  T(/2 new/.test(note) && /1 barcode\(s\) not saved/.test(note), 'paste: 2 new products, the wrong barcode is not saved', note);
  await d.click('#skuPasteSave'); await d.waitForTimeout(800);
  const net3 = await d.evaluate(() => window.__store.get('network/skus'));
  const tb = (net3.items || []).find((x) => x.brand === 'Testbrand'), ob = (net3.items || []).find((x) => x.brand === 'Otherbrand');
  T(tb && tb.code === good && tb.life === 1095 && !tb.ok && ob && ob.code === '' && ob.life === 730, 'pasted: barcode, shelf life (3y, 24m) and "to check"', JSON.stringify([tb, ob]));
  // a copy of what stores add (with "Help KELSON learn"): shows in 📥, Add puts it in the universe "to check"
  const thumb = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==';
  const code2 = ean('480777700003');
  await d.evaluate(() => localStorage.setItem('kw-admin-skuauto', 'off')); // the hand way first; the automatic way is checked below
  await d.evaluate(async ([th, c]) => { const db = await window.claude.use('db');
    await db.doc('stores/zzadd1').set({ name: 'Test store A', country: 'PH', share: { learn: true }, items: [{ name: 'Bagong Tinapay Ube 10s', bc: c, cat: 'Snacks', size: '10 pcs', stock: 12, s30: 30, ph: th }] });
    await db.doc('stores/zzadd2').set({ name: 'Test store B', country: 'PH', share: { learn: true }, items: [{ name: 'Bagong Tinapay Ube 10s', bc: c, cat: 'Snacks', stock: 5, s30: 8 }] }); }, [thumb, code2]);
  await d.goto('http://localhost:8765/lock-test.html#admin-skus'); await d.waitForTimeout(1500);
  const fr = await d.locator('#skuFromStores .skuFromRow', { hasText: 'Bagong Tinapay Ube' }).first().innerText().catch(() => '');
  T(/2 store\(s\)/.test(fr) && /17 in stock/.test(fr) && /GS1/.test(fr) && await d.locator('#skuFromStores .skuFromRow img').count() > 0, 'a product stores added shows for the Super Admin with stores, stock and picture', fr);
  await d.locator('#skuFromStores .skuFromRow', { hasText: 'Bagong Tinapay Ube' }).first().locator('.skuFromAdd').click(); await d.waitForTimeout(800);
  const net4 = await d.evaluate(() => window.__store.get('network/skus')); const nb = (net4.items || []).find((x) => x.code === code2);
  T(nb && !nb.ok && nb.ph && nb.size === '10 pcs' && nb.from === 'stores', 'Add puts it in the SKU universe "to check" with its picture', JSON.stringify(nb).slice(0, 200));
  T(!/Bagong Tinapay Ube/.test(await d.innerText('#skuFromStores')), 'once added it leaves the 📥 list');
  // automatic (owner, 2026-12-25): a new store product goes in by itself, "to check", with a photo from the open product database by its GS1 code
  const code3 = ean('480777700010');
  await d.evaluate(async (c) => { window.__kwPhotoApi = { gap: 0, getJson: async (u) => u.includes(c) ? { status: 1, product: { code: c, product_name: 'Choco Wafer', brands: 'Testbrand', image_front_url: 'https://images.openfoodfacts.org/images/products/test/front.jpg' } } : { status: 0, products: [] }, getBlob: async () => { throw new Error('offline'); } };
    const db = await window.claude.use('db'); await db.doc('stores/zzadd3').set({ name: 'Test store C', country: 'PH', share: { learn: true }, items: [{ name: 'Testbrand Choco Wafer 30g', bc: c, cat: 'Snacks', stock: 7 }] });
    localStorage.setItem('kw-admin-skuauto', 'on'); }, code3);
  await d.goto('http://localhost:8765/lock-test.html#admin'); await d.waitForTimeout(400); await d.goto('http://localhost:8765/lock-test.html#admin-skus'); await d.waitForTimeout(3500);
  const net5 = await d.evaluate(() => window.__store.get('network/skus')); const na = (net5.items || []).find((x) => x.code === code3);
  T(na && !na.ok && na.from === 'stores' && /^https:\/\/images\.openfoodfacts\.org\//.test(na.ph || '') && na.phSrc === 'Open Food Facts', 'a new store product goes in by itself ("to check") with a photo from the internet by its GS1 code', JSON.stringify(na).slice(0, 260));
  await c2.close();
  // ----- store phone: Track expiry, offline -----
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); });
  let p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  const openExpiry = async () => {
    await p.goto('http://localhost:8765/phone-test.html#products'); await p.waitForTimeout(1500);
    await p.locator('.view .list li').first().click(); await p.waitForTimeout(800);
    await p.locator('button', { hasText: /^Track expiry$/ }).first().click(); await p.waitForSelector('#exProd');
    await p.waitForSelector('#exLife', { timeout: 15000 }).catch(() => {}); };
  await openExpiry();
  const life = await p.innerText('#exLife').catch(() => '');
  T(/usually lasts about/.test(life) && /printed on the pack is the real one/.test(life), 'Track expiry shows how long the product usually lasts', life);
  await p.evaluate(() => document.getElementById('exEstimate').click()); await p.waitForTimeout(300);
  const dt = await p.inputValue('#exDate');
  T(/^\d{4}-\d{2}-\d{2}$/.test(dt) && dt > new Date().toISOString().slice(0, 10), 'the estimate fills the date for the owner to check (not saved)', dt);
  // no internet for the list any more: a new visit still finds it on the phone (Cache Storage)
  let asked = 0; await ctx.route('**/gs1/**', (r) => { asked++; r.abort(); });
  const p2 = await ctx.newPage(); p2.on('pageerror', (e) => errs.push(e.message)); const p1 = p; p = p2; await p1.close();
  await openExpiry(); T(/usually lasts about/.test(await p.innerText('#exLife').catch(() => '')), 'offline: the shelf-life guide still shows (list kept on the phone)', 'network asks: ' + asked);
  await ctx.close();
  T(!errs.length, 'no page errors', errs.join(' | '));
  await b.close(); console.log(fails ? `FAILED ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();

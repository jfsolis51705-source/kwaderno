// Find by photo, Quick add, name box, Fill in (owner's videos, 2026-12-22; ideas only, our own look). Photos are compared on the
// phone (nothing sent); KELSON AI on the phone (faked through the real bridge) reads names off the packs, and only the owner saves them.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const BRIDGE = fs.readFileSync(path.join(process.env.ROOT || path.join(__dirname, '../../../..'), 'scripts/offline-edition/ai-bridge.js'), 'utf8');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-scanai', 'off'); window.__aiAsked = [];
    let n = 0; const answer = () => (n++ === 0 ? 'Kelso Choco Wafer 30g' : 'unknown');
    window.KelsonAI = { status: () => JSON.stringify({ capable: true, state: 'ready', size: 3398849280, got: 0, total: 3398849280, ramGB: 8, err: '' }),
      generate: (id, image, system, user) => { window.__aiAsked.push({ image: (image || '').slice(0, 30), user }); setTimeout(() => window.__kwAIev('done', id, answer()), 5); return 'queued'; },
      stop() {}, download: () => 'started', cancel() {}, remove() {} }; });
  await ctx.addInitScript({ content: BRIDGE });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  // made-up pack pictures: A, A again (moved, brighter, turned), B (a different pack)
  const pic = (kind) => p.evaluate((k) => { const c = document.createElement('canvas'); c.width = c.height = 600; const x = c.getContext('2d');
    x.fillStyle = '#ddd'; x.fillRect(0, 0, 600, 600); if (k === 'A2') { x.translate(25, -20); x.rotate(0.06); x.filter = 'brightness(1.15)'; }
    if (k.startsWith('A')) { x.fillStyle = '#d62828'; x.fillRect(120, 60, 360, 480); x.fillStyle = '#ffd60a'; x.fillRect(150, 200, 300, 120); x.fillStyle = '#003049'; x.font = 'bold 70px sans-serif'; x.fillText('TUNA', 190, 285); }
    else { x.fillStyle = '#2a9d8f'; x.beginPath(); x.arc(300, 300, 230, 0, 7); x.fill(); x.fillStyle = '#e9c46a'; x.fillRect(80, 260, 440, 80); x.fillStyle = '#264653'; x.fillRect(260, 60, 80, 480); }
    return c.toDataURL('image/jpeg', 0.85).split(',')[1]; }, kind).then((s) => ({ name: kind + '.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(s, 'base64') }));
  const A = await pic('A'), A2 = await pic('A2'), B = await pic('B');
  const upload = async (sel, file) => { const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.locator(sel).first().click()]); await fc.setFiles(file); };
  // 📸 Quick add
  await p.goto('http://localhost:8765/phone-test.html#products'); await p.waitForTimeout(1500);
  T(await p.locator('#qaBtn').count() === 1 && await p.locator('#bulkBtn').count() === 1, 'Products has 📸 Quick add and ✏️ Fill in');
  await p.locator('#qaBtn').click(); await p.waitForTimeout(500); T(await p.locator('#quickAdd').count() === 1, 'Quick add screen opens');
  await upload('#qaUpload', A); await p.waitForTimeout(1500);
  T(await p.locator('#dlg[open] #qaSame').count() === 0, 'a new pack is saved at once (no "already have it?")');
  T(/Added now: 1/.test(await p.locator('#quickAdd').innerText()), 'counted as added', await p.locator('#quickAdd').innerText());
  await upload('#qaUpload', A2); await p.waitForTimeout(1500);
  T(await p.locator('#dlg[open] #qaSame').count() === 1, 'the same pack again → "Already in your store?"');
  T(/No name yet 1/.test(await p.locator('#qaSame').innerText()), 'it shows the product it looks like', await p.locator('#qaSame').innerText().catch(() => ''));
  await p.locator('#qaSame button', { hasText: 'This one' }).first().click(); await p.waitForTimeout(800);
  T(/#products-p-/.test(p.url()), '"This one" opens that product, nothing doubled', p.url());
  await p.goto('http://localhost:8765/phone-test.html#products-quick'); await p.waitForTimeout(800);
  await upload('#qaUpload', B); await p.waitForTimeout(1500);
  T(await p.locator('#dlg[open] #qaSame').count() === 0, 'a different pack is not called the same', await p.locator('#qaSame').innerText().catch(() => ''));
  T(/Name them now \(2\)/.test(await p.locator('#qaDone').innerText()), 'Quick add offers "Name them now (2)"');
  // 🏷️ the pop-up box on Home (once per visit): KELSON AI reads the packs; only a guess until Save
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(1800);
  T(await p.locator('#dlg[open] #nameBox').count() === 1, 'Home pops up the name box');
  T(await p.locator('#nameBox .nb-name').count() === 2, 'it lists the 2 nameless products');
  await p.locator('#nbRead').click(); await p.waitForTimeout(1500);
  const vals = await p.locator('#nameBox .nb-name').evaluateAll((els) => els.map((e) => e.value));
  T(vals.includes('Kelso Choco Wafer 30g'), 'KELSON AI filled a name it read', JSON.stringify(vals));
  T(vals.filter((v) => !v).length === 1, '"unknown" leaves the box empty for the owner', JSON.stringify(vals));
  T(await p.evaluate(() => window.__aiAsked.length) === 2 && /This photo shows one product/.test(await p.evaluate(() => window.__aiAsked[0].user)), 'KELSON AI on the phone was asked once per photo');
  const iTuna = vals.indexOf('Kelso Choco Wafer 30g'), iOther = 1 - iTuna;
  await p.locator('#nameBox .nb-name').nth(iOther).fill('555 Tuna Adobo 155g');
  T(/already have a product with this name/.test(await p.locator('#nameBox .nb-ai').nth(iOther).innerText()), 'a name the store already has gets a warning');
  await p.locator('#nameBox .nb-name').nth(iOther).fill('');
  await p.locator('#nameBox .nb-price').nth(iTuna).fill('35');
  await p.locator('#nbSave').click(); await p.waitForTimeout(1000);
  T(await p.locator('#dlg[open]').count() === 0, 'Save closes the box');
  await p.goto('http://localhost:8765/phone-test.html#products'); await p.waitForTimeout(1200);
  const list = await p.locator('.view').innerText();
  T(/Kelso Choco Wafer 30g/.test(list), 'saved name shows in Products');
  T(/1 product need a name/.test(list), 'the unnamed one stays, with a banner', list.slice(0, 400));
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(1800);
  T(await p.locator('#dlg[open] #nameBox').count() === 0, 'the box pops up once per visit, not again');
  await p.goto('http://localhost:8765/phone-test.html#products'); await p.waitForTimeout(800);
  await p.locator('#nbOpen').click(); await p.waitForTimeout(400);
  T(await p.locator('#dlg[open] #nameBox .nb-name').count() === 1, 'the banner opens the box any time');
  await p.locator('#nbLater').click(); await p.waitForTimeout(300);
  // 📷 Find by photo in the POS
  await p.goto('http://localhost:8765/phone-test.html#sell'); await p.waitForTimeout(1500);
  T(await p.locator('.pfind').count() >= 1, 'POS shows 📷 Photo');
  await upload('.pfind:visible', A2); await p.waitForTimeout(1500);
  const first = await p.locator('#pfList .pf-pick').first().innerText().catch(() => '');
  T(/Kelso Choco Wafer/.test(first), 'the closest product comes first', first);
  await p.locator('#pfList .pf-pick').first().click(); await p.waitForTimeout(600);
  T(/1/.test(await p.locator('.cartchip, .paybar').first().innerText().catch(() => '')), 'tapping it adds it to the sale');
  // ₱0: asked once at the POS, never sold at ₱0 by mistake
  await upload('.pfind:visible', B); await p.waitForTimeout(1500);
  await p.locator('#pfList .pf-pick', { hasText: 'No name yet' }).first().click(); await p.waitForTimeout(500);
  T(await p.locator('#dlg[open] #zeroPrice').count() === 1, 'a product with no price asks "How much is it?"');
  await p.locator('#zpPrice').fill('12'); await p.locator('#zeroPrice button[type=submit]').click(); await p.waitForTimeout(800);
  T(/47/.test(await p.locator('.paybar').first().innerText().catch(() => '')), 'it is added at the typed price (₱35 + ₱12)', await p.locator('.paybar').first().innerText().catch(() => ''));
  // ✏️ Fill in
  await p.goto('http://localhost:8765/phone-test.html#products-bulk'); await p.waitForTimeout(1000);
  await p.locator('#bk-cost').click(); await p.waitForTimeout(400);
  const cin = p.locator('#bulkFill .bk-in[aria-label="Cost of Kelso Choco Wafer 30g"]'); await cin.fill('28'); await cin.press('Enter'); await p.waitForTimeout(800);
  const cinfo = await cin.evaluate((e) => e.closest('li').querySelector('.bk-info').textContent);
  T(/Profit ₱7\.00/.test(cinfo), 'cost saves and the profit shows at once', cinfo);
  T(await p.evaluate(() => document.activeElement?.classList.contains('bk-in') && !/Choco Wafer/.test(document.activeElement.getAttribute('aria-label'))), 'Enter moves to the next box');
  await p.locator('#bk-name').click(); await p.waitForTimeout(400);
  const nn = p.locator('#bulkFill .bk-in').first(); T((await nn.inputValue()) === '', 'Names: the nameless one comes first, empty');
  await nn.fill('Garlic'); await nn.press('Enter'); await p.waitForTimeout(800);
  await p.goto('http://localhost:8765/phone-test.html#products'); await p.waitForTimeout(1000);
  T(await p.locator('#nbOpen').count() === 0 && /Garlic/.test(await p.locator('.view').innerText()), 'every product has a name now');
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? 'SOME FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

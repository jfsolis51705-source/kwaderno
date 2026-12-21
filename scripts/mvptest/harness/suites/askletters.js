// ❌ Wrong → "What is this letter?": KELSON shows the letters it was least sure of (cut from the photo, on the phone), the owner
// answers, KELSON reads again with the answers and checks the receipt total. Only confirmed single letters are shared (counts),
// with "Help KELSON learn", for the Super Admin to approve; approved letters reach every phone. Reads offline (./ocr, ./cdn/npm).
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const BRIDGE = fs.readFileSync(path.join(process.env.ROOT || path.join(__dirname, '../../../..'), 'scripts/offline-edition/ai-bridge.js'), 'utf8');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const DIR = process.argv[2] || '.', NOTE = path.join(DIR, 'ask-note.png'), RCPT = path.join(DIR, 'ask-receipt.png');
  const pg = await b.newPage({ viewport: { width: 900, height: 420 } });
  await pg.setContent('<body style="font:44px Arial;margin:40px;color:#111;line-height:1.6">Utang 5 pcs<br>Sabon order 12</body>'); await pg.screenshot({ path: NOTE });
  await pg.setContent('<body style="font:30px Courier New,monospace;margin:30px;color:#111;line-height:1.7">TEST WHOLESALE<br>Tuna Adobo 155g 12 x 25.50 306.00<br>Corned Beef 150g 6 x 30.00 180.00<br>Mystery Snack 3 x 10.00 30.00<br>TOTAL 516.00</body>'); await pg.screenshot({ path: RCPT }); await pg.close();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-scanai', 'off'); localStorage.setItem('kw-learn', 'off');
    window.__OCR_CDN = location.origin + '/cdn/npm'; window.__OCR_TIMEOUT = 180000; window.__ASK_CONF = 101; // ask about every word: the test page is printed, so the reader is always sure
    const receipt = { supplier: 'Test Wholesale', ref: 'INV-9', total: 516, lines: [{ description: 'Tuna Adobo 155g', qty: 12, unitCost: 25.5, amount: 306 }, { description: 'Corned Beef 150g', qty: 6, unitCost: 3, amount: 18 }] };
    window.KelsonAI = { status: () => JSON.stringify({ capable: true, state: 'ready', size: 3398849280, got: 0, total: 3398849280, ramGB: 8, err: '' }),
      generate: (id, image, system, user) => { const out = image && /supplier receipt/.test(user) ? JSON.stringify(receipt) : '1'; setTimeout(() => window.__kwAIev('done', id, out), 50); return 'queued'; },
      stop() {}, download: () => 'started', cancel() {}, remove() {} }; });
  await ctx.addInitScript({ content: BRIDGE });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.route(/openfoodfacts|openbeautyfacts|openproductsfacts/, (r) => r.fulfill({ status: 404, body: '{}' }));
  const db = (fn, ...a) => p.evaluate(async ([src, a]) => { const db = await window.claude.use('db'); return (0, eval)('(' + src + ')')(db, ...a); }, [fn.toString(), a]);
  const summary = () => p.evaluate(() => [...window.__store.entries()].find(([k, v]) => /^stores\/[^/]+$/.test(k) && v.ownerStore)?.[1] || null);
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);

  // 1) Receipt Scan: KELSON AI on the phone misread a cost (3.00 instead of 30.00) → ❌ Wrong → questions → read again, total matches
  await p.locator('.app', { hasText: 'Scanner' }).click(); await p.waitForSelector('#scReceipt');
  let [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 8000 }).catch(() => null), p.click('#scReceipt')]); if (fc) await fc.setFiles(RCPT);
  await p.waitForSelector('#rcptVerdict', { timeout: 60000 }).catch(() => {});
  T(await p.isVisible('#rcptVerdict .vWrong'), 'Receipt Scan shows ✅ / ❌ / ✏️ after KELSON AI reads it');
  await p.click('#rcptVerdict .vWrong');
  await p.waitForSelector('#askLetter, #askNone', { timeout: 240000 }).catch(() => {});
  T(await p.isVisible('#askLetter') && /What is this letter\?/.test(await p.textContent('#askBox')), '❌ Wrong opens "What is this letter?" with one letter cut from the photo', await p.textContent('#askBox').catch(() => ''));
  const src = await p.getAttribute('#askLetter', 'src').catch(() => ''); T(/^data:image\/png/.test(src || ''), 'the letter picture is made on the phone (no upload)');
  T(/Letter 1 of \d{2,}/.test(await p.textContent('#askCount').catch(() => '')), 'it goes through every letter of the page ("Letter 1 of N")', await p.textContent('#askCount').catch(() => ''));
  for (let i = 0; i < 4; i++) { await p.click('#askNext'); await p.waitForTimeout(120); }
  T(/Letter 5 of/.test(await p.textContent('#askCount').catch(() => '')), '✓ Right / Next moves letter by letter');
  await p.click('#askWord'); await p.waitForTimeout(120); await p.click('#askDone');
  await p.waitForSelector('#askTotal', { timeout: 20000 }).catch(() => {});
  const tot = await p.textContent('#askTotal').catch(() => '');
  T(/516\.00/.test(tot) && /matches/.test(tot), 'KELSON reads again with the answers and checks the receipt total', tot);
  await p.click('#askUse').catch(() => {}); await p.waitForTimeout(500);
  T(/the total matches/.test(await p.textContent('.banner').catch(() => '')), '"Use the new read" replaces the lines; the owner still checks before stock-in');

  // 2) Text Scan: the owner answers a letter differently → the text is fixed, and the letter is learned when they say it is right
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(1200); await p.locator('.app', { hasText: 'Scanner' }).click(); await p.waitForSelector('#scText');
  [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 8000 }).catch(() => null), p.click('#scText')]); if (fc) await fc.setFiles(NOTE);
  await p.waitForSelector('#tsVerdict', { timeout: 240000 }).catch(() => {});
  await p.click('#tsVerdict .vWrong'); await p.waitForSelector('#askLetter', { timeout: 240000 }).catch(() => {});
  { const ink = await p.evaluate(() => { const im = document.querySelector('#askLetter'); if (!im || !im.naturalWidth) return 0; const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 90) k++; return k / (d.length / 4); });
    T(ink > 0.03 && ink < 0.8, 'the letter shown has real ink in it (not paper grain)', ink);
    T(await p.isVisible('#askInLine') && await p.isVisible('#askSkip'), 'the letter is shown boxed in its line, with "Not a letter"'); }
  const asked = await p.inputValue('#askInput').catch(() => ''); const said = asked === 'Z' ? 'Q' : 'Z';
  await p.fill('#askInput', said); await p.click('#askNext'); await p.waitForTimeout(150); await p.click('#askDone');
  await p.waitForSelector('#askYes', { timeout: 20000 }).catch(() => {});
  T(/^[A-Za-z]$/.test(asked) && (await p.inputValue('#askText').catch(() => '')).startsWith(said), 'the answer is put into the text read again, which can still be edited', [asked, await p.inputValue('#askText').catch(() => '')].join(' | '));
  await p.click('#askYes'); await p.waitForTimeout(400);
  T((await p.evaluate(() => window.kwLearn.fb().pen())) >= 8, 'the confirmed letters are kept as this owner\'s handwriting memory', await p.evaluate(() => window.kwLearn.fb().pen()));
  T((await p.evaluate(() => window.__store.get(Object.keys(Object.fromEntries(window.__store)).find((k) => /store\/penmanship$/.test(k)))?.s?.length || 0)) >= 8 || (await p.waitForTimeout(2000), (await p.evaluate(() => [...window.__store.entries()].find(([k]) => /store\/penmanship$/.test(k))?.[1]?.s?.length || 0)) >= 8), "the handwriting memory is backed up to the owner's own store data");
  // the next read of the same handwriting uses the memory (the test treats every letter as unsure)
  const pr = await p.evaluate(async () => { window.__PEN_CONF = 101; const r = await window.kwLearn.penRead(); window.__PEN_CONF = undefined; return r; });
  T(pr && pr.n >= 1 && pr.text.startsWith(said), "the next read of this handwriting uses the owner's handwriting memory", JSON.stringify(pr));
  const g = await p.evaluate(() => JSON.parse(localStorage.getItem('kw-glyphs') || '{}'));
  const gk = asked + '|' + said;
  T(gk && g[gk]?.sure >= 1, '"Yes, it\'s right": the letter is learned on this phone', JSON.stringify(g));
  T(new RegExp(`"${asked}" was really`).test(await p.evaluate(() => window.kwLearn.hints('text'))), 'KELSON AI is told the letter with its next read');
  // 3) to the Super Admin (counts and letters only, with "Help KELSON learn"), then to every phone after approval
  await db(async (db) => { const prof = (await db.doc('store/profile').get()).data() || {}; await db.doc('store/profile').set({ ...prof, share: { learn: true, sales: false, at: new Date().toISOString() } }); });
  await p.waitForTimeout(4500);
  const L = (await summary())?.learned;
  T(L && (L.glyph || []).some(([a, c]) => a + '|' + c === gk), 'the confirmed letter is sent to the Super Admin', JSON.stringify(L?.glyph));
  T(L && !/data:image|Utang 5|Sabon order/.test(JSON.stringify(L)), 'never the photo or the note itself');
  await p.goto('http://localhost:8765/phone-test.html#admin-learned'); await p.waitForSelector('#learnQueue', { timeout: 15000 }).catch(() => {});
  const row = p.locator('.learnRow', { hasText: 'is really' }).first();
  T(await row.isVisible().catch(() => false), 'the Super Admin sees "Letter … is really …" to check');
  await row.locator('.learnOk').click(); await p.waitForTimeout(900);
  const net = await p.evaluate(() => window.__store.get('network/learned'));
  T((net?.hand?.confuse || []).some(([a, c]) => a + '|' + c === gk), 'Share: the letter goes to every store (network/learned)', JSON.stringify(net?.hand));
  T((await p.evaluate(() => window.kwLearn.all().handConfuse)).some(([a, c]) => a + '|' + c === gk), "every phone's KELSON AI gets it");
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? fails + ' FAILED · errors: ' + (errs.length || 'none') : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

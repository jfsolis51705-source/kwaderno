// Handwriting (KELSON handwriting study): the basic reader's fixer in Text Scan, the pack's handwriting part, and the
// Super Admin "Handwriting study" card. Fixer rules are tested on the app's own code (between /*HANDFIX>*/ and /*<HANDFIX*/).
// The Text Scan check reads a made-up page with the phone's offline reader (needs ./ocr and ./cdn/npm, as in billscan.js).
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '../../../..');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const DIR = process.argv[2] || '.';
  // 1) the fixer itself
  const html = fs.readFileSync(path.join(ROOT, 'demo/kwaderno-mvp.html'), 'utf8');
  const { HAND_NOTE, handFix } = new Function(html.split('/*HANDFIX>*/')[1].split('/*<HANDFIX*/')[0] + '; return { HAND_NOTE, handFix };')();
  const words = [...HAND_NOTE, 'sardinas', 'toyo', 'sabon', 'sabun', 'noodles', 'tinapay'];
  const fx = (t) => handFix(t, words).text;
  T(fx('sardinss 5 pcs 12.5oo') === 'sardinas 5 pcs 12.500', 'a word one letter off a store word, and look-alike letters in a price', fx('sardinss 5 pcs 12.5oo'));
  T(fx('Dis6 Lunes') === 'Dis 6 Lunes' && fx('posporox6') === 'posporox6' && fx('toyox6 = 45') === 'toyo x6 = 45', 'a word and a number written together are split, never dropped', [fx('Dis6 Lunes'), fx('toyox6 = 45')].join(' | '));
  T(fx('Kulangtoyo order l5') === 'Kulang toyo order 15', 'two store words run together are split; l5 → 15', fx('Kulangtoyo order l5'));
  T(fx('Utang ni Rine 45') === 'Utang ni Rine 45' && fx('Hutang Mbak Sabon 5.000') === 'Hutang Mbak Sabon 5.000', 'a name after ni/Mbak/Pak… is left as written');
  T(fx('x8 = 45') === 'x8 = 45' && fx('Total 1274') === 'Total 1274' && fx('15.000') === '15.000', 'correct text is not touched');
  T(fx('sabun 2 bks') === 'sabun 2 bks', 'a known word in another language stays (sabun is Indonesian, not a misread of sabon)');
  T(fx('Read by the phone. You can read it') === 'Read by the phone. You can read it' && fx('KELSON Kiko store') === 'KELSON Kiko store', 'everyday words and a name in the middle of a line stay (read is not bread, Kiko is not kilo)', [fx('Read by the phone. You can read it'), fx('KELSON Kiko store')].join(' | '));
  T(fx('Kilo sardinss') === 'Kilo sardinas' && fx('2 Sardinss') === '2 Sardinas', 'store words are still fixed', [fx('Kilo sardinss'), fx('2 Sardinss')].join(' | '));
  T(handFix('sardinss 2', words).changes.length === 1, 'every change is listed for the person to check');

  // 2) the pack's handwriting part is read as data, and shown to the Super Admin
  const pack = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/learnpack/pack.json'), 'utf8'));
  T(pack.hand && pack.hand.study && pack.hand.study.readers.length >= 2 && (pack.tips.text || []).length >= 3, 'learning pack has the handwriting study, tips and note words', Object.keys(pack));
  T(!/claude|anthropic|gemma/i.test(JSON.stringify(pack)), 'the public pack names no AI vendor');
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  // this suite tests the handwriting path (basic reader + word fixes): KELSON's text reader for printed text stays off here (ppocr.js tests it)
  await ctx.addInitScript((pk) => { window.__kwPpoOff = true; localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-scanai', 'off');
    localStorage.setItem('kw-learnpack', JSON.stringify(pk)); localStorage.setItem('kw-learn-at', String(Date.now()));
    window.__OCR_CDN = location.origin + '/cdn/npm'; window.__OCR_TIMEOUT = 180000; }, pack);
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#admin-learned'); await p.waitForSelector('#handStudy', { timeout: 15000 }).catch(() => {});
  const card = await p.textContent('#handStudy').catch(() => '');
  T(/Handwriting study/.test(card) && (await p.locator('#handStudyTable tr').count()) === pack.hand.study.readers.length + 1, 'Super Admin: Handwriting study card with one row per reader', card.slice(0, 200));
  T(/Numbers right/.test(card) && /made-up/i.test(card), 'Super Admin: shows numbers right and says the notes are made up');

  // 3) Text Scan with the phone's offline reader: the fixes show, and Undo brings back what the phone read
  const IMG = path.join(DIR, 'fake-note.png'); const pg = await b.newPage({ viewport: { width: 900, height: 500 } });
  await pg.setContent('<body style="font:44px Arial;margin:40px;color:#111;line-height:1.6">Dis6 Lunes<br>sardinss 5 pcs 12.5OO<br>Kulangtoyo order 15</body>'); await pg.screenshot({ path: IMG }); await pg.close();
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(1500); await p.locator('.app', { hasText: 'Scanner' }).click(); await p.waitForSelector('#scText');
  const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 8000 }).catch(() => null), p.click('#scText')]); if (fc) await fc.setFiles(IMG);
  const t0 = Date.now(); await p.waitForSelector('#tsFull', { timeout: 240000 }).catch(() => {}); const ms = Date.now() - t0;
  const read = await p.inputValue('#tsFull').catch(() => '');
  console.log(`read in ${ms} ms: ${JSON.stringify(read)}`);
  T(/sardinas/.test(read) && /12\.500/.test(read) && /Kulang toyo/.test(read) && /Dis 6/.test(read), 'Text Scan (offline): the usual misreads are fixed', read);
  T(await p.isVisible('#tsFixes') && /Check them against the photo/.test(await p.textContent('#tsFixes')), 'Text Scan: says how many words KELSON fixed, to check against the photo');
  await p.click('#tsFixes summary'); await p.click('#tsFixUndo'); await p.waitForTimeout(400);
  T(/sardinss/.test(await p.inputValue('#tsFull')) && !(await p.isVisible('#tsFixes')), 'Undo shows exactly what the phone read', await p.inputValue('#tsFull'));
  // 4) ✅ / ❌ / ✏️ after the read: an edit is kept on the phone and handed to KELSON AI with its next read
  T(await p.isVisible('#tsVerdict .vOk') && await p.isVisible('#tsVerdict .vWrong') && await p.isVisible('#tsVerdict .vEdit'), 'Text Scan shows ✅ Correct, ❌ Wrong and ✏️ Edit');
  await p.click('#tsVerdict .vEdit'); await p.fill('#tsFull', (await p.inputValue('#tsFull')).replace('sardinss', 'sardinas')); await p.click('#tsFullCopy'); await p.waitForTimeout(300);
  const fb = await p.evaluate(() => window.kwLearn.fb());
  T(fb.list.some((e) => e.kind === 'text' && e.v === 'edit' && e.fixes.some(([a, c]) => a === 'sardinss' && c === 'sardinas')), 'Edit: the fix is kept on this phone', JSON.stringify(fb.list));
  T(/"sardinss" → "sardinas"/.test(await p.evaluate(() => window.kwLearn.hints('text'))), "KELSON AI is handed the owner's fix with its next read");
  // Bills Scan: the check dialog has the bar; changed fields are recorded on save, never the account number
  await p.evaluate(() => window.kwLearn.fb().bill({ name: 'Meralko', amount: 1500, due: '2026-12-20', account: '0410000000', category: 'power', by: 'phoneai', note: 'Read by KELSON AI on this phone (offline).' }));
  await p.waitForSelector('#bVerdict'); T(await p.isVisible('#bVerdict .vWrong'), 'Bills Scan check shows ✅ / ❌ / ✏️');
  await p.click('#bVerdict .vWrong'); await p.waitForSelector('#askBack', { timeout: 15000 }).catch(() => {});
  T(await p.isVisible('#askBox'), '❌ Wrong on a bill opens the letter questions (no photo here: it says so, with Back)'); await p.click('#askBack'); await p.waitForSelector('#bName');
  await p.fill('#bName', 'Meralco'); await p.fill('#bAmt', '1520'); await p.locator('dialog button.primary.big').click(); await p.waitForTimeout(600);
  const bl = (await p.evaluate(() => window.kwLearn.fb())).list.filter((e) => e.kind === 'bill').pop();
  T(bl && bl.v === 'wrong' && bl.by === 'phoneai' && bl.fields.includes('name') && bl.fields.includes('amount') && !JSON.stringify(bl).includes('0410000000'), 'Wrong: the fixed fields are recorded, never the account number', JSON.stringify(bl));
  T(/Fields you often got wrong here/.test(await p.evaluate(() => window.kwLearn.hints('bill'))), 'KELSON AI is told which bill fields it got wrong');
  T(!errs.length, 'no page errors', errs.join(' | '));
  await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

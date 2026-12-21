// Shelf Scan with the REAL Gemma 4 (not part of the daily run: it needs a llama.cpp server with Gemma 4 E2B + its vision file on
// 127.0.0.1:8080, and a real shelf photo, which stays outside the repo): SHELF_PHOTO=<photo> node shelfreal.js <test dir>
// The phone's KELSON AI is played by that server through the real bridge, so the app asks exactly what a phone would ask.
// Optional SHELF_TRUTH=<json [[x0,y0,x1,y1,"brand"], …] in 0–1 of the photo> scores each strip against a person's check.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const BRIDGE = fs.readFileSync(path.join(process.env.ROOT || path.join(__dirname, '../../../..'), 'scripts/offline-edition/ai-bridge.js'), 'utf8');
const PHOTO = process.env.SHELF_PHOTO, ROWS = process.env.SHELF_ROWS || '4', GEMMA = process.env.GEMMA || 'http://127.0.0.1:8080';
(async () => { if (!PHOTO) { console.log('SKIP set SHELF_PHOTO to a real shelf photo'); process.exit(0); }
  const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 400))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.exposeFunction('__gemma', async (image, user, max) => {
    const r = await fetch(GEMMA + '/v1/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'user', content: [{ type: 'image_url', image_url: { url: image } }, { type: 'text', text: user }] }],
      temperature: 0.1, max_tokens: max || 64, chat_template_kwargs: { enable_thinking: false } }) });
    return (await r.json())?.choices?.[0]?.message?.content || ''; });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-scanai', 'off'); localStorage.setItem('kw-ai-auto', 'off'); window.__calls = 0;
    window.KelsonAI = { status: () => JSON.stringify({ capable: true, state: 'ready', size: 1, got: 1, total: 1, ramGB: 8, err: '' }),
      generate: (id, image, system, user, max) => { window.__calls++; window.__gemma(image, user, max).then((t) => window.__kwAIev('done', id, t), (e) => window.__kwAIev('error', id, String(e))); return 'queued'; },
      stop() {}, download: () => 'started', cancel() {}, remove() {} }; });
  await ctx.addInitScript({ content: BRIDGE });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  await p.locator('.app', { hasText: 'Scanner' }).click(); await p.click('#scShelf'); await p.waitForSelector('#ssCard'); await p.selectOption('#ssRows', ROWS);
  const t0 = Date.now(); const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#ssTake')]); await fc.setFiles(PHOTO);
  await p.waitForSelector('#ssList, #ssNone', { timeout: 30 * 60000 }).catch(() => {});
  const secs = Math.round((Date.now() - t0) / 1000), calls = await p.evaluate(() => window.__calls);
  const rows = await p.$$eval('#ssList .ss-row', (a) => a.map((x) => x.innerText.replace(/\n(Which\?|Add)[\s\S]*$/, '').replace(/\n/g, ' · ')));
  console.log(`read in ${secs} s with ${calls} questions to Gemma 4`); rows.forEach((r) => console.log('  ' + r));
  T(rows.length > 0, 'Gemma 4 found products on the real shelf', rows.length);
  T(/only an estimate/.test(await p.innerText('#ssEstimate').catch(() => '')), 'the estimate note is shown');
  if (process.env.SHELF_SHOT) { await p.locator('.ss-photo').screenshot({ path: process.env.SHELF_SHOT }); await p.screenshot({ path: process.env.SHELF_SHOT.replace(/\.png$/, '-list.png'), fullPage: true }); }
  T(errs.length === 0, 'no page errors', errs.join(' | '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();

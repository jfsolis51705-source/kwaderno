// Shelf Audit teacher = Gemma 4 (owner's decision, 2026-12-15): "Count facings (AI)" reads the photo with Gemma 4 on this computer
// (127.0.0.1:8080) in parts, before any online reader. Default: a stand-in Gemma 4 (Playwright route). AG_GEMMA=1: the real
// llama-server with Gemma 4 E2B running on 127.0.0.1:8080 (slow: ~30 s per part on 4 CPU threads).
const { chromium } = require('playwright');
(async () => { const S = process.argv[2] || '.'; const b = await chromium.launch(); let fails = 0; const errors = [];
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const REAL = !!process.env.AG_GEMMA;
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-layout', 'desktop'); window.__sampleUsed = 0;
    const realUse = null; Object.defineProperty(window, '__countSample', { value: () => window.__sampleUsed }); });
  let asked = 0;
  if (!REAL) await ctx.route('http://127.0.0.1:8080/**', async (r) => { const u = r.request().url();
    if (u.endsWith('/v1/models')) return r.fulfill({ status: 200, contentType: 'application/json', body: '{"data":[{"id":"gemma"}]}', headers: { 'access-control-allow-origin': '*' } });
    asked++; const body = JSON.parse(r.request().postData() || '{}'), hasImg = body.messages?.[0]?.content?.some?.((c) => c.type === 'image_url');
    const ans = !hasImg ? '[]' : asked === 1 ? '```json\n[{"name":"Century Tuna Flakes in Oil 155g","brand":"Century","category":"Canned goods","facings":3,"box_2d":[100,100,500,600]}]\n```'
      : asked === 2 ? '[{"name":"Century Tuna Flakes in Oil 155g","brand":"Century","category":"Canned goods","facings":2,"box_2d":[100,0,500,150]},{"name":"Bear Brand Swak 33g","brand":"Bear Brand","category":"Milk","facings":4,"box_2d":[550,200,900,800]}]' : '[]';
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ choices: [{ message: { content: ans } }] }), headers: { 'access-control-allow-origin': '*' } }); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errors.push(e.message)); d.setDefaultTimeout(15000);
  await d.goto('http://localhost:8765/lock-test.html#admin-visual'); await d.waitForTimeout(1200);
  const vid = await d.evaluate(async () => { const db = await window.claude.use('db'); const [k, v] = [...window.__store.entries()].find(([k]) => k.startsWith('visual/'));
    const photos = v.photos.map((p) => ({ ...p, url: '/shelf-test.jpg', counted: false, items: [] })); await db.doc(k).set({ ...v, photos }); return k.split('/')[1]; });
  // the online reader must not be used while Gemma 4 answers
  await d.evaluate(() => { const u = window.claude.use; window.claude.use = async (n) => { if (n === 'sample') window.__sampleUsed++; return u(n); }; });
  await d.goto('http://localhost:8765/lock-test.html#admin-v-' + vid); await d.waitForSelector('.vphoto');
  await d.evaluate(() => { const u = window.claude.use; window.claude.use = async (n) => { if (n === 'sample') window.__sampleUsed++; return u(n); }; });
  await d.locator('.vphoto button').first().click(); await d.waitForTimeout(1000);
  const btn = d.locator('button', { hasText: /Count facings|Re-scan \(AI\)/ }).first();
  check('drilldown has the AI count button', await btn.count() === 1);
  const t0 = Date.now(); await btn.click();
  await d.waitForFunction(() => /SKU\(s\) read/.test(document.body.innerText), null, { timeout: REAL ? 600000 : 30000 }).catch(() => {});
  const secs = ((Date.now() - t0) / 1000).toFixed(0); const txt = await d.locator('body').innerText();
  check('toast says the SKUs were read by Gemma 4', /SKU\(s\) read by Gemma 4/.test(txt), txt.match(/.{0,40}SKU.{0,40}/)?.[0]);
  const saved = await d.evaluate(async () => { const [k, v] = [...window.__store.entries()].find(([k]) => k.startsWith('visual/')); return v.photos.find((p) => p.counted) || null; });
  check('photo saved as counted, readBy gemma-local', saved?.counted && saved?.readBy === 'gemma-local', JSON.stringify(saved)?.slice(0, 200));
  check('online reader not used', (await d.evaluate(() => window.__sampleUsed)) === 0);
  if (!REAL) { const it = saved?.items || [];
    check('6 parts asked (3 rows × 2)', asked === 6, asked);
    check('the same product seen in the overlap is merged (Century: 1 item)', it.filter((x) => /Century/.test(x.name)).length === 1 && it.length === 2, JSON.stringify(it));
    check('boxes turned into fractions of the whole photo', it.every((x) => x.box && x.box.every((v) => v >= 0 && v <= 1)), JSON.stringify(it.map((x) => x.box))); }
  else { console.log(`real Gemma 4: ${saved?.items?.length || 0} SKU(s) in ${secs} s:`, JSON.stringify((saved?.items || []).map((x) => x.name + ' ×' + x.facings)));
    check('real Gemma 4 named at least one product', (saved?.items || []).length >= 1); await d.screenshot({ path: S + '/auditgemma.png' }); }
  check('no page errors', errors.length === 0, errors.join('; '));
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'}`); await b.close(); process.exit(fails ? 1 : 0); })();

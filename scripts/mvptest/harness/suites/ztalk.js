const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  async function open(lg, reg) { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(() => { window.__kwVoiceTest = true; }); // these checks are about the voice (off in the app for now)
  await ctx.addInitScript(([l, r]) => { localStorage.setItem('kw-lang', l); localStorage.setItem('kw-zvoice', '1'); if (r) localStorage.setItem('kw-zreg', r); window.__said = []; window.__cancel = 0;
      Object.defineProperty(speechSynthesis, 'getVoices', { value: () => [{ name: 'Indonesian Ardi', lang: 'id-ID' }] }); Object.defineProperty(speechSynthesis, 'speaking', { get: () => window.__said.length > 0 });
      Object.defineProperty(speechSynthesis, 'speak', { value: (u) => window.__said.push(u.text) }); Object.defineProperty(speechSynthesis, 'cancel', { value: () => { window.__cancel++; } }); }, [lg, reg]);
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500); await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
    if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
    await p.waitForTimeout(2500); return [ctx, p]; }
  const mk = (p) => async (q) => { const n0 = await p.locator('#zChat .zmsg:not(.ztyping)').count(); await p.fill('#zIn', q); await p.press('#zIn', 'Enter'); await p.waitForFunction((n) => document.querySelectorAll('#zChat .zmsg:not(.ztyping)').length >= n + 2, n0, { timeout: 6000 }).catch(() => {}); await p.waitForTimeout(300); return p.evaluate(() => [...document.querySelectorAll('#zChat .zmsg:not(.ztyping)')].pop().innerText); };
  // Tagalog polite: "po" mirrors the owner
  let [ctx, p] = await open('tl'); let ask = mk(p);
  let r = await ask('Paano po magbenta?'); console.log('tl polite →', r.slice(0, 160)); T(/\bpo\b/.test(r), 'tl: owner says po → helper answers with po');
  r = await ask('pano mag lista ng utang'); console.log('tl shortcut →', r.slice(0, 160));
  const ml = await p.evaluate(() => JSON.parse(localStorage.getItem('kw-mistakes') || '[]')); T(ml.some((x) => x.from === 'pano' && x.to === 'paano'), 'tl: shortcut "pano" logged as paano', JSON.stringify(ml));
  // typing does NOT stop the voice (owner, 2026-12-23: "continue talking dont mind if user is typing")
  const c0 = await p.evaluate(() => window.__cancel); await p.fill('#zIn', 'h'); await p.waitForTimeout(200); const c1 = await p.evaluate(() => window.__cancel); T(c1 === c0, 'typing keeps the helper talking (no cancel)', c0 + ' -> ' + c1);
  const said = await p.evaluate(() => window.__said); T(said.every((x) => x.length <= 220), 'voice spoken in clause-sized chunks (zClauses: ≤220)', JSON.stringify(said.map((x) => x.length)));
  // style menu cycles
  await p.fill('#zIn', ''); await p.locator('#zPlus').click(); const l0 = await p.locator('#zReg').innerText(); await p.locator('#zReg').click(); const l1 = await p.locator('#zReg').innerText(); console.log('style:', l0, '→', l1);
  T(/Auto/.test(l0) && /po/.test(l1), 'style menu: Auto → Polite');
  await ctx.close();
  // Indonesian casual + shortcuts
  [ctx, p] = await open('id'); ask = mk(p);
  r = await ask('gmn cara jualan dong'); console.log('id casual →', r.slice(0, 200)); T(!/\b(Anda|tidak|bagaimana)\b/.test(r), 'id: casual owner → no baku Anda/tidak/bagaimana', r);
  const ml2 = await p.evaluate(() => JSON.parse(localStorage.getItem('kw-mistakes') || '[]')); T(ml2.some((x) => x.from === 'gmn'), 'id: shortcut gmn logged');
  await ctx.close();
  [ctx, p] = await open('id', 'street'); ask = mk(p);
  r = await ask('Bagaimana cara berjualan?'); console.log('id street →', r.slice(0, 200)); T(!/\b(saya|kamu|Anda)\b/i.test(r), 'id street: no saya/kamu/Anda', r);
  await ctx.close();
  T(errs.length === 0, 'no page errors', errs.join(' | ')); console.log(fails ? 'SOME FAILED' : 'ALL PASS'); await b.close(); })();

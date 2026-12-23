// 🎞️ Short how-to slides in the chat (owner, 2026-12-23: "it can upload short slide on specific questions … how to use kelson app, how to use POS,
// how to add items … 10 seconds or faster"). Built in, offline: the slide shows under the answer at once. Also the new store kinds at sign-up.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 400))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-autospeak', '0'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-zweb', 'off'); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(20000);
  const U = 'http://localhost:8765/phone-test.html';
  await p.goto(U + '#home'); await p.waitForTimeout(2500);
  await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
  if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
  await p.waitForTimeout(1200);
  const ask = async (q) => { const n0 = await p.locator('#zChat .zmsg:not(.ztyping)').count(); const t0 = Date.now(); await p.fill('#zIn', q); await p.press('#zIn', 'Enter');
    await p.waitForFunction((n) => document.querySelectorAll('#zChat .zmsg:not(.ztyping)').length >= n + 2 && !document.querySelector('#zChat .ztyping'), n0, { timeout: 20000 });
    const ms = Date.now() - t0; const last = await p.evaluate(() => { const rows = [...document.querySelectorAll('#zChat > *, #zLog > *')]; const sl = document.querySelectorAll('#zChat .zslide'); const s = sl[sl.length - 1];
      return { text: [...document.querySelectorAll('#zChat .zmsg.zfrom')].pop()?.innerText || '', slides: sl.length, head: s?.querySelector('.zsh')?.innerText || '', title: s?.querySelector('.zst')?.innerText || '' }; });
    return { ...last, ms }; };
  let r = await ask('how to use kelson app');
  T(r.slides === 1 && /How to use KELSON/.test(r.head) && /1\/7/.test(r.head) && /Create your account/.test(r.title), '"how to use kelson app" → the KELSON slide under the answer', JSON.stringify(r));
  T(r.ms < 10000, `slide ready in ${r.ms} ms (owner: 10 s or faster)`, r.ms);
  await p.locator('#zChat .zslide').last().locator('button[aria-label="Next"]').click();
  let t2 = await p.locator('#zChat .zslide').last().locator('.zst').innerText(); T(/Add products with the barcode/.test(t2), 'Next ▶ shows slide 2 (barcode first for a shop)', t2);
  r = await ask('paano gamitin ang pos'); T(r.slides === 2 && /POS/.test(r.head) && /1\/5/.test(r.head), '"paano gamitin ang pos" → the POS slide', JSON.stringify(r));
  r = await ask('how to add items'); T(r.slides === 3 && /How to add products/.test(r.head) && /Scan barcodes|BARCODE/i.test(r.text + r.head + r.title), '"how to add items" → barcode answer + the add-products slide', JSON.stringify(r));
  r = await ask('Paano mag add ng stocks'); T(r.slides === 4 && /add products/i.test(r.head), '"Paano mag add ng stocks" → slide too', JSON.stringify(r));
  r = await ask('tutorial'); T(r.slides === 5 && /How to use KELSON/.test(r.head), '"tutorial" → the KELSON slide', JSON.stringify(r));
  r = await ask('sales today'); T(r.slides === 5, '"sales today" → no slide', JSON.stringify(r));
  // play: advances by itself
  const sl = p.locator('#zChat .zslide').nth(1); await sl.locator('button', { hasText: 'Play' }).click(); await p.waitForTimeout(2900);
  const h2 = await sl.locator('.zsh').innerText(); T(/2\/5/.test(h2), '▶ Play turns the slides by itself', h2);
  // Open it → goes to the screen
  await p.locator('#zChat .zslide').nth(2).locator('button.go').click(); await p.waitForTimeout(1000);
  T(/stockin/.test(await p.evaluate(() => location.hash)), '"Open it" on the add-products slide opens Stock in', await p.evaluate(() => location.hash));
  // slides stay after reopening the chat (saved with the message)
  await p.goto(U + '#home'); await p.waitForTimeout(2000); await p.locator('#zodiacBtn').click(); await p.waitForTimeout(1500);
  T((await p.locator('#zChat .zslide').count()) >= 5, 'slides are still there after reopening the chat', await p.locator('#zChat .zslide').count());
  // new store kinds
  const kinds = await p.evaluate(() => { const d = window.__kwSlideDeck && window.__kwSlideDeck('app'); return d && d.n; });
  T(kinds === 7, 'deck has 7 steps', kinds);
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

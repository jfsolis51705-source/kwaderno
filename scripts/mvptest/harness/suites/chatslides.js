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
  { const c0 = await p.locator('.zchip').allInnerTexts(); T(c0.some((c) => /How to use the POS/.test(c)) && c0.some((c) => /barcode scanner/.test(c)) && c0.some((c) => /How to add stocks/.test(c)) && c0.some((c) => /Sales today/.test(c)), 'the chat opens with Sales today + How to use the POS / barcode scanner / add stocks at the bottom', JSON.stringify(c0)); }
  { const r0 = await ask('How to use the barcode scanner?'); T(/How to scan/.test(r0.head), '"How to use the barcode scanner?" → the scan slide', JSON.stringify(r0)); }
  let r = await ask('how to use kelson app');
  T(r.slides === 2 && /How to use KELSON/.test(r.head) && /1\/7/.test(r.head) && /Create your account/.test(r.title), '"how to use kelson app" → the KELSON slide under the answer', JSON.stringify(r));
  T(r.ms < 10000, `slide ready in ${r.ms} ms (owner: 10 s or faster)`, r.ms);
  await p.locator('#zChat .zslide').last().locator('button[aria-label="Next"]').click();
  let t2 = await p.locator('#zChat .zslide').last().locator('.zst').innerText(); T(/Add products with the barcode/.test(t2), 'Next ▶ shows slide 2 (barcode first for a shop)', t2);
  r = await ask('paano gamitin ang pos'); T(r.slides === 3 && /POS/.test(r.head) && /1\/5/.test(r.head), '"paano gamitin ang pos" → the POS slide', JSON.stringify(r));
  r = await ask('how to add items'); T(r.slides === 4 && /How to add products/.test(r.head) && /Scan barcodes|BARCODE/i.test(r.text + r.head + r.title), '"how to add items" → barcode answer + the add-products slide', JSON.stringify(r));
  r = await ask('Paano mag add ng stocks'); T(r.slides === 5 && /add products/i.test(r.head), '"Paano mag add ng stocks" → slide too', JSON.stringify(r));
  r = await ask('how to use app'); T(r.slides === 6 && /How to use KELSON/.test(r.head), '"how to use app" → the KELSON slide', JSON.stringify(r));
  r = await ask('how to use'); { const chips = await p.locator('.zchip').allInnerTexts(); T(r.slides === 6 && /What would you like to learn/.test(r.text) && chips.length >= 7 && chips.some((c) => /computer/.test(c)) && chips.some((c) => /check sales/.test(c)), '"how to use" → asks what to learn, with 7 choices', JSON.stringify({ t: r.text, chips })); }
  await p.locator('.zchip', { hasText: 'How to scan?' }).click(); await p.waitForTimeout(1500);
  { const hd = await p.locator('#zChat .zslide').last().locator('.zsh').innerText(); T(/How to scan/.test(hd), 'the "How to scan?" choice → the scan slide', hd); }
  r = await ask('how to check sales'); T(/How to check sales/.test(r.head), '"how to check sales" → the sales slide', JSON.stringify(r));
  r = await ask('how to use desktop'); T(/on a computer/.test(r.head), '"how to use desktop" → the computer slide', JSON.stringify(r));
  r = await ask('tutorial'); T(/What would you like to learn/.test(r.text), '"tutorial" → the choices', JSON.stringify(r));
  { const echo = await p.evaluate(() => { const me = [...document.querySelectorAll('#zChat .zmsg.zme')].map((e) => e.innerText.trim()), zs = new Set([...document.querySelectorAll('#zChat .zmsg.zfrom')].map((e) => e.innerText.trim())); return me.filter((t) => zs.has(t)); });
    T(echo.length === 0, "the helper's answers are never shown again as the owner's own message", JSON.stringify(echo)); }
  r = await ask('Kelson app tour'); T(/How to use KELSON/.test(r.head), '"Kelson app tour" → the KELSON slide with the tour screens', JSON.stringify(r));
  r = await ask('lesson'); T(/How to use KELSON/.test(r.head), '"lesson" → the KELSON slide', JSON.stringify(r));
  { await p.evaluate(() => document.getElementById('dlg')?.close()); await p.evaluate(() => window.__kwTourAfter()); await p.waitForTimeout(2200);
    const ta = await p.evaluate(() => { const b = document.querySelector('#tourAfter'); const i = b?.querySelector('.zsimg'); return { open: !!b, head: b?.querySelector('.zsh')?.innerText || '', play: /⏸/.test(b?.innerText || ''), go: !!b?.querySelector('#tourAfterGo') }; });
    T(ta.open && /How to use KELSON/.test(ta.head) && ta.play && ta.go, 'after creating the account: the KELSON App Tour opens and plays', JSON.stringify(ta));
    await p.click('#tourAfterGo'); await p.waitForTimeout(400); await p.click('#zodiacBtn').catch(() => {}); await p.waitForTimeout(900); }
  for (const [q, re] of [['what to do', /What would you like to do now/], ['How can I', /How to do what/], ['How', /How to do what/], ['how?', /How to do what/], ['paano', /Paano ano|How to do what/], ['ano gagawin ko', /gusto mong gawin|What would you like to do/]]) {
    r = await ask(q); const chips = await p.locator('.zchip').allInnerTexts(); T(re.test(r.text) && chips.length >= 6, `"${q}" → guided choices`, JSON.stringify({ t: r.text.slice(0, 120), n: chips.length })); }
  r = await ask('how can i sell'); T(/How to use the POS/.test(r.head), '"how can i sell" → the POS slide', JSON.stringify(r));
  { const op = []; for (let i = 0; i < 6; i++) { const t = (await ask('best sellers')).text; op.push(t.split(/Best sellers/)[0].trim()); }
    T(new Set(op).size === op.length && !op.some((o) => /^(Right,|Alright)/.test(o)), 'six "best sellers" in a row: six different openers, no Right/Alright', JSON.stringify(op)); }
  { const t = (await ask('My profit?')).text; T(!/zero sales today/.test(t), '"My profit?" is not led by "zero sales today"', t.slice(0, 120)); }
  { const r1 = await ask('How to use stocks'); T(/How to add products/.test(r1.head), '"How to use stocks" → the add-stock slide', JSON.stringify(r1)); }
  const nS = await p.locator('#zChat .zslide').count();
  { await ask('best sellers'); const c1 = await p.locator('.zchip').allInnerTexts(); T(c1.length === 4 && c1.some((c) => /^How to/.test(c)), 'after a store answer, a how-to chip that fits the topic is added', JSON.stringify(c1)); } r = await ask('sales today'); T(r.slides === nS, '"sales today" → no slide', JSON.stringify(r));
  // play: advances by itself
  { await p.waitForTimeout(1500); const im = await p.evaluate(() => { const s = document.querySelectorAll('#zChat .zslide')[2]; const i = s?.querySelector('.zsimg'); return { ok: !!(i && !i.hidden && i.naturalWidth > 0), w: i?.getBoundingClientRect().width || 0, tour: !!s?.querySelector('#zTourLink') }; });
    T(im.ok && im.w > 250 && im.tour, 'the slide shows the App Tour phone screen big, with the Full App Tour button', JSON.stringify(im));
    await p.locator('#zChat .zslide').nth(2).screenshot({ path: '/tmp/claude-0/-home-user-kwaderno/3aa8340d-66da-5b69-8f89-bdf0efc40275/scratchpad/slideshot.png' }).catch(() => {}); }
  await p.evaluate(() => { window.__kwVoiceOff = true; }); // timing check without the spoken lesson
  const sl = p.locator('#zChat .zslide').nth(2); await sl.locator('button', { hasText: 'Play' }).click(); await p.waitForTimeout(2900);
  const h2 = await sl.locator('.zsh').innerText(); T(/2\/5/.test(h2), '▶ Play turns the slides by itself', h2);
  // Open it → goes to the screen
  await p.locator('#zChat .zslide').nth(3).locator('button.go').click(); await p.waitForTimeout(1000);
  T(/stockin/.test(await p.evaluate(() => location.hash)), '"Open it" on the add-products slide opens Stock in', await p.evaluate(() => location.hash));
  // slides stay after reopening the chat (saved with the message)
  await p.goto(U + '#home'); await p.waitForTimeout(2000); await p.locator('#zodiacBtn').click(); await p.waitForTimeout(1500);
  T((await p.locator('#zChat .zslide').count()) >= 5, 'slides are still there after reopening the chat', await p.locator('#zChat .zslide').count());
  // new store kinds
  const kinds = await p.evaluate(() => { const d = window.__kwSlideDeck && window.__kwSlideDeck('app'); return d && d.n; });
  T(kinds === 7, 'deck has 7 steps', kinds);
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

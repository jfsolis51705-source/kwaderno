// Icon subjects (owner, 2026-12-23: "subject trigger (stock) … ask the person what he want to know about the stock icon … do it to the all icons … we need to
// answer the voice command"): a bare icon name gets a numbered menu; a number, a label or a keyword picks one and answers it (store data or how it works).
// Also: holding the chat's 🎤 2 s runs the voice assistant with the chat hidden, like the helper button.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 400))); if (!c) fails++; };
  async function open(lg) { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript((l) => { localStorage.setItem('kw-lang', l); localStorage.setItem('kw-zweb', 'off'); }, lg);
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500); await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
    if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '01'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
    await p.waitForTimeout(2500); return [ctx, p]; }
  const mk = (p) => async (q) => { const n0 = await p.locator('#zChat .zmsg:not(.ztyping)').count(); await p.fill('#zIn', q); await p.press('#zIn', 'Enter'); await p.waitForFunction((n) => document.querySelectorAll('#zChat .zmsg:not(.ztyping)').length >= n + 2, n0, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(300); return p.evaluate(() => [...document.querySelectorAll('#zChat .zmsg:not(.ztyping)')].pop().innerText); };
  const chips = (p) => p.evaluate(() => [...document.querySelectorAll('#zChat ~ * button, .zchips button, #zChips button')].map((x) => x.innerText.trim()).filter(Boolean));
  let [ctx, p] = await open('en'); let ask = mk(p);
  let r = await ask('stock'); console.log('stock →', r.slice(0, 220).replace(/\n/g, ' / '));
  T(/What would you like to know about/i.test(r) && /\b1\./.test(r) && /Fast moving/i.test(r) && /Slow moving/i.test(r), 'stock → numbered menu with fast / slow moving', r);
  T((await chips(p)).length >= 4, 'menu shows the options as chips', JSON.stringify(await chips(p)));
  r = await ask('fast moving'); T(!/What would you like to know/i.test(r) && r.length > 20, 'pick by label "fast moving" → an answer', r);
  r = await ask('stock'); r = await ask('2'); T(!/What would you like to know/i.test(r) && r.length > 20, 'pick by number "2" → an answer', r);
  r = await ask("what's inside my stock?"); T(/product|item|stock/i.test(r) && !/can't give a reliable/i.test(r), '"what\'s inside my stock?" → stock answer', r);
  r = await ask('stock'); r = await ask('how does it work?'); T(/All \/ In stock|Stock in|goes down/i.test(r), 'stock → "how does it work?" → how Stock works', r);
  r = await ask('reports'); T(/What would you like to know about/i.test(r) && /7 days|Today/i.test(r), 'reports → menu', r);
  r = await ask('pos'); T(/What would you like to know about/i.test(r), 'pos → menu', r);
  r = await ask('credit'); T(/What would you like to know about/i.test(r), 'credit → menu', r);
  r = await ask('scanner'); T(/What would you like to know about/i.test(r), 'scanner → menu', r);
  r = await ask('Receipt Scan'); T(/receipt/i.test(r) && !/What would you like/i.test(r), 'scanner → Receipt Scan → its answer', r);
  r = await ask('report a problem'); T(!/What would you like to know about/i.test(r), '"report a problem" still starts a report (no menu)', r);
  await ctx.close();
  [ctx, p] = await open('tl'); ask = mk(p);
  r = await ask('stock'); console.log('tl stock →', r.slice(0, 200).replace(/\n/g, ' / ')); T(/Ano ang gusto mong malaman|gusto mong malaman/i.test(r), 'tl: stock → Tagalog menu', r);
  r = await ask('paano ito gumagana?'); T(/paninda|natitira/i.test(r), 'tl: how it works in Tagalog', r);
  await ctx.close();
  // 🎤 hold 2 s = voice assistant with the chat hidden
  [ctx, p] = await open('en');
  await p.evaluate(() => { window.webkitSpeechRecognition = window.SpeechRecognition = function () { this.start = () => {}; this.stop = () => {}; this.abort = () => {}; }; });
  const mic = p.locator('#zMic'); const bx = await mic.boundingBox(); await p.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await p.mouse.down(); await p.waitForTimeout(2300); await p.mouse.up(); await p.waitForTimeout(600);
  const st = await p.evaluate(() => ({ bg: document.querySelector('dialog')?.classList.contains('va-bg') || !!document.querySelector('dialog.va-bg'), pill: !!document.querySelector('#vaPill'), on: window.__kwVA?.on?.() }));
  T(st.on && st.bg && st.pill, '🎤 held 2 s → voice assistant, chat hidden, voice bar shown', JSON.stringify(st));
  await ctx.close();
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0); })();

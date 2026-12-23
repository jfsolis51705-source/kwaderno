// Smooth conversation (owner's videos, 2026-12-21): "hi" is a greeting, a bare "report" asks which one, a report in progress never
// swallows the next real question, "please answer" answers the last question again, a cut-off sentence asks for the rest, grow-sales
// and "business tips" get real tips, money worries and "ang saya naman" get a human reply, and "okay, thank you" is thanks.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-zweb', 'off'); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
  if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '01'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
  await p.waitForTimeout(1500);
  const ask = async (q) => { const n0 = await p.locator('#zChat .zmsg.zfrom').count(); await p.fill('#zIn', q); await p.press('#zIn', 'Enter'); await p.waitForTimeout(2300);
    const all = await p.locator('#zChat .zmsg.zfrom').allInnerTexts(); return { a: all.slice(n0).join(' || '), chips: (await p.locator('#zChat .zchip').allInnerTexts()).join(' | ') }; };
  let r = await ask('hi'); T(/Hello|Hi/.test(r.a) && !/Haha|smiling/.test(r.a), '"hi" → a greeting, not a laugh', r.a);
  r = await ask('report'); T(/Did you mean/.test(r.a) && /Sales report/.test(r.chips) && /Problem with the app/.test(r.chips), 'bare "report" → sales report or app problem?', r.a + ' ' + r.chips);
  r = await ask('report a problem'); T(/what happened/i.test(r.a), '"report a problem" starts a report', r.a);
  r = await ask("what's the sales yesterday"); T(/yesterday/i.test(r.a) && !/pass it to KELSON|Did it get fixed/.test(r.a), 'a sales question during a report gets its answer (report left)', r.a);
  r = await ask('please answer'); T(/Sorry about that! About "what's the sales yesterday"/.test(r.a) && /yesterday/i.test(r.a), '"please answer" → the last question again, with a sorry', r.a);
  r = await ask("i don't have a"); T(/missed the end/.test(r.a), 'a cut-off sentence → asks for the rest', r.a);
  r = await ask('anong gagawin natin para lumakas ang benta'); T(/lumakas ang benta/.test(r.a) && !/Add menu|POS tap/.test(r.a), 'grow sales (Tagalog) → tips in Tagalog, not an app how-to', r.a);
  r = await ask('Any business tips?'); T(/ways to sell more/.test(r.a), '"Any business tips?" → tips', r.a);
  r = await ask('Nakakalungkot wala lang kwarta'); T(/puhunan|maliit|paninda/.test(r.a), 'money worry → understanding + one practical idea', r.a);
  r = await ask('Ang saya naman'); T(/saya|nakakatuwa/i.test(r.a), '"Ang saya naman" → a warm reply', r.a);
  r = await ask('Okay, thank you'); T(/Anytime|No problem|Walang (anuman|problema)/.test(r.a), '"Okay, thank you" → thanks', r.a);
  r = await ask('sad'); r = await ask('low sales'); T(/not alone|hug|understand/i.test(r.a) && /best sellers/i.test(r.a) && !/can't give a reliable answer/.test(r.a), 'sad then "low sales" → comfort + real steps, not "no sales recorded" (owner 2026-12-23)', r.a);
  r = await ask('matumal ang benta'); T(/matumal|Normal|Naiintindihan|Yakap/.test(r.a) && /suki/.test(r.a), '"matumal ang benta" → comfort in Tagalog', r.a);
  r = await ask('ang bobo mo'); T(!r.a, 'an insult still gets no reply', r.a);
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

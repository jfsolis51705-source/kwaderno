// The chat talks like a person: reactions ("Potek", "haha", "ok", "bobo mo", "?", "never mind") get a human reply in the same
// language, are never treated as questions or sent anywhere, and the chat never names KELSON AI.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  const openChat = async () => { await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
    if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
    await p.waitForTimeout(2000); };
  const ask = async (q) => { const n0 = await p.locator('#zChat .zmsg:not(.ztyping)').count(); await p.fill('#zIn', q); await p.press('#zIn', 'Enter');
    await p.waitForFunction((n) => document.querySelectorAll('#zChat .zmsg:not(.ztyping)').length >= n + 2 && !document.querySelector('#zChat .ztyping'), n0, { timeout: 15000 });
    return (await p.locator('#zChat .zmsg.zfrom').last().innerText()).trim(); };
  const asks = () => p.evaluate(() => [...window.__store.entries()].filter(([k]) => /^reports\//.test(k)).flatMap(([k, v]) => (v.items || []).filter((x) => x.kind === 'ask').map((x) => ({ ...x, path: k }))));
  await openChat();
  // bad expressions and insults: no reply at all (only the quick topics), never sent anywhere
  const silent = async (q) => { const n0 = await p.locator('#zChat .zmsg.zfrom').count(); await p.fill('#zIn', q); await p.press('#zIn', 'Enter'); await p.waitForTimeout(2200);
    return { n: (await p.locator('#zChat .zmsg.zfrom').count()) - n0, chips: await p.locator('#zChat .zchip').count(), typing: await p.locator('#zChat .ztyping').count() }; };
  for (const q of ['Potek', 'potek!!', 'shit', 'anjir', 'bobo mo', 'putang ina mo']) { const r = await silent(q); T(r.n === 0 && r.chips > 0 && r.typing === 0, `"${q}" → no reply (bad expression), quick topics shown`, JSON.stringify(r)); }
  const cases = [
    ['hay naku', /nangyari|bakit|problema/i, 'a mild sigh → asks what happened, in Tagalog'],
    ['aduh', /ada apa|kenapa|masalah/i, 'Indonesian sigh → Indonesian'],
    ['hahaha 😂', /😄|😁/, 'laugh → light reply'],
    ['wkwkwk', /😄|😁/, 'wkwk → light reply'],
    ['sige', /Sige|Ayos/, 'sige → short okay, in Tagalog'],
    ['?', /question|ask/i, 'lone "?" → invites the question'],
    ['Nothing, never mind 😄', /right here|No worries/i, 'the "never mind" chip is understood'],
  ];
  for (const [q, re, m] of cases) { const r = await ask(q); T(re.test(r) && !/KELSON AI|get back to you|I don't know that one/i.test(r), `${q} → ${m}`, r); }
  await silent('Potek'); let r = await ask('sales today');
  T(!/Which part isn't working/.test(r) && /sales/i.test(r), 'after a bad word, the next real question gets a real answer', r);
  r = await ask('potek ayaw gumana ng scanner'); T(/scanner|camera|lens/i.test(r), 'a real question with a bad word in it still gets its answer', r);
  r = await ask('what is bitcoin');
  T(!/KELSON AI/.test(r) && /don't know that one yet/.test(r), 'unknown question → "I don\'t know that one yet", no AI name', r);
  T((await asks()).length === 0, 'reactions are never sent anywhere');
  const all = (await p.locator('#zChat .zmsg.zfrom').allInnerTexts()).join(' ');
  T(!/KELSON AI|Gemma|Claude/.test(all), 'no AI name anywhere in the chat');
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

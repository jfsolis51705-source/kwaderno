// The chat talks like a person: reactions ("Potek", "haha", "ok", "bobo mo", "?", "never mind") get a human reply in the same
// language, are never treated as questions or sent anywhere, and the chat never names KELSON AI.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-zvoice', '0'); });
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
  const cases = [
    ['Potek', /nangyari|bakit|problema/i, 'Tagalog curse → asks what happened, in Tagalog'],
    ['potek!!', /nangyari|bakit|problema/i, 'with "!!" too'],
    ['shit', /what happened|what's wrong|went wrong/i, 'English curse → English'],
    ['anjir', /ada apa|kenapa|masalah/i, 'Indonesian → Indonesian'],
    ['hahaha 😂', /😄|😁/, 'laugh → light reply'],
    ['wkwkwk', /😄|😁/, 'wkwk → light reply'],
    ['sige', /Sige|Ayos/, 'sige → short okay, in Tagalog'],
    ['bobo mo', /Pasensya|Aray/, 'insult → calm, no offence'],
    ['?', /question|ask/i, 'lone "?" → invites the question'],
    ['Nothing, never mind 😄', /right here|No worries/i, 'the "never mind" chip is understood'],
  ];
  for (const [q, re, m] of cases) { const r = await ask(q); T(re.test(r) && !/KELSON AI|get back to you|I don't know that one/i.test(r), `${q} → ${m}`, r); }
  let r = await ask('Potek'); r = await ask('sales today');
  T(!/Which part isn't working/.test(r) && /sales/i.test(r), 'after a curse, the next real question gets a real answer', r);
  r = await ask('what is bitcoin');
  T(!/KELSON AI/.test(r) && /don't know that one yet/.test(r), 'unknown question → "I don\'t know that one yet", no AI name', r);
  T((await asks()).length === 0, 'reactions are never sent anywhere');
  const all = (await p.locator('#zChat .zmsg.zfrom').allInnerTexts()).join(' ');
  T(!/KELSON AI|Gemma|Claude/.test(all), 'no AI name anywhere in the chat');
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

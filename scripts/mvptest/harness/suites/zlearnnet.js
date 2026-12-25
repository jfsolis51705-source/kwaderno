// 🧠 The chat learns while it is used (owner, 2026-12-25): an unsure business question goes online first to KELSON's helper (kw-chat: Gemma 4
// hosted by Google; mocked here), the answer is kept on the phone, and the chat's own small network learns it, so NEW wordings of a learned
// question are answered offline. Unrelated questions are left alone; only the question (no names or numbers) is sent.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0');
    const sent = []; window.__chatSent = sent; // the phone app's bridge to kw-chat (mocked: answers like the online helper)
    window.kwChatServer = { ask: async (q, lang) => { sent.push(q); if (window.__chatDown) throw new Error('offline');
      return { a: /consignment/i.test(q) ? 'Consignment means the supplier leaves goods with you and you pay only for what sells. Agree on prices, count every week, and keep a signed list.' : 'Keep a simple record, price fairly and talk to your customers.', model: 'gemma-4-26b-a4b-it' }; } }; });
  await ctx.route(/wikipedia\.org/, (r) => r.abort());
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
  if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
  await p.waitForTimeout(2000);
  const ask = async (q) => { const n0 = await p.locator('#zChat .zmsg:not(.ztyping)').count(); await p.fill('#zIn', q); await p.press('#zIn', 'Enter');
    await p.waitForFunction((n) => document.querySelectorAll('#zChat .zmsg:not(.ztyping)').length >= n + 2 && !document.querySelector('#zChat .ztyping'), n0, { timeout: 25000 });
    return (await p.locator('#zChat .zmsg.zfrom').last().innerText()).trim(); };
  await ask('hello');
  // the built-in brain answers many store wordings itself; the first wording it isn't sure of goes online
  let r1 = '', Q1 = ''; for (const q of ['explain the concept of consignment Aling Rosa 09171234567', 'what does consignment mean in business Aling Rosa 09171234567', 'consignment pros and cons Aling Rosa 09171234567']) {
    const n = await p.evaluate(() => window.__chatSent.length); r1 = await ask(q); if (await p.evaluate((k) => window.__chatSent.length > k, n)) { Q1 = q; break; } }
  console.log('online question: ' + Q1);
  const sent = await p.evaluate(() => window.__chatSent.slice());
  T(/supplier leaves goods/.test(r1) && !/Wikipedia/.test(r1), 'unsure business question answered online by KELSON\'s helper (not a web page)', r1);
  T(sent.length >= 1 && !/09171234567|Rosa/.test(sent.join(' ')), 'only the question went online, no name or phone number', sent.join(' | '));
  const kept = await p.evaluate(() => JSON.parse(localStorage.getItem('kw-zlearned') || '[]'));
  T(kept.some((x) => /consignment/.test(x.q) && /supplier leaves goods/.test(x.a)), 'the answer is kept on the phone as a lesson');
  // more lessons so the network has several answers to choose from
  await p.evaluate(() => { const L = JSON.parse(localStorage.getItem('kw-zlearned') || '[]');
    L.push({ q: 'how to attract more customers to my store', a: 'LESSON-CUSTOMERS', lang: 'en', web: true, at: Date.now() }, { q: 'what is the best way to save money for the business', a: 'LESSON-SAVE', lang: 'en', web: true, at: Date.now() },
      { q: 'how do i handle a supplier who delivers late', a: 'LESSON-LATE', lang: 'en', web: true, at: Date.now() }, { q: 'should i offer delivery to customers', a: 'LESSON-DELIVERY', lang: 'en', web: true, at: Date.now() });
    localStorage.setItem('kw-zlearned', JSON.stringify(L)); window.__kwZNet.drop(); });
  const m = (q) => p.evaluate((x) => window.__kwZNet.match(x), q);
  const para = [['meaning of consignment for my business', /supplier leaves goods/], ['ways to get more customers into the store', /LESSON-CUSTOMERS/], ['supplier always late with deliveries what do i do', /LESSON-LATE/], ['saving money for my business tips', /LESSON-SAVE/]];
  let right = 0; const got = []; for (const [q, re] of para) { const r = await m(q); got.push(q + ' → ' + (r ? r.a.slice(0, 20) + ' ' + r.sc : 'none')); if (r && re.test(r.a)) right++; }
  T(right >= 3, `new wordings answered from the learned lessons offline: ${right}/4`, got.join(' | '));
  const un = ['how to bake bread at home', 'what is the capital of japan', 'my phone screen is cracked'];
  let quiet = 0; const ug = []; for (const q of un) { const r = await m(q); ug.push(q + ' → ' + (r ? r.a.slice(0, 20) : 'none')); if (!r) quiet++; }
  T(quiet === 3, `unrelated questions left alone: ${quiet}/3`, ug.join(' | '));
  await p.evaluate(() => { window.__chatDown = true; }); await p.context().setOffline(true);
  // the built-in brain answers many wordings itself; the first one it isn't sure of must come from what the chat learned
  const t0 = Date.now(); let r2 = ''; for (const q of ['what does consignment selling mean', 'please explain consignment meaning', 'consignment what does it mean for business']) { r2 = await ask(q); if (/supplier leaves goods/.test(r2)) break; }
  await p.context().setOffline(false);
  T(/supplier leaves goods/.test(r2), `offline: a new wording is answered from what the chat learned (${Date.now() - t0} ms)`, r2);
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); await b.close(); })();

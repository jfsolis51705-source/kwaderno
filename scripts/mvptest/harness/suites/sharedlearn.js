// 🧠 Shared learning on the phone (owner, 2026-12-25): (1) what the chat learned online is ready to share (with "Help KELSON learn"), without
// names or numbers; (2) answers the Super Admin approved for all stores, with their wordings from many stores, are answered offline, and
// the phone's own network trains on them, so a wording no store sent is still found. Unrelated questions are left alone.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 400))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-tour-after', '1');
    window.kwChatServer = { ask: async () => ({ a: 'Consignment means the supplier leaves goods with you and you pay only for what sells.' }) }; });
  await ctx.route(/wikipedia\.org/, (r) => r.abort());
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(25000);
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  await p.evaluate(async () => { const db = await window.claude.use('db');
    await db.doc('network/answers').set({ v: 3, items: [
      { id: 'cig', q: 'how to price cigarettes per stick', qs: ['cigarette per stick price', 'magkano ang tingi ng sigarilyo', 'tingi price ng yosi', 'selling cigarettes by the stick'], a: 'SHARED-CIG', lang: 'en', shared: 41 },
      { id: 'rain', q: 'what sells when it rains', qs: ['rainy day best sellers', 'ano mabenta pag umuulan', 'items to stock for rainy season'], a: 'SHARED-RAIN', lang: 'en', shared: 17 },
      { id: 'eload', q: 'is e-load business worth it', qs: ['should i add load selling', 'worth it ba ang loading business', 'profit from selling load'], a: 'SHARED-LOAD', lang: 'en', shared: 9 } ] }); });
  await p.waitForTimeout(1500);
  await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
  if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
  await p.waitForTimeout(1500);
  const ask = async (q) => { const n0 = await p.locator('#zChat .zmsg:not(.ztyping)').count(); await p.fill('#zIn', q); await p.press('#zIn', 'Enter');
    await p.waitForFunction((n) => document.querySelectorAll('#zChat .zmsg:not(.ztyping)').length >= n + 2 && !document.querySelector('#zChat .ztyping'), n0);
    return (await p.locator('#zChat .zmsg.zfrom').last().innerText()).trim(); };
  await ask('hello');
  let sent = false; for (const q of ['what does consignment mean in business Aling Rosa 09171234567', 'consignment pros and cons Aling Rosa 09171234567']) { const r = await ask(q); if (/supplier leaves goods/.test(r)) { sent = true; break; } }
  const share = await p.evaluate(() => window.__kwLearnedChat());
  T(sent && share.length === 1 && /consignment/.test(share[0][0]) && /supplier leaves goods/.test(share[0][1]), 'an answer learned online is ready to share with all stores', JSON.stringify(share));
  T(share.length && !/Rosa|0917|\[name\]|\[number\]/.test(share[0][0]), 'the shared question has no name or number', share[0]?.[0]);
  // shared answers: wordings sent by stores, and wordings no store sent
  const sent2 = [['magkano ang tingi ng sigarilyo', /SHARED-CIG/], ['items to stock for rainy season', /SHARED-RAIN/], ['worth it ba ang loading business', /SHARED-LOAD/]];
  let a1 = 0; for (const [q, re] of sent2) { const r = await ask(q); if (re.test(r)) a1++; }
  T(a1 === 3, `wordings the stores sent are answered offline: ${a1}/3`);
  const fresh = [['cigarettes stick price how much', /SHARED-CIG/], ['stock for the rainy season what sells', /SHARED-RAIN/], ['load selling profit worth it', /SHARED-LOAD/]];
  let a2 = 0; const got = []; for (const [q, re] of fresh) { const m = await p.evaluate((x) => window.__kwZNet.match(x) || window.__kwNetAnsTest(x), q); got.push(q + ' → ' + (m ? m.a : 'none')); if (m && re.test(m.a)) a2++; }
  T(a2 >= 2, `new wordings no store sent are found (network + saved wordings): ${a2}/3`, got.join(' | '));
  const cls = await p.evaluate(() => window.__kwZNet.classes());
  T(cls >= 4, `the phone's network trained on shared + own lessons (${cls} answers)`);
  const un = ['how to bake bread at home', 'what is the capital of japan', 'my phone screen is cracked']; let q0 = 0;
  for (const q of un) { const m = await p.evaluate((x) => window.__kwZNet.match(x) || window.__kwNetAnsTest(x), q); if (!m) q0++; }
  T(q0 === 3, `unrelated questions left alone: ${q0}/3`);
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); await b.close(); })();

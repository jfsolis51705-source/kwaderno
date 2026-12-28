// "Babalikan kita": a question the chat helper can't answer goes to KELSON (Gemma 4 on the Super Admin's computer answers in the
// admin terminal) and the answer comes back into the chat. First time: the owner is asked; only the question goes, names and long
// numbers taken out; the answer is kept so the same question is answered offline next time; Settings switch kw-zask stops it.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  const openChat = async () => { if (await p.locator('#repPop').count()) await p.evaluate(() => document.getElementById('dlg').close()); // the Super Admin's problem-report pop-up opens on a 3 s timer
    await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
    if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
    await p.waitForTimeout(2000); };
  const ask = async (q) => { const n0 = await p.locator('#zChat .zmsg:not(.ztyping)').count(); await p.fill('#zIn', q); await p.press('#zIn', 'Enter');
    await p.waitForFunction((n) => document.querySelectorAll('#zChat .zmsg:not(.ztyping)').length >= n + 2 && !document.querySelector('#zChat .ztyping'), n0, { timeout: 15000 });
    return (await p.locator('#zChat .zmsg.zfrom').last().innerText()).trim(); };
  const asks = () => p.evaluate(() => [...window.__store.entries()].filter(([k]) => /^reports\//.test(k)).flatMap(([k, v]) => (v.items || []).filter((x) => x.kind === 'ask').map((x) => ({ ...x, path: k }))));
  await openChat();
  const Q = 'how do I fix a leaking roof gutter';
  let r = await ask(Q);
  T(/find out and get back to you/.test(r) && /no names, numbers or store data/.test(r) && !/KELSON AI/.test(r), 'first time: the helper offers to find out (no KELSON AI named), says what is sent', r);
  T(await p.locator('#zChips .zchip', { hasText: 'Yes, send it' }).count() === 1, '"Yes, send it" chip shown');
  T((await asks()).length === 0, 'nothing is sent before the owner says yes');
  await p.locator('#zChips .zchip', { hasText: 'Yes, send it' }).click(); await p.waitForTimeout(1500);
  r = (await p.locator('#zChat .zmsg.zfrom').last().innerText()).trim();
  T(/get back to you|come back here|show up here|check the chat again|proper answer/i.test(r), '"I\'ll get back to you" reply', r);
  let a = await asks(); T(a.length === 1 && a[0].text === Q && a[0].status === 'open' && a[0].lang === 'en', 'the question is in the owner\'s reports doc as an open "ask"', JSON.stringify(a));
  T(a[0] && !('store' in a[0]), 'no store name sent with it', JSON.stringify(a[0]));
  // later questions go without asking again; names and numbers are taken out
  r = await ask('Aling Nena at 09171234567 says the rain gutter is leaking again, how do I fix it');
  a = await asks(); const last = a[a.length - 1];
  { const w = await ask('where is the answer?'); T(/(Still working on|No answer yet)/.test(w) && /min ago/.test(w), 'while waiting: "where is the answer?" names the question and when it was asked', w); }
  T(/get back to you|come back here|show up here|check the chat again|proper answer/i.test(r) && a.length === 2, 'after yes: unknown questions are sent with an "I\'ll get back to you" reply', r);
  T(last && !/Nena|0917|123456789/.test(last.text) && /\[name\]/.test(last.text) && /\[number\]/.test(last.text), 'names and long numbers are taken out before sending', last?.text);
  // Gemma 4 on the Super Admin's computer answers (simulated: the terminal writes the reply into the same doc)
  await p.evaluate(([path, id]) => { const d = window.__store.get(path); d.items = d.items.map((x) => x.id === id ? { ...x, status: 'answered', reply: 'Clear the leaves, seal the joint with gutter sealant, and check the slope so water runs to the downspout.', by: 'Gemma 4' } : x); window.__store.set(path, d); }, [a[0].path, a[0].id]);
  await p.evaluate(() => document.getElementById('dlg').close()); await p.waitForTimeout(500); await openChat(); await p.waitForTimeout(2500);
  const all = await p.locator('#zChat .zmsg.zfrom').allInnerTexts();
  const got = all.find((x) => /📩/.test(x) && /gutter sealant/.test(x));
  T(!!got && /Double-check before acting/.test(got) && !/Gemma|Claude|KELSON AI/.test(got), 'the answer comes back into the chat in the helper\'s own voice (no AI name)', all.slice(-3).join(' || '));
  r = await ask(Q);
  T(/gutter sealant/.test(r) && !/KELSON AI/.test(r), 'same question again → answered at once from what was learned', r);
  T((await asks()).length === 2, 'and not sent again');
  r = await ask('where is the answer?'); T(/(not waiting on any answer|Still working on|No answer yet)/.test(r) && !/Scan button/.test(r), '"where is the answer?" → answer status, not a how-to', r);
  // Settings switch off → nothing is sent
  await p.evaluate(() => localStorage.setItem('kw-zask', 'off'));
  r = await ask('what colour should my store signboard be'); T((await asks()).length === 2 && !/get back to you/.test(r), 'switch off → not sent', r);
  // the terminal answered with an icon menu (owner, 2026-12-23): the next "2" in the chat picks from it
  { const a2 = await asks(); await p.evaluate(([path]) => { const d = window.__store.get(path); d.items.push({ id: 'qm1', at: new Date().toISOString(), kind: 'ask', text: 'stock', lang: 'en', status: 'answered', by: 'KELSON menu', subj: 'stock', reply: "What would you like to know about Stock?\n1. How does it work?\n2. What's in my stock?\nType or say the number or the name in the chat." }); window.__store.set(path, d); }, [a2[0].path]);
    await p.evaluate(() => document.getElementById('dlg').close()); await p.waitForTimeout(500); await openChat(); await p.waitForTimeout(2500);
    const chips = await p.locator('#zChips .zchip').allInnerTexts(); T(chips.some((c) => /Fast moving/.test(c)), 'terminal menu arrives with its choices as chips', JSON.stringify(chips));
    r = await ask('2'); T(/📦|products/.test(r) && !/What would you like/.test(r), 'then "2" → What\'s in my stock', r); }
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

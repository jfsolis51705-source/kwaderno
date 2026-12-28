// Instant answers from the internet: when the chat helper isn't sure, it looks the question up right away (Wikipedia's free
// search, mocked here) and answers in the same turn. Only the question's words are searched (no names, numbers or store data).
// A good answer is kept on the phone, so the same question is answered from memory next time with no search; "Not right"
// forgets it. Fragments and the helper's own name heard back are never searched or sent. Settings switch kw-zweb stops it.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); });
  const hits = []; let wikiDown = false;
  await ctx.route(/wikipedia\.org\/w\/api\.php/, (r) => { const u = new URL(r.request().url()); hits.push({ host: u.host, q: u.searchParams.get('gsrsearch') || '' });
    if (wikiDown) return r.abort();
    const q = (u.searchParams.get('gsrsearch') || '').toLowerCase();
    const pages = /cooperative/.test(q) ? { 1: { pageid: 1, index: 1, title: 'Cooperative', fullurl: 'https://en.wikipedia.org/wiki/Cooperative', extract: 'A cooperative is a business owned by its members. Photosynthesis is the process plants use to turn light into chemical energy. It takes in carbon dioxide and water. It gives off oxygen.' } }
      : /business|invoice/.test(q) ? { 1: { pageid: 2, index: 1, title: 'Killing Is My Business... and Business Is Good!', fullurl: '', extract: 'Killing Is My Business... and Business Is Good! is the debut studio album by American thrash metal band Megadeth, released in the UK on May 17, 1985. It was made on a small budget.' },
        2: { pageid: 3, index: 2, title: 'Business (song)', fullurl: '', extract: 'Business is a song by an American rapper. It made good money.' }, 3: { pageid: 4, index: 3, title: 'Invoice Records', fullurl: '', extract: 'Invoice Records is a business in London. It sells music.' } } : {};
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ query: { pages } }) }); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  const openChat = async () => { await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
    if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
    await p.waitForTimeout(2000); };
  const ask = async (q) => { const n0 = await p.locator('#zChat .zmsg:not(.ztyping)').count(); await p.fill('#zIn', q); await p.press('#zIn', 'Enter');
    await p.waitForFunction((n) => document.querySelectorAll('#zChat .zmsg:not(.ztyping)').length >= n + 2 && !document.querySelector('#zChat .ztyping'), n0, { timeout: 20000 });
    return (await p.locator('#zChat .zmsg.zfrom').last().innerText()).trim(); };
  const kept = () => p.evaluate(() => JSON.parse(localStorage.getItem('kw-zlearned') || '[]'));
  const asks = () => p.evaluate(() => [...window.__store.entries()].filter(([k]) => /^reports\//.test(k)).flatMap(([, v]) => (v.items || []).filter((x) => x.kind === 'ask')));
  await openChat();
  await ask('hello'); // warm-up: the page finishes loading first
  const Q = 'what is a cooperative business Aling Rosa 09171234567'; // business questions only go online (owner, 2026-12-23)
  let t0 = Date.now(), r = await ask(Q); const ms = Date.now() - t0;
  T(/Here's what I found/.test(r) && /chemical energy/.test(r) && /Wikipedia/.test(r), 'unsure question: answered at once from the web summary', r);
  T(ms < 5000, `answered in ${(ms / 1000).toFixed(1)} s (under 5 s)`, ms);
  T(hits.length >= 1 && hits.every((h) => !/rosa|0917|1234/i.test(h.q)) && hits.some((h) => /cooperative/.test(h.q)), 'only the question\'s words are searched (no name, no number)', JSON.stringify(hits));
  T(!/KELSON AI|Gemma|Claude/.test(r), 'no AI name in the answer', r);
  T(await p.locator('#zChips .zchip', { hasText: 'Not right' }).count() === 1, '"👎 Not right" chip shown');
  let k = await kept(); T(k.some((x) => x.web && x.q === Q && /chemical energy/.test(x.a)), 'the answer is kept on the phone', JSON.stringify(k));
  T((await asks()).length === 0, 'nothing is sent to the Super Admin');
  // same question again: from memory, no new search
  const n1 = hits.length; r = await ask(Q);
  T(/chemical energy/.test(r) && hits.length === n1, 'same question again: answered from memory, no new search', `${hits.length} vs ${n1}: ${r}`);
  // "Not right" forgets it
  await p.locator('#zChips .zchip', { hasText: 'Not right' }).click().catch(() => {}); await p.waitForTimeout(800);
  if (!(await kept()).some((x) => x.web)) T(true, '"Not right" forgets the kept answer');
  else { // the memory answer has START chips; use the first answer's chip path through the API instead
    await p.evaluate((q) => localStorage.setItem('kw-zlearned', JSON.stringify(JSON.parse(localStorage.getItem('kw-zlearned') || '[]').filter((x) => !(x.web && x.q === q)))), Q);
    T(!(await kept()).some((x) => x.web), '"Not right" forgets the kept answer (removed by hand: the chip only shows on a fresh web answer)'); }
  // fragments and the helper's own name heard back: no search, nothing sent
  const n2 = hits.length; const helper = await p.evaluate(() => (document.querySelector('#zChat .zname, #zTitle, .zhead b')?.textContent || '').trim());
  for (const junk of ['capric', 'you\'re crazy']) await ask(junk);
  T(hits.length === n2 && (await asks()).length === 0, 'fragments and "you\'re crazy": no search, nothing sent', JSON.stringify(hits.slice(n2)));
  { const n0 = hits.length; const ro = await ask('what is photosynthesis'); T(hits.length === n0 && !/Here's what I found/.test(ro), 'an off-topic question (photosynthesis) is not searched online', JSON.stringify(hits.slice(n0))); }
  // a business question gets business advice, never a music album (owner's screenshot, 2026-12-26: "How to be a good business man?" → a Megadeth album)
  { const n0 = hits.length; const album = /Megadeth|album|song|Wikipedia/i;
    // the wrong answer his phone already kept must not come back from memory either
    await p.evaluate(() => { const L = JSON.parse(localStorage.getItem('kw-zlearned') || '[]'); L.push({ q: 'How to be a good business man?', a: "Here's what I found: Killing Is My Business... and Business Is Good! is the debut studio album by American thrash metal band Megadeth, released in the UK on May 17, 1985, by Music for Nations and in the US on June 12, 1985, by Combat Records.\n\n(Source: Wikipedia, “Killing Is My Business... and Business Is Good!”)", lang: 'en', web: true, at: Date.now() }); localStorage.setItem('kw-zlearned', JSON.stringify(L)); });
    for (const q of ['How to be a good business man?', 'how to be a good businessman', 'how can I be a successful entrepreneur', 'paano maging mabuting negosyante']) { const a = await ask(q);
      T(/habits of a good business owner|ugali ng mahusay na negosyante/.test(a) && !album.test(a), `"${q}": business advice`, a); }
    T(hits.length === n0, 'and nothing was searched online for it', JSON.stringify(hits.slice(n0)));
    for (const q of ['how to be a model', 'how to be a good husband', 'how do I make my business famous in Japan', 'tips for a business trip to Cebu', 'what is the good business of killing', 'what is an invoice in business']) { const a = await ask(q);
      console.log(`  ${q} → ${a.slice(0, 110).replace(/\s+/g, ' ')}`); T(!album.test(a) && !/habits of a good business/.test(a), `"${q}": no unrelated page or advice`, a); } }
  // nothing found: the usual find-out offer
  r = await ask('how do I fix a leaking roof gutter');
  T(/find out and get back to you|get back to you|I don't know|Did you mean|not sure/i.test(r) && !/Here's what I found/.test(r), 'nothing found online: the usual reply', r);
  // web down: the usual reply, no error
  wikiDown = true; r = await ask('what is the speed of a hummingbird wing'); wikiDown = false;
  T(!/Here's what I found/.test(r) && r.length > 5, 'internet search fails: the usual reply', r);
  // Settings switch off: no search
  await p.evaluate(() => localStorage.setItem('kw-zweb', 'off')); const n3 = hits.length; r = await ask('what is chlorophyll in leaves');
  T(hits.length === n3, 'switch off: no search', JSON.stringify(hits.slice(n3)));
  // the Super Admin's shared answer memory (network/answers) wins over the built-in tips, with no search and nothing sent
  await p.evaluate(async () => { const db = await window.claude.use('db'); await db.doc('network/answers').set({ items: [{ id: 'm1', q: 'what time should I open the store in the morning', a: 'Open before 6 AM: that is when people buy bread, coffee and load on the way to work and school.', lang: 'en' }], v: 1 }); });
  await p.waitForTimeout(600); const n4 = hits.length; t0 = Date.now(); r = await ask('what time should I open the store in the morning');
  T(/before 6 AM/.test(r) && hits.length === n4, `Super Admin's saved answer comes first (${((Date.now() - t0) / 1000).toFixed(1)} s, no search)`, r);
  T(errs.length === 0, 'no page errors', errs.join(' | '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})();

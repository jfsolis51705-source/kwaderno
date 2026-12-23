// KELSON icon menus in the Super Admin terminal (owner, 2026-12-23): the phone's own menu list. A store question that is only an icon's name gets the menu
// at once (no Gemma 4); a question naming an icon gives Gemma 4 that icon's facts; typed chat "stock" → menu, then "2" picks. Here: the matching itself.
// Run: node admin-terminal/menutest.js http://localhost:<port>/index.html
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); let fails = 0;
  const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  await p.goto(process.argv[2]); await p.waitForTimeout(2000);
  const r = await p.evaluate(() => { const M = window.__kwMenus; return {
    n: M.count(), bare: ['stock', 'my stock', 'reports', 'utang', 'tungkol sa utang', 'laporan', 'scanner', 'kitchen', 'POS?'].map((q) => M.find(q)),
    notBare: ['how do I add stock to my store today please', 'what is cash flow', 'hello', 'report'].map((q) => M.find(q)),
    ment: M.mentions('paano gumagana ang utang at ang reports?'), menuTl: M.menu('credit', 'tl'), menuId: M.menu('stock', 'id'), menuEn: M.menu('stock', 'en'),
    picks: [['stock', '2'], ['stock', 'two'], ['stock', 'fast moving'], ['stock', 'Cepat laku'], ['reports', '3'], ['stock', 'nine'], ['stock', 'what is the weather like']].map(([k, q]) => M.pick(k, q)),
    facts: M.facts(['credit'], 'en') }; });
  console.log(JSON.stringify(r).slice(0, 600));
  T(r.n === 14, '14 icons embedded', r.n);
  T(JSON.stringify(r.bare) === JSON.stringify(['stock', 'stock', 'reports', 'credit', 'credit', 'reports', 'scan', 'kitchen', 'pos']), 'bare icon names (EN/TL/ID, fillers) → their menu', JSON.stringify(r.bare));
  T(r.notBare.every((x) => x === null), 'longer questions, other topics and a bare "report" are not menus', JSON.stringify(r.notBare));
  T(r.ment.includes('credit') && r.ment.includes('reports'), 'a question naming icons → their facts go to Gemma 4', JSON.stringify(r.ment));
  T(/^Ano ang gusto mong malaman tungkol sa/.test(r.menuTl) && /\n1\. /.test(r.menuTl), 'Tagalog menu text', r.menuTl);
  T(/^Apa yang ingin Anda ketahui tentang Stok/.test(r.menuId), 'Bahasa menu text', r.menuId);
  T(/Fast moving/.test(r.menuEn) && /7\. Expiring soon/.test(r.menuEn), 'English menu lists the same 7 stock choices as the phone', r.menuEn);
  T(JSON.stringify(r.picks) === JSON.stringify([1, 1, 2, 2, 2, -1, -1]), 'picks by number, word or name in any language', JSON.stringify(r.picks));
  T(/Credit icon/.test(r.facts) && /Record payment/.test(r.facts), 'facts carry the how-it-works text', r.facts);
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0); })();

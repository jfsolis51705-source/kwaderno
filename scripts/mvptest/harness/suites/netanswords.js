// Super Admin saved questions (owner, 2026-12-23: "make all questions word by word a trigger to answer 10 answer random"): any wording, any word
// order, finds the saved question; its 10 answers come in a shuffled order, all 10 before any repeats. Unrelated questions find nothing.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 400))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-autospeak', '0'); localStorage.setItem('kw-zweb', 'off'); localStorage.setItem('kw-tour-after', '1'); });
  const p = await ctx.newPage(); p.setDefaultTimeout(20000);
  await p.goto('http://localhost:8765/' + (process.env.PAGE || 'phone-test.html') + '#home'); await p.waitForTimeout(2500);
  const Q = { m1: 'how do I back up my store data', m2: 'what is the best time to restock soft drinks', m3: 'can I give discounts to senior citizens', m4: 'how to print a receipt with bluetooth printer', m5: 'where can I see my staff attendance', m6: 'gago', m7: 'how many branches can I open', m8: 'how do I remove a product', m9: 'how to find a product by barcode', m10: 'what to do when there is no internet', m11: 'how to check my profit', m12: 'where can I see yesterday sales' };
  await p.evaluate(async (Q) => { const db = await window.claude.use('db'); const items = Object.entries(Q).map(([id, q]) => ({ id, q, a: id + ' answer 1', alts: Array.from({ length: 10 }, (_, i) => `${id} answer ${i + 1}`), lang: 'en', at: new Date().toISOString() }));
    await db.doc('network/answers').set({ items, v: 2 }); }, Q); await p.waitForTimeout(1500);
  await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
  if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
  await p.waitForTimeout(1500);
  const pos = [['store data back up how', 'm1'], ['backup my data', 'm1'], ['back up store', 'm1'], ['restock soft drinks best time', 'm2'], ['when to restock soft drinks?', 'm2'], ['soft drinks restock', 'm2'],
    ['senior citizens discounts', 'm3'], ['discount for senior citizens can i give', 'm3'], ['give senior discounts', 'm3'], ['bluetooth printer receipt', 'm4'], ['print receipt bluetooth', 'm4'], ['printer bluetooth how to print', 'm4'],
    ['staff attendance where', 'm5'], ['see staff attendance', 'm5'], ['attendance of my staff', 'm5'],
    ['please tell me how i can back up all my store data today', 'm1'], ['is there a best time when i should restock my soft drinks', 'm2'], ['my staff attendance where can i see it in the app', 'm5'],
    ['receipt printer bluetooth not sure how to print it', 'm4'], ['senior citizens want a discount can i give it to them', 'm3']];
  const neg = ['what is cash flow', 'sales today', 'how to use the pos', 'my best sellers', 'tell me a joke'];
  let okP = 0, okN = 0; const miss = [];
  for (const [q, id] of pos) { const r = await p.evaluate((q) => window.__kwNetAnsTest(q), q); if (r && r.id === id) okP++; else miss.push(q + ' → ' + (r ? r.id : 'none')); }
  for (const q of neg) { const r = await p.evaluate((q) => window.__kwNetAnsTest(q), q); if (!r) okN++; else miss.push(q + ' → ' + r.id + ' (should be none)'); }
  console.log(`MEASURE found ${okP}/${pos.length} wordings, ${okN}/${neg.length} unrelated left alone`); if (miss.length) console.log('MISSES ' + miss.join(' | '));
  T(okP >= pos.length - 2 && okN === neg.length, 'saved questions found word by word, any order; unrelated ones left alone', miss.join(' | '));
  // the Taglish word list (owner, 2026-12-23: "Add Taglish to chat"): saved questions typed in English, asked in Tagalog, texting or other words
  const tg = [['paano tanggalin ang paninda', 'm8'], ['pano mag delete ng item', 'm8'], ['hanapin produkto sa barcode', 'm9'], ['search item by barcode', 'm9'], ['walang signal ano gagawin', 'm10'],
    ['wifi down what to do', 'm10'], ['tingnan tubo ko', 'm11'], ['benta kahapon saan makita', 'm12'], ['iprint resibo bluetooth', 'm4'], ['tingnan attendance ng staff', 'm5']];
  const tgRun = async (off) => { let ok = 0; const ms = []; for (const [q, id] of tg) { const r = await p.evaluate(([q, off]) => { window.__kwTglOff = off; return window.__kwNetAnsTest(q); }, [q, off]); if (r && r.id === id) ok++; else ms.push(q + ' → ' + (r ? r.id : 'none')); } return [ok, ms]; };
  const [tb, mb] = await tgRun(true), [ta, ma] = await tgRun(false); await p.evaluate(() => { window.__kwTglOff = false; });
  const negT = []; for (const q of neg) { const r = await p.evaluate((q) => window.__kwNetAnsTest(q), q); if (r) negT.push(q + ' → ' + r.id); }
  console.log(`MEASURE Taglish/texting/other words: before ${tb}/${tg.length}, after ${ta}/${tg.length}; unrelated still left alone: ${neg.length - negT.length}/${neg.length}`); if (ma.length) console.log('MISSES ' + ma.join(' | '));
  T(ta > tb && !negT.length, 'the Taglish word list helps find saved answers asked in Tagalog or texting, unrelated ones still left alone', JSON.stringify({ tb, ta, ma, negT }));
  const seen = []; for (let i = 0; i < 10; i++) { const r = await p.evaluate(() => window.__kwNetAnsTest('branches how many open')); seen.push(r && r.a); }
  T(new Set(seen).size === 10, 'the 10 saved answers all come once, in a random order, before any repeats', JSON.stringify(seen));
  { const before = await p.locator('#zChat .zmsg.zfrom').count(); await p.fill('#zIn', 'Gago ka kc di ka nag iisip'); await p.press('#zIn', 'Enter'); await p.waitForTimeout(3500);
    const t = await p.locator('#zChat .zmsg.zfrom').last().innerText(), after = await p.locator('#zChat .zmsg.zfrom').count();
    T(after > before && /^m6 answer/.test(t), 'a bad word with a saved Super Admin reply ("Gago ka kc di ka nag iisip") gets that reply', t); }
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

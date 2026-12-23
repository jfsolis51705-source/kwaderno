// KELSON business knowledge (owner, 2026-12-23: "full knowledge … marketing, finance, accounting, sales, logistics, data analysis, data science,
// advance business, advance risk management self learning … if phone can't handle put it super admin"): the 200 business questions are found on
// the phone (English, Tagalog, Bahasa Indonesia, words shuffled), the chat answers them offline in the asker's language, the phrase notebook
// keeps a near-guess the owner accepted and forgets it on "mali/wrong", app questions still get the app answer, and KELSON AI (Gemma 4, a
// fake here) is handed the matching business notes.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '../../../..');
const BRIDGE = fs.readFileSync(path.join(ROOT, 'scripts/offline-edition/ai-bridge.js'), 'utf8');
const KB = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/kelson-faq/biz-kb.json'), 'utf8')).items;
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const shuffle = (s) => { const w = s.replace(/[?.!,]/g, '').split(/\s+/); for (let i = w.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [w[i], w[j]] = [w[j], w[i]]; } return w.join(' '); };
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 400))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); window.__asked = [];
    window.KelsonAI = { status: () => JSON.stringify({ capable: true, state: 'ready' }), hears: () => true,
      generate: (id, img, system, user) => { window.__asked.push({ system, user }); setTimeout(() => window.__kwAIev('done', id, 'Track cash in and out each day.'), 60); return 'queued'; }, stop() {}, download: () => 'ready', cancel() {}, remove() {} }; });
  await ctx.addInitScript({ content: BRIDGE });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
  if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
  await p.waitForFunction(() => window.__kwBiz, null, { timeout: 15000 });
  // 1) matcher
  const sets = { en: KB.map((x) => [x.id, x.q]), tl: KB.map((x) => [x.id, x.tl]), id: KB.map((x) => [x.id, x.qid]), enShuf: KB.map((x) => [x.id, shuffle(x.q)]), tlShuf: KB.map((x) => [x.id, shuffle(x.tl)]) };
  const res = await p.evaluate((sets) => { const out = {}; for (const [k, list] of Object.entries(sets)) { let top1 = 0, sure = 0; const miss = [];
      for (const [id, q] of list) { const m = window.__kwBiz.match(q); if (m[0]?.id === id) { top1++; if (m[0].score >= 0.6) sure++; } else miss.push(q + ' → ' + (m[0]?.q || '-')); }
      out[k] = { n: list.length, top1, sure, miss: miss.slice(0, 4) }; } return out; }, sets);
  for (const [k, r] of Object.entries(res)) { console.log(`  ${k}: right first ${r.top1}/${r.n}, sure ${r.sure}/${r.n}` + (r.miss.length ? '  misses: ' + r.miss.join(' | ') : ''));
    const need = k.endsWith('Shuf') ? 0.95 : 0.98; T(r.top1 / r.n >= need, `${k}: the right business question comes first in ≥${Math.round(need * 100)}%`, JSON.stringify(r)); }
  // 2) chat answers, offline, in the asker's language
  await p.evaluate(() => { localStorage.setItem('kw-zai', 'off'); });
  const askLast = async (q) => { const n0 = await p.locator('#zLog .zfrom').count(); await p.locator('#zIn').fill(q); await p.keyboard.press('Enter');
    await p.waitForFunction((n) => document.querySelectorAll('#zLog .zfrom').length > n && !document.querySelector('#zLog .ztyping'), n0, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(400);
    return p.evaluate(() => { const z = [...document.querySelectorAll('#zLog .zfrom')]; return z.length ? z[z.length - 1].textContent : ''; }); };
  const be = KB.find((x) => /break-even/i.test(x.q)), cf = KB.find((x) => /cash flow/i.test(x.q)), fifo = KB.find((x) => /FIFO/.test(x.q)), mk = KB.find((x) => /markup and margin/.test(x.q));
  let a = await askLast('what is the break even point'); T(a.includes(be.a[0].slice(0, 40)), 'chat: "what is the break even point" gets the break-even answer', a.slice(0, 200));
  a = await askLast('ano ang cash flow'); T(a.includes(cf.atl[0].slice(0, 40)), 'chat: a Tagalog question gets the Tagalog answer (cash flow)', a.slice(0, 200));
  a = await askLast('margin markup difference'); T(a.includes(mk.a[0].slice(0, 40)) || a.includes(mk.atl[0].slice(0, 40)), 'chat: shuffled words (markup vs margin) still find the answer', a.slice(0, 200));
  a = await askLast('how many sales today?'); T(!KB.some((x) => a.includes(x.a[0].slice(0, 40))), 'a question about the store\'s own numbers is not taken over by business notes', a.slice(0, 200));
  a = await askLast('how do I lock the POS?'); T(!KB.some((x) => a.includes(x.a[0].slice(0, 40))), 'an app question still gets the app answer, not a business note', a.slice(0, 200));
  // 3) phrase notebook: a near guess the owner carries on from is kept; "mali" forgets it
  const near = 'fifo why use';
  a = await askLast(near); const gotFifo = a.includes(fifo.a[0].slice(0, 30)); T(gotFifo, 'chat: a loose wording finds FIFO', a.slice(0, 200));
  await askLast('salamat'); let notes = await p.evaluate(() => window.__kwBiz.notes());
  T(notes.some((x) => x.id === fifo.id), 'the owner carried on: the wording is kept in the phrase notebook (kw-zphrases)', JSON.stringify(notes));
  a = await askLast(near); T(a.includes(fifo.a[0].slice(0, 30)), 'the same wording is answered from the notebook next time', a.slice(0, 200));
  await askLast('mali'); notes = await p.evaluate(() => window.__kwBiz.notes());
  T(!notes.some((x) => x.id === fifo.id), '"mali" right after forgets it', JSON.stringify(notes));
  // 3b) the owner's video: plain replies, talk about KELSON itself, no off-topic web search
  await p.evaluate(() => { window.__fetched = []; const f0 = window.fetch; window.fetch = (u, o) => { window.__fetched.push(String(u)); return f0(u, o); }; });
  a = await askLast('the store is doing fine'); T(/Good to hear/.test(a), 'chat: "the store is doing fine" gets a reply, not "I don\'t know"', a.slice(0, 200));
  a = await askLast('how is your system'); T(/KELSON is running fine/.test(a), 'chat: "how is your system" is about KELSON', a.slice(0, 200));
  a = await askLast('what is the latest update'); T(/updates itself|update/i.test(a) && !/Wikipedia/.test(a), 'chat: "what is the latest update" is about KELSON, no web search', a.slice(0, 200));
  a = await askLast('stop using wikipedia just focus the topic'); T(/stick to your store/.test(a), 'chat: "stop using wikipedia" is heard', a.slice(0, 200));
  a = await askLast('who won the basketball game last night'); const wk = await p.evaluate(() => window.__fetched.filter((u) => /wikipedia/.test(u)));
  T(!wk.length && !/Wikipedia/.test(a), 'an off-topic question is never searched on Wikipedia', wk.join(' ') + ' | ' + a.slice(0, 150));
  // 4) KELSON AI gets the business notes
  await p.evaluate(() => { localStorage.setItem('kw-zai', 'on'); window.__asked.length = 0; });
  await askLast('what is cash flow and how do I keep it healthy?'); await p.waitForTimeout(2500);
  const u = await p.evaluate(() => window.__asked.map((x) => x.user).join('\n---\n'));
  T(/BUSINESS KNOW-HOW/.test(u) && /cash flow/i.test(u), 'KELSON AI (Gemma 4) is handed the matching business notes', u.slice(0, 400));
  // the PDFs are Gemma 4's chat knowledge (owner, 2026-12-23): the English Reading & Reply Guide's rules go with every question,
  // and a question naming an icon also gets that icon's menu and how-it-works text
  T(/HOW TO READ AND REPLY/.test(u) && /Answer the exact question first/.test(u) && /Read to the end before answering/.test(u), 'Gemma 4 gets the English Reading & Reply Guide rules', u.slice(0, 300));
  const nt = await p.evaluate(() => window.__kwGemmaNotes('paano ba ang utang list ng suki ko'));
  T(/Credit icon/.test(nt.icons) && /Record payment/.test(nt.icons), 'a question naming an icon gives Gemma 4 that icon\'s menu and how-it-works', JSON.stringify(nt).slice(0, 400));
  T(u.length < 9000, 'the notes stay small for the phone (' + u.length + ' chars)', u.length);
  T(!errs.length, 'no page errors', errs.join(' | '));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0); })();

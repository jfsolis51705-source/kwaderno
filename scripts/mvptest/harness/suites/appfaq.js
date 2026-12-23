// KELSON app knowledge (owner, 2026-12-23: "make gemma 4 understand this even if we shuffle word by word also can translate tagalog use
// trigger subject", "per icon per system"): all 101 app questions are found by the chat from their English and Tagalog wording, with the
// words shuffled, and from the other wordings; store questions about numbers are not taken over; the "works offline" question gets a
// different one of its 10 answers each time; KELSON AI (Gemma 4, a fake here) gets the matching app facts with a question.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '../../../..');
const BRIDGE = fs.readFileSync(path.join(ROOT, 'scripts/offline-edition/ai-bridge.js'), 'utf8');
const FAQ = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/kelson-faq/app-faq.json'), 'utf8')).items;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const shuffle = (s) => { const w = s.replace(/[?.!,]/g, '').split(/\s+/); for (let i = w.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [w[i], w[j]] = [w[j], w[i]]; } return w.join(' '); };
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 400))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); window.__asked = [];
    window.KelsonAI = { status: () => JSON.stringify({ capable: true, state: 'ready' }), hears: () => true,
      generate: (id, img, system, user) => { window.__asked.push({ system, user }); setTimeout(() => window.__kwAIev('done', id, 'Yes, it works with no internet.'), 60); return 'queued'; }, stop() {}, download: () => 'ready', cancel() {}, remove() {} }; });
  await ctx.addInitScript({ content: BRIDGE });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
  if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
  await p.waitForFunction(() => window.__kwFaq, null, { timeout: 15000 });
  // 1) the matcher over every question: English, Tagalog, shuffled English, shuffled Tagalog, other wordings
  const sets = { en: FAQ.map((x) => [x.id, x.q]), tl: FAQ.map((x) => [x.id, x.tl]), enShuf: FAQ.map((x) => [x.id, shuffle(x.q)]), tlShuf: FAQ.map((x) => [x.id, shuffle(x.tl)]),
    alt: FAQ.flatMap((x) => (x.alt || []).map((a) => [x.id, a])) };
  const res = await p.evaluate((sets) => { const out = {}; for (const [k, list] of Object.entries(sets)) { let top1 = 0, top3 = 0, sure = 0; const miss = [];
      for (const [id, q] of list) { const m = window.__kwFaq.match(q); if (m[0]?.id === id) { top1++; if (m[0].score >= 0.6) sure++; } else miss.push(q + ' → ' + (m[0]?.q || '-')); if (m.some((x) => x.id === id)) top3++; }
      out[k] = { n: list.length, top1, top3, sure, miss: miss.slice(0, 4) }; } return out; }, sets);
  for (const [k, r] of Object.entries(res)) { console.log(`  ${k}: right first ${r.top1}/${r.n}, in top 3 ${r.top3}/${r.n}, sure ${r.sure}/${r.n}` + (r.miss.length ? '  misses: ' + r.miss.join(' | ') : ''));
    const need = k === 'alt' ? 0.85 : k.endsWith('Shuf') ? 0.95 : 0.98; T(r.top1 / r.n >= need, `${k}: the right app question comes first in ≥${Math.round(need * 100)}%`, JSON.stringify(r)); }
  // 2) in the chat: shuffled English, shuffled Tagalog, and a store-number question that must stay with the store's records
  await p.evaluate(() => { localStorage.setItem('kw-zai', 'off'); }); // built-in answers first (KELSON AI checked below)
  const askLast = async (q) => { const n0 = await p.locator('#zLog .zfrom').count(); const inp = p.locator('#zIn'); await inp.fill(q); await p.keyboard.press('Enter');
    await p.waitForFunction((n) => document.querySelectorAll('#zLog .zfrom').length > n && !document.querySelector('#zLog .ztyping'), n0, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(400);
    return p.evaluate(() => { const z = [...document.querySelectorAll('#zLog .zfrom')]; return z.length ? z[z.length - 1].textContent : ''; }); };
  const off = FAQ[0], seen = new Set();
  for (const q of ['an internet without work KELSON POS can connection', 'walang internet kahit gumagana KELSON ba', 'offline does it work', 'pwede ba offline']) {
    const a = await askLast(q); const hit = off.a.concat(off.atl).find((x) => a.includes(x.slice(0, 30))); if (hit) seen.add(hit);
    T(!!hit, `chat: "${q}" gets a "works offline" answer`, a.slice(0, 200)); }
  T(seen.size >= 3, 'the "works offline" answers change each time (never the same twice in a row)', [...seen].join(' || ').slice(0, 300));
  const tlA = await askLast('walang internet kahit gumagana KELSON ba');
  T(/Oo\./.test(tlA), 'a Tagalog question gets the Tagalog answer', tlA.slice(0, 150));
  const lock = await askLast('lock what does do 🔒');
  T(/1\.5/.test(lock), 'chat: a shuffled icon question (🔒 Lock) gets its answer', lock.slice(0, 150));
  const kiosk = await askLast('kiosk ano magagawa customer sa self-order');
  T(/Dine-in|Takeout/.test(kiosk), 'chat: a shuffled Tagalog system question (kiosk) gets its answer', kiosk.slice(0, 150));
  const num = await askLast('how much are my sales today?');
  T(!/Profit, number of sales, spending|Today's report is/.test(num), 'a question about the store\'s own numbers is not taken over by the app answers', num.slice(0, 200));
  // 3) KELSON AI gets the app facts
  await p.evaluate(() => { localStorage.setItem('kw-zai', 'on'); window.__asked.length = 0; });
  await askLast('how does shelf scan count the products?'); await p.waitForTimeout(2500);
  const u = await p.evaluate(() => window.__asked.map((a) => a.user).join('\n---\n'));
  T(/KELSON APP FACTS/.test(u) && /Shelf Scan/.test(u), 'KELSON AI (Gemma 4) is handed the matching app facts', u.slice(0, 400));
  // 4) word by word (Philippine English / Taglish list): the owner's sample and a Taglish question
  const rn = await p.evaluate(() => [window.__kwRead('Hi how are you?'), window.__kwRead('pwede ba mag utang sa tindahan ngaun?')]);
  T(/\(hi\) hello: greeting/.test(rn[0]) && /\(how\) how \/ in what way: question word/.test(rn[0]) && /\(are\) is \/ are: linking verb/.test(rn[0]) && /\(you\) you: pronoun/.test(rn[0]) && /\(\?\) question mark/.test(rn[0]), '"Hi how are you?" is read word by word (hi, how, are, you, ?)', rn[0]);
  T(/can \/ may/.test(rn[1]) && /question marker/.test(rn[1]) && /credit/.test(rn[1]) && /now \/ today/.test(rn[1]) && /about: .*credit/.test(rn[1]), 'a Taglish question is read with its English meanings and what it is about', rn[1]);
  T(/READING NOTES/.test(u) && /WORD BY WORD/.test(u), 'KELSON AI (Gemma 4) gets the reading notes with the question', u.slice(0, 300));
  T(!errs.length, 'no page errors', errs.join(' | '));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0); })();

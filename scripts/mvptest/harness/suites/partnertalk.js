// 📞 Live talk (owner, 2026-12-22; a fresh design): a business partner on a live call, Gemma 4 only. The phone's KELSON AI is a fake
// (window.KelsonAI) that "hears" the WAV and streams its reply; ai-bridge.js is the real bridge. The mic is fed made-up audio frames
// straight into the voice detector. Checks: instructions before the audio, hidden tone tag never spoken, tone sets the pace, phrase-by-
// phrase speaking while the reply streams, lane routing, barge-in (voice stops, the answer is stopped), no Gemma → a clear note.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const BRIDGE = fs.readFileSync(path.join(process.env.ROOT || path.join(__dirname, '../../../..'), 'scripts/offline-edition/ai-bridge.js'), 'utf8');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  async function open(withAI) { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvreal', 'off');
      window.__said = []; window.__cancels = 0; window.__stops = 0;
      const sy = { speaking: false, pending: false, getVoices: () => [], speak(u) { window.__said.push({ text: u.text, rate: u.rate, pitch: u.pitch }); setTimeout(() => u.onend && u.onend(), 400); }, cancel() { window.__cancels++; }, addEventListener() {}, removeEventListener() {} };
      Object.defineProperty(window, 'speechSynthesis', { value: sy, configurable: true });
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error('no mic in the test')); });
    if (withAI) { await ctx.addInitScript(() => { window.__aiAsked = [];
        window.__reply = "[TONE:URGENT] That's stressful, I get it. Check your margin and your kasbon list today, because profit and cash are not the same. How much is out on credit?\nHEARD: I sold a lot but I have no money and my kasbon is big";
        const DEEP = "[TONE:CALM] Before any loan, make sure six months of the first store's profit can pay it on its own. Want to run the numbers together?";
        window.KelsonAI = { status: () => JSON.stringify({ capable: true, state: 'ready' }), hears: () => true,
          generate: (id, audio, system, user) => { window.__aiAsked.push({ audio: String(audio).slice(0, 22), alen: String(audio).length, system, user }); let i = 0; const REPLY = /^<\|think\|>/.test(system) ? DEEP : window.__reply;
            const tick = () => { i = Math.min(REPLY.length, i + 12); window.__kwAIev('partial', id, REPLY.slice(0, i)); if (i < REPLY.length) setTimeout(tick, 30); else window.__kwAIev('done', id, REPLY); }; setTimeout(tick, 40); return 'queued'; },
          stop() { window.__stops++; }, download: () => 'started', cancel() {}, remove() {} }; });
      await ctx.addInitScript({ content: BRIDGE }); }
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500); return [ctx, p]; }
  async function openTalk(p) { await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
    if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
    await p.waitForTimeout(1500); await p.locator('#zPlus').click(); await p.locator('#zLive').click(); await p.waitForTimeout(800); }
  // made-up mic audio: 1.3 s of room noise, 0.9 s of "voice", 1 s of quiet, in 1024-sample frames at 48 kHz
  const feed = (p, plan) => p.evaluate(async (plan) => { const L = window.__kwLiveTalk; let k = 7;
    const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647) * 2 - 1;
    for (const [ms, amp] of plan) for (let t = 0; t < ms; t += 1024 / 48) { const x = new Float32Array(1024); for (let i = 0; i < 1024; i++) x[i] = amp * (amp > 0.05 ? Math.sin(i / 6) * 0.8 + rnd() * 0.2 : rnd()); L.frame(x, 48000); }
  }, plan);
  // 1) pure parts: tone tag, HEARD split, phrases, lanes
  let [ctx, p] = await open(true); await openTalk(p);
  T(await p.locator('#ltCall').isVisible(), 'Live talk opens from the chat ＋ menu as a full-screen call');
  await p.locator('#ltEnd').click(); T(await p.locator('#zCall').isVisible(), 'a 📞 Live button sits in the chat header');
  await p.locator('#zCall').click(); await p.waitForTimeout(600); T(await p.locator('#ltCall').isVisible(), '📞 opens Live talk in one tap');
  const pure = await p.evaluate(() => { const L = window.__kwLiveTalk;
    return { a: L.parse('[TONE:WARM] Nice one, let us do it.\nHEARD: we sold out'), b: L.parse('[TON'), c: L.chunks('Okay. Run a bundle from 3 to 5 pm for the kids, and count it. Want'), lanes: [L.lane('my customer says too expensive'), L.lane('what is my gross margin and cogs'), L.lane('should I take a loan for capital'), L.lane('how do I get more facebook followers promo'), L.lane('hello')] }; });
  T(pure.a.tone === 'WARM' && pure.a.say === 'Nice one, let us do it.' && pure.a.heard === 'we sold out', 'hidden tone tag and HEARD are taken out of the spoken text', JSON.stringify(pure.a));
  T(pure.b.say === '', 'a half-arrived tag is never spoken', JSON.stringify(pure.b));
  T(pure.c.out.length === 3 && pure.c.out[0] === 'Okay.' && /kids,$/.test(pure.c.out[1]) && pure.c.out[2] === 'and count it.', 'speaks sentence by sentence and at commas after 4+ words', JSON.stringify(pure.c));
  const capT = await p.evaluate(() => [window.__kwLiveTalk.cap('One. Two two. Three three three. Four.', 3, 50), window.__kwLiveTalk.cap('A b c d e f. G h i j k l m n o p q r s t u v w x y z a b c d e f g h i j k l m n o p q r s t.', 2, 20)]);
  T(capT[0] === 'One. Two two. Three three three.' && capT[1] === 'A b c d e f.', 'the app keeps the length rule itself (sentences and words)', JSON.stringify(capT));
  T(pure.lanes.join() === 'SALES,ACCOUNTING,FINANCE,MARKETING,BUSINESS', 'router picks the lane from keywords (business when none)', pure.lanes.join());
  // 2) one turn on the phone's Gemma 4
  await p.evaluate(() => { window.__kwLiveTalk.st.engine = 'phone'; window.__kwLiveTalk.st.state = 'listening'; });
  await feed(p, [[1300, 0.003], [900, 0.4], [1000, 0.003]]);
  await p.waitForFunction(() => window.__aiAsked.length === 1, null, { timeout: 5000 }).catch(() => {});
  const q = await p.evaluate(() => window.__aiAsked[0] || {});
  T(q.audio === 'data:audio/wav;base64,' && q.alen > 30000, 'the voice goes to Gemma 4 as a 16 kHz WAV recording', q.audio + ' ' + q.alen);
  T(q.user === '' && /\[TONE:URGENT\]/.test(q.system) && /2 short sentences/.test(q.system), 'instructions come first (system), then the audio; no text after the audio', String(q.user).slice(0, 80));
  T(!/think/i.test(q.system) && !/Claude|Gemma|Anthropic|Google/.test(q.system), 'thinking stays off and no model or company is named in the prompt');
  const firstSaid = await p.waitForFunction(() => window.__said.length >= 1 && document.getElementById('ltZ').textContent.length < 140 ? window.__said[0] : null, null, { timeout: 4000 }).then((h) => h.jsonValue()).catch(() => null);
  T(firstSaid && /stressful/.test(firstSaid.text), 'the first phrase is spoken while the reply is still streaming', JSON.stringify(firstSaid));
  await p.waitForTimeout(1500);
  const said = await p.evaluate(() => window.__said);
  T(said.length >= 3 && said.every((s) => !/TONE|HEARD|\[/.test(s.text)), 'phrase by phrase, and the tag or HEARD is never said', JSON.stringify(said.map((s) => s.text)));
  T(said.every((s) => Math.abs(s.rate - 0.9) < 0.001 && s.pitch === 1), 'URGENT tone → slower pace (0.9), pitch untouched', JSON.stringify(said.map((s) => s.rate)));
  const cap = await p.evaluate(() => ({ me: document.getElementById('ltMe').textContent, z: document.getElementById('ltZ').textContent, lane: document.getElementById('ltLane').textContent, st: window.__kwLiveTalk.st.lane }));
  T(/no money/.test(cap.me) && /kasbon/.test(cap.z) && !/HEARD|TONE/.test(cap.z), 'captions: what Gemma heard and the reply', JSON.stringify(cap));
  T(cap.st === 'ACCOUNTING', 'the next turn is routed to the accounting playbook from what was heard', cap.st);
  // owner's phone video (2026-12-22): room sound while the phone was still working out the answer cut it off every time, so nothing was ever said
  await p.evaluate(() => { window.__cancels = 0; window.__kwLiveTalk.st.speaking = 0; window.__kwLiveTalk.st.state = 'thinking'; });
  await feed(p, [[900, 0.5]]);
  const th = await p.evaluate(() => ({ c: window.__cancels, s: window.__kwLiveTalk.st.state }));
  T(th.s === 'thinking' && th.c === 0, 'while the phone works out the answer, sound does not cut it off (a slow phone gets to finish)', JSON.stringify(th));
  // 3) barge-in: the owner talks over the partner
  await p.evaluate(() => { window.__cancels = 0; window.__kwLiveTalk.st.speaking = 1; window.__kwLiveTalk.st.state = 'speaking'; });
  await feed(p, [[400, 0.5]]);
  const bi = await p.evaluate(() => ({ c: window.__cancels, s: window.__kwLiveTalk.st.state }));
  T(bi.c >= 1 && bi.s === 'hearing', 'barge-in: talking over the partner stops its voice at once and listens', JSON.stringify(bi));
  const sys2 = await p.evaluate(() => window.__kwLiveTalk.system('ACCOUNTING', ''));
  T(/Focus: ACCOUNTING/.test(sys2) && !/Focus: SALES/.test(sys2) && (sys2.match(/^- /gm) || []).length <= 5, 'only the active playbook (≤5 rules + 1 example) is in the prompt');
  // 4) Fast Front / Smart Back: a strategy question also goes to the back brain (on a phone alone: Gemma 4 with thinking on)
  const dq = await p.evaluate(() => [window.__kwLiveTalk.deep('should I take a loan to open a second store', 'FINANCE'), window.__kwLiveTalk.deep('thank you po', 'BUSINESS')]);
  T(dq[0] === true && dq[1] === false, 'deep questions go to the back brain; small talk does not', JSON.stringify(dq));
  await p.evaluate(() => { window.__said = []; window.__aiAsked = []; window.__reply = "[TONE:CALM] Good question. A second store is a big step. What does the first one make a month?\nHEARD: should I take a loan to open a second store"; const L = window.__kwLiveTalk; L.st.speaking = 0; L.st.state = 'listening'; });
  await p.waitForTimeout(600); await feed(p, [[1300, 0.003], [900, 0.4], [1000, 0.003]]);
  await p.waitForFunction(() => window.__aiAsked.length >= 2 && /💡/.test(document.getElementById('ltZ').textContent), null, { timeout: 12000 }).catch(() => {});
  const bk = await p.evaluate(() => ({ asked: window.__aiAsked.map((a) => ({ think: /^<\|think\|>/.test(a.system), audio: !!a.audio, user: a.user.slice(0, 900) })), z: document.getElementById('ltZ').textContent, said: window.__said.map((s) => s.text) }));
  T(bk.asked.length === 2 && !bk.asked[0].think && bk.asked[1].think && !bk.asked[1].audio && /second store/.test(bk.asked[1].user), 'front answers first with thinking off; the back pass thinks, gets the words (no audio) and the quick answer', JSON.stringify(bk.asked));
  T(/^💡 Before any loan/.test(bk.z) && bk.said.some((t) => /six months/.test(t)), 'the back brain\'s follow-up is shown and spoken after the quick answer', JSON.stringify(bk));
  T(bk.said.findIndex((t) => /Good question/.test(t)) < bk.said.findIndex((t) => /six months/.test(t)), 'the quick answer is spoken before the follow-up', JSON.stringify(bk.said));
  // the owner talks while the back brain is still thinking: it is stopped (the phone has one worker)
  await p.evaluate(() => { window.__stops = 0; const L = window.__kwLiveTalk; L.st.back = 'gemma-think'; L.st.speaking = 0; L.st.state = 'listening'; });
  await feed(p, [[400, 0.4]]);
  const sb = await p.evaluate(() => ({ stops: window.__stops, back: window.__kwLiveTalk.st.back }));
  T(sb.back === '' && sb.stops >= 0, 'speaking while the back brain thinks stops the back pass', JSON.stringify(sb));
  await p.locator('#ltEnd').click(); T(!(await p.locator('#ltCall').count()), 'End call closes it');
  await ctx.close();
  // 4) no Gemma 4 here (browser, no computer Gemma): a clear note, never another AI
  [ctx, p] = await open(false); await openTalk(p); await p.waitForTimeout(1800);
  const note = await p.evaluate(() => (document.getElementById('ltState') || {}).textContent + ' | call:' + !!document.getElementById('ltCall') + ' ' + (document.getElementById('ltCall') || {}).dataset?.state + ' n=' + document.querySelectorAll('#ltCall').length + ' ' + document.getElementById('ltCall')?.parentElement?.tagName);
  T(/needs KELSON AI on the phone/.test(note), 'without Gemma 4 it says Live talk needs KELSON AI on the phone', note);
  await ctx.close();
  // 5) the phone has the app but no KELSON AI yet: Live talk fetches it right there, shows progress, and starts by itself when ready
  for (const mode of ['wifi', 'metered']) {
    const ctx2 = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx2.addInitScript((mode) => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-ai-auto', 'off');
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error('no mic in the test'));
      const S = { state: 'none', got: 0, total: 3398849280, size: 3398849280, metered: mode === 'metered', capable: false, canTry: true, ramGB: 3.7 }; window.__dl = [];
      window.KelsonAI = { status: () => JSON.stringify(S), hears: () => true, generate: () => 'queued', stop() {}, cancel() {}, remove() {}, retry() {},
        download: (data) => { window.__dl.push(data); if (S.metered && !data) return 'metered'; S.state = 'downloading'; const t = setInterval(() => { S.got += 1.2e9; if (S.got >= S.total) { S.got = S.total; S.state = 'ready'; clearInterval(t); } }, 900); return 'downloading'; } }; }, mode);
    await ctx2.addInitScript({ content: BRIDGE });
    const q = await ctx2.newPage(); q.on('pageerror', (e) => errs.push(e.message)); await q.goto('http://localhost:8765/phone-test.html#home'); await q.waitForTimeout(2500); await openTalk(q);
    if (mode === 'metered') { await q.waitForTimeout(800); const t1 = await q.locator('#ltState').innerText();
      T(/Wi-Fi/.test(t1) && await q.locator('#ltAiData').isVisible(), 'on mobile data: it waits for Wi-Fi and offers "Use mobile data" (the owner chooses)', t1);
      await q.locator('#ltAiData').click(); }
    await q.waitForTimeout(1200); const pct = await q.locator('#ltAiPct').innerText().catch(() => '');
    T(/%/.test(pct) && /GB/.test(pct), `${mode}: download starts from Live talk (even with auto-download paused) and shows progress`, pct);
    await q.waitForFunction(() => /microphone/i.test(document.getElementById('ltState')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
    const t2 = await q.evaluate(() => ({ s: document.getElementById('ltState').textContent, dl: window.__dl, hidden: document.getElementById('ltAi').hidden }));
    T(/microphone/i.test(t2.s) && t2.hidden, `${mode}: when KELSON AI is ready the call starts by itself (asks for the mic)`, JSON.stringify(t2));
    await ctx2.close(); }
  T(!errs.length, 'no page errors', errs.join(' | '));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();

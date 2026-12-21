// 📞 Live talk on a slow phone (the owner's phone, 2026-12-22: "Not working", no voice): KELSON AI's own engine takes seconds, does one job at a time
// and can't be stopped while it reads the sound. The owner says "hello?" again and again while waiting. The answer must still come, once.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const BRIDGE = fs.readFileSync(path.join(process.env.ROOT || path.join(__dirname, '../../../..'), 'scripts/offline-edition/ai-bridge.js'), 'utf8');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 500))); if (!c) fails++; };
  async function open() { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(() => { for (const [k, v] of [['kw-lang', 'en'], ['kw-welcome-seen', '1'], ['kw-zvoice', '0'], ['kw-zvget-hide', String(Date.now())]]) localStorage.setItem(k, v); window.__kwVoiceTest = true;
      const W = window.__t = { said: [], jobs: [], heardAt: 0, opened: 0, loaded: false, HEAR: 3000, ANS: 2000 };
      window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } addEventListener() {} }; let q = [], busy = false;
      const say = () => { if (busy || !q.length) return; busy = true; const u = q[0]; W.said.push(u.text); setTimeout(() => { if (q[0] !== u) return; q.shift(); busy = false; u.onend?.(); say(); }, W.SAY || 150); };
      const vs = [{ name: 'Google UK English Male', lang: 'en-GB', localService: true }]; Object.defineProperty(speechSynthesis, 'getVoices', { value: () => vs }); Object.defineProperty(speechSynthesis, 'speaking', { get: () => busy });
      Object.defineProperty(speechSynthesis, 'speak', { value: (u) => { q.push(u); say(); } }); Object.defineProperty(speechSynthesis, 'cancel', { value: () => { q = []; busy = false; } });
      // the engine, as in KelsonAI.java: a queue, one job at a time; a stop is only seen between words; a stop sent to a waiting job is lost
      let line = Promise.resolve(), stop = ''; const wait = (ms) => new Promise((r) => setTimeout(r, ms)), ev = (...a) => window.__kwAIev(...a);
      window.KelsonAI = { status: () => JSON.stringify({ capable: true, state: 'ready', loaded: W.loaded, size: 1, got: 1, total: 1, ramGB: 8, err: '' }), hears: () => true, stop: (id) => { stop = id; }, download: () => 'ready', cancel() {}, remove() {}, retry() {},
        generate: (id, audio, system, user) => { const words = audio ? W.read(audio) : ''; line = line.then(async () => { const j = { at: Math.round(performance.now()), audio: !!audio, words, user }; W.jobs.push(j); if (!W.loaded) { ev('loading', id, ''); await wait(1200); W.loaded = true; } stop = '';
          if (audio) { await wait(W.HEAR); return ev('done', id, '[TONE:CALM] ' + words); } if (/^Say OK/.test(user)) return ev('done', id, 'OK');
          await wait(W.ANS); let t = ''; for (const x of (W.reply || '').split(/(?<=\s)/)) { t += x; ev('partial', id, t); if (stop === id) { j.cut = true; break; } await wait(60); } ev('done', id, t); }); return 'queued'; } };
      W.words = [];
      // each clip carries its number in its first sample, so joined clips give joined words
      W.read = (a) => { const b = atob(a.split(',')[1]), out = []; for (let i = 44; i < b.length; i += 19200 * 2) out.push(W.words[Math.round((b.charCodeAt(i) + 256 * b.charCodeAt(i + 1)) / 32.767)]); return out.join(' '); };
      window.kwEar = { open: async (on) => { W.opened++; W.on = on; W.loadedAtOpen = W.loaded; return { speaking: (v) => { W.speaking = v; }, tough() {}, clear() {}, close() {} }; } };
      W.talk = (text) => { const over = !!W.speaking; W.on.start(); setTimeout(() => { const pcm = new Float32Array(16000); pcm[0] = W.words.push(text) / 1000 - 0.001; W.on.end({ pcm, sec: 1, over, hz: 130, hi: 160, db: -25 }); }, 300); };
      W.noise = () => { W.on.start(); setTimeout(() => W.on.drop(), 200); };
    }); await ctx.addInitScript({ content: BRIDGE });
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500); await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
    if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); } await p.waitForTimeout(1200); return [ctx, p]; }
  const st = (p) => p.evaluate(() => ({ said: window.__t.said, jobs: window.__t.jobs, on: !!document.querySelector('#ltCall'), sub: document.querySelector('#ltState')?.textContent, lane: document.querySelector('#ltLane')?.textContent, loadedAtOpen: window.__t.loadedAtOpen }));
  const talk = (p, t) => p.evaluate((t) => window.__t.talk(t), t), rest = (p) => p.waitForFunction(() => !document.querySelector('#ltCall') || (window.__kwLiveTalk.st.state === 'listening' && !window.__t.speaking), null, { timeout: 30000 }).catch(() => {});
  const Q = 'How can I get more customers this week?', A = '[TONE:CALM] Tell your regulars about one bundle today.';

  const [ctx, p] = await open(); await p.evaluate((a) => { window.__t.reply = a; }, A); await p.locator('#zCall').click(); await p.waitForTimeout(500); let x = await st(p);
  T(/Waking/.test(x.sub), 'KELSON AI not in memory yet: it says it is waking up, not "Listening"', x.sub); await p.waitForFunction(() => window.__t.opened, null, { timeout: 9000 }).catch(() => {}); await p.waitForTimeout(400); x = await st(p);
  T(x.loadedAtOpen && x.said.length === 1, 'then it opens the microphone and greets out loud', JSON.stringify([x.loadedAtOpen, x.said])); await rest(p);

  // the recording: a question, then "Hello?", "Not working", "Hello" every couple of seconds
  await talk(p, Q); await p.waitForTimeout(2700); T(/\d+ s$/.test((await st(p)).sub), 'the wait is counted on screen', (await st(p)).sub); await p.waitForTimeout(200); await talk(p, 'Hello'); await p.waitForTimeout(1900); await talk(p, 'Not working.'); await p.waitForTimeout(1900); await talk(p, 'Hello');
  await p.waitForFunction(() => window.__t.said.length > 1, null, { timeout: 12000 }).catch(() => {}); await p.waitForTimeout(400); await rest(p); x = await st(p);
  T(/Tell your regulars/.test(x.said.slice(1).join(' ')), '"hello?" while waiting doesn\'t cancel the answer: it is said', JSON.stringify([x.said, x.jobs.map((j) => j.words || j.user.slice(-60))]));
  T(x.said.filter((s) => /Tell your regulars/.test(s)).length === 1 && x.jobs.filter((j) => !j.audio && /get more customers/.test(j.user)).length === 1, 'it is written and said once', JSON.stringify([x.said, x.jobs.map((j) => [j.at, j.words || j.user.slice(-130)])]));
  T(x.said.length === 2 && x.on, 'the "hello?"s get no answer of their own; the call goes on', JSON.stringify(x.said)); T(/👂 [\d.]+ s · 💬 [\d.]+ s/.test(x.lane), 'how long it took is shown', x.lane);

  // the same question again is dropped, a new one is answered next, noise costs nothing
  await p.evaluate(() => { window.__t.said.length = 0; window.__t.jobs.length = 0; }); await talk(p, 'How do I collect unpaid credit from a customer?'); await p.waitForTimeout(2200); await talk(p, 'How do I collect unpaid credit from a customer?'); await p.waitForTimeout(700); await p.evaluate(() => window.__t.noise());
  await p.waitForFunction(() => window.__t.said.length, null, { timeout: 12000 }).catch(() => {}); await p.waitForTimeout(3500); await rest(p); x = await st(p); T(x.said.length === 1, 'the same question said twice is answered once', JSON.stringify(x.said));
  await p.evaluate(() => { window.__t.said.length = 0; window.__t.jobs.length = 0; }); await talk(p, Q); await p.waitForTimeout(3300); await talk(p, 'Should I hire a helper for the shop?'); await p.waitForFunction(() => window.__t.said.length > 1, null, { timeout: 20000 }).catch(() => {}); await rest(p); x = await st(p);
  T(x.said.length >= 2 && x.jobs.some((j) => !j.audio && /hire a helper/.test(j.user)), 'a new question asked while waiting is answered after the first', JSON.stringify([x.said, x.jobs.map((j) => j.words)]));

  // tapping the circle gives up; jobs still in line are never started
  await p.waitForTimeout(500); await p.evaluate(() => { window.__kwLiveTalk.st.talk = []; window.__t.said.length = 0; window.__t.jobs.length = 0; }); await talk(p, Q); await p.waitForTimeout(900); await p.evaluate(() => document.querySelector('#ltOrb').click()); await talk(p, 'Hi'); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('#ltOrb').click()); await talk(p, 'Should I hire a helper for the shop?'); await p.waitForTimeout(11000); x = await st(p);
  T(!x.jobs.some((j) => j.words === 'Hi') && x.said.length >= 1, 'a question given up while still in line is never sent to the engine', JSON.stringify([x.said, x.jobs.map((j) => j.words || j.user.slice(-50))]));
  await talk(p, Q); await p.waitForTimeout(2200); await talk(p, 'Stop listening'); await p.waitForFunction(() => !document.querySelector('#ltCall'), null, { timeout: 15000 }).catch(() => {}); T(!(await st(p)).on, '"stop listening" said while waiting ends the call');
  T(errs.length === 0, 'no page errors', errs.join(' | ')); await ctx.close(); console.log(fails ? 'SOME FAILED' : 'ALL PASS'); await b.close(); })();

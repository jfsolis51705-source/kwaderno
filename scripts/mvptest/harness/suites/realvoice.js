// The realistic voice and Live talk's hearing (owner's video, 2026-12-15): the helper must not answer its own voice coming back through
// the phone's voice typing, must not read emoji names out loud, must ask again for a half-heard word instead of "I'll find out", and
// says English with the realistic on-phone voice (Kokoro) once it's downloaded.
// Part 1 always runs (fake voice typing and phone voice). Part 2 runs only with KOKORO=<folder> holding kokoro.web.js (kokoro-js 1.2.1),
// ort/ (ort-wasm-simd-threaded.jsep.{mjs,wasm} of @huggingface/transformers 3.5.1); the model itself is fetched from huggingface.co
// at the pinned revision (the network must allow it).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch(); let fails = 0; const errs = [];
  const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const init = (real) => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '1'); localStorage.setItem('kw-zask', 'on');
    window.__kwVoiceTest = true; window.__kwLtNoHello = true; window.kwAI = undefined; window.__spoke = []; if (real) { window.__kwRealTest = true; window.__kwRealCap = 50; } // a test machine is slow: use the voice anyway to check the playing
    const V = [{ name: 'Google UK English Male', lang: 'en-GB', localService: true }];
    try { Object.defineProperty(speechSynthesis, 'getVoices', { value: () => V }); } catch { /* fine */ }
    let on = false; try { Object.defineProperty(speechSynthesis, 'speaking', { get: () => on }); } catch { /* fine */ }
    speechSynthesis.speak = (u) => { window.__spoke.push(u.text); on = true; setTimeout(() => { on = false; u.onend && u.onend(); }, 1500); };
    speechSynthesis.cancel = () => { on = false; };
    const st = AudioBufferSourceNode.prototype.start; window.__real = []; AudioBufferSourceNode.prototype.start = function (...a) { window.__real.push(this.buffer?.duration || 0); return st.apply(this, a); };
    class FakeSR { constructor() { window.__sr = this; } start() { window.__srOn = true; } stop() { window.__srOn = false; const f = this.onend; this.onend = null; f && f(); } abort() { window.__srOn = false; this.onend = null; } }
    window.SpeechRecognition = FakeSR; window.webkitSpeechRecognition = FakeSR;
    window.__srSay = (t) => { const r = window.__sr; if (!r || !window.__srOn) return false; const res = [{ transcript: t }]; res.isFinal = true; r.onresult({ results: [res] }); return true; }; };
  const openLive = async (p) => {
    await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
    await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
    if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '01'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
    if (!(await p.locator('#zLive').isVisible().catch(() => false))) await p.screenshot({ path: process.env.SHOT || '/dev/null' }).catch(() => {});
    await p.locator('#zLive').click({ timeout: 10000 });
    await p.waitForFunction(() => document.getElementById('liveTalk')?.dataset.phase === 'listening' && window.__srOn, null, { timeout: 8000 }).catch(() => {}); };
  const phase = (p) => p.evaluate(() => document.getElementById('liveTalk')?.dataset.phase);
  const say = async (p, t) => { await p.waitForFunction(() => window.__srOn, null, { timeout: 6000 }).catch(() => {}); return p.evaluate((x) => window.__srSay(x), t); };

  // ---------- part 1: hearing ----------
  { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.addInitScript(init, false);
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await openLive(p);
    await say(p, 'what are my sales today');
    await p.waitForFunction(() => document.getElementById('liveTalk')?.dataset.phase === 'speaking', null, { timeout: 8000 }).catch(() => {});
    const ans = await p.locator('#ltAns').innerText();
    // the phone's voice typing hears the helper: its own words, a piece of them, or with emoji names, are not answered
    const spokenWords = ans.replace(/[^\p{L}\p{N}' ]/gu, ' ').split(/\s+/).filter(Boolean);
    await say(p, spokenWords.slice(0, 6).join(' ').toLowerCase() + ' magnifying glass');
    await p.waitForTimeout(1200);
    T((await p.locator('#ltHeard').innerText().catch(() => '')).indexOf('magnifying') < 0 && await p.locator('#ltAns').innerText() === ans, 'its own voice coming back (even with an emoji name) is not answered', await p.locator('#ltAns').innerText());
    await say(p, spokenWords[1] ? spokenWords[1].toLowerCase() + ' ' + (spokenWords[2] || '').toLowerCase() : 'sales');
    await p.waitForTimeout(800);
    T(await p.locator('#ltAns').innerText() === ans, 'a two-word piece of its own sentence is not answered either');
    const sp = (await p.evaluate(() => window.__spoke)).join(' | ');
    T(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(sp), 'no emoji is handed to the voice', sp);
    await p.waitForFunction(() => document.getElementById('liveTalk')?.dataset.phase === 'listening', null, { timeout: 15000 }).catch(() => {});
    // a half-heard word: ask for the whole question (nothing is sent anywhere)
    const q0 = await p.evaluate(() => localStorage.getItem('kw-zask-queue') || '[]');
    await say(p, 'capric');
    await p.waitForFunction(() => /only caught/i.test(document.getElementById('ltAns')?.textContent || ''), null, { timeout: 8000 }).catch(() => {});
    T(/only caught "capric"/i.test(await p.locator('#ltAns').innerText()), 'a half-heard word: it asks for the whole question', await p.locator('#ltAns').innerText());
    T(await p.evaluate(() => localStorage.getItem('kw-zask-queue') || '[]') === q0, '…and nothing is sent to be found out');
    await p.waitForFunction(() => document.getElementById('liveTalk')?.dataset.phase === 'listening', null, { timeout: 15000 }).catch(() => {});
    await say(p, "you're crazy");
    await p.waitForFunction(() => /sorry|ouch|try again/i.test(document.getElementById('ltAns')?.textContent || ''), null, { timeout: 8000 }).catch(() => {});
    T(/sorry|ouch|try again/i.test(await p.locator('#ltAns').innerText()), '"you\'re crazy": it says sorry and tries again, no "I\'ll find out"', await p.locator('#ltAns').innerText());
    await p.waitForFunction(() => document.getElementById('liveTalk')?.dataset.phase === 'listening', null, { timeout: 15000 }).catch(() => {});
    await say(p, "I'm not talking to you");
    await p.waitForFunction(() => /quiet/i.test(document.getElementById('ltAns')?.textContent || ''), null, { timeout: 8000 }).catch(() => {});
    T(/stay quiet/i.test(await p.locator('#ltAns').innerText()), '"I\'m not talking to you": it stays quiet', await p.locator('#ltAns').innerText());
    T(!(await p.evaluate(() => window.__real.length)), 'in a test browser the realistic voice is not downloaded by itself');
    await p.locator('#ltEnd').click(); await ctx.close(); }

  // ---------- part 2: the realistic voice (Kokoro) ----------
  const K = process.env.KOKORO;
  if (!K || !fs.existsSync(path.join(K, 'kokoro.web.js'))) console.log('SKIP the realistic voice (set KOKORO=<folder> to run it)');
  else { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.addInitScript(init, true);
    const REV = '1939ad2a8e416c0acfeecc08a694d14ef25f2231'; const asked = [];
    const file = (f, type) => ({ status: 200, path: fs.realpathSync(f), headers: { 'content-type': type, 'access-control-allow-origin': '*' } });
    await ctx.route('https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js', (r) => r.fulfill(file(path.join(K, 'kokoro.web.js'), 'text/javascript')));
    await ctx.route('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1/dist/**', (r) => { const n = r.request().url().split('/').pop(); r.fulfill(file(path.join(K, 'ort', n), n.endsWith('.wasm') ? 'application/wasm' : 'text/javascript')); });
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('request', (q) => { if (q.url().includes('huggingface.co/')) asked.push(q.url()); });
    await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
    const t0 = Date.now(); await p.evaluate(() => window.__kwRealVoice().get());
    await p.waitForFunction(() => window.__kwRealVoice().ready || window.__kwRealVoice().err, null, { timeout: 240000 }).catch(() => {});
    const st = await p.evaluate(() => { const s = window.__kwRealVoice(); return { ready: s.ready, rtf: s.rtf, err: s.err }; });
    T(st.ready, `the realistic voice downloads and starts (${Math.round((Date.now() - t0) / 1000)} s, ${st.rtf.toFixed(2)}× real time here)`, JSON.stringify(st));
    T(asked.every((u) => u.includes(REV) || /resolve\/main\/voices\//.test(u)) && asked.some((u) => u.includes(REV)), 'the model comes from the pinned revision', asked.join(' '));
    // a fresh start: the voice comes from the phone's own copy now (no download)
    await openLive(p); const t1 = Date.now(); await p.evaluate(() => window.__kwRealVoice().get());
    await p.waitForFunction(() => window.__kwRealVoice().ready || window.__kwRealVoice().err, null, { timeout: 120000 }).catch(() => {});
    T(await p.evaluate(() => window.__kwRealVoice().ready), `next time it starts from the phone's copy (${Math.round((Date.now() - t1) / 1000)} s)`);
    await p.evaluate(() => { window.__spoke = []; window.__real = []; });
    await say(p, 'what are my sales today');
    await p.waitForFunction(() => window.__real.length > 0, null, { timeout: 60000 }).catch(() => {});
    const r = await p.evaluate(() => ({ n: window.__real.length, secs: window.__real.reduce((a, x) => a + x, 0), dev: window.__spoke.slice() }));
    T(r.n > 0 && r.secs > 1, `an English answer is said with the realistic voice (${r.secs.toFixed(1)} s of speech)`, JSON.stringify(r));
    T(!r.dev.length, 'the phone\'s robot voice is not used for it', r.dev.join(' | '));
    T(await phase(p) === 'speaking', 'Live talk stays in "speaking" while the realistic voice plays', await phase(p));
    await p.waitForFunction(() => document.getElementById('liveTalk')?.dataset.phase === 'listening', null, { timeout: 60000 }).catch(() => {});
    T(await phase(p) === 'listening', '…and listens again when it is done');
    await p.locator('#ltEnd').click(); await ctx.close(); }
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

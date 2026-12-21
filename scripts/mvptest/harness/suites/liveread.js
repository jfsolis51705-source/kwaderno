// Live talk like a real voice assistant (owner's video, 2026-12-15): words light up as they are spoken, "English" / "Tagalog"
// switches the answer language, and 👍 / 👎 after each answer (kept on the phone; 👎 offers to find a better answer).
// talks: its own voice coming back through the mic is ignored, and the owner talking over it cuts in and is answered.
// The browser's voice typing and the phone's voice are fakes the test drives; nothing is recorded or sent.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); let fails = 0; const errs = [];
  const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { window.__kwVoiceTest = true; }); // these checks are about the voice (off in the app for now)
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-zask', 'off'); // choices, not "find out?"
    window.kwAI = undefined; window.__spoken = []; window.__speakMs = 30;
    const V = [{ name: 'Google UK English Male', lang: 'en-GB', localService: true, voiceURI: 'uk-m', default: true }];
    try { Object.defineProperty(speechSynthesis, 'getVoices', { value: () => V }); } catch { /* fine */ }
    let on = false, cur = null;
    try { Object.defineProperty(speechSynthesis, 'speaking', { get: () => on }); } catch { /* fine */ }
    speechSynthesis.speak = (u) => { window.__spoken.push(u.text); on = true; cur = u; setTimeout(() => { if (cur === u) { on = false; cur = null; u.onend && u.onend(); } }, window.__speakMs); };
    speechSynthesis.cancel = () => { window.__cancels = (window.__cancels || 0) + 1; if (cur) { const u = cur; cur = null; on = false; u.onerror && u.onerror({ error: 'interrupted' }); } };
    class FakeSR { constructor() { window.__sr = this; } start() { window.__srOn = true; } stop() { window.__srOn = false; const f = this.onend; this.onend = null; f && f(); } abort() { window.__srOn = false; this.onend = null; } }
    window.SpeechRecognition = FakeSR; window.webkitSpeechRecognition = FakeSR;
    window.__srSay = (t) => { const r = window.__sr; if (!r || !window.__srOn) return false; const res = [{ transcript: t }]; res.isFinal = true; r.onresult({ results: [res] }); return true; }; });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
  if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
  await p.waitForTimeout(1200);
  const phase = () => p.evaluate(() => document.getElementById('liveTalk')?.dataset.phase);
  const ans = () => p.locator('#ltAns').innerText().catch(() => '');
  const listening = () => p.waitForFunction(() => document.getElementById('liveTalk')?.dataset.phase === 'listening' && window.__srOn, null, { timeout: 15000 }).catch(() => {});
  const talk = async (t, re) => { await listening(); const before = await ans(); await p.evaluate((x) => window.__srSay(x), t);
    await p.waitForFunction(([b0, r]) => { const a = document.getElementById('ltAns')?.textContent || ''; return a && a !== b0 && (!r || new RegExp(r, 'i').test(a)); }, [before, re ? re.source : ''], { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(300); return ans(); };
  await p.locator('#zLive').click();
  await p.waitForFunction(() => /listening/i.test(document.getElementById('ltAns')?.textContent || ''), null, { timeout: 8000 }).catch(() => {});
  await p.evaluate(() => { window.__speakMs = 4000; });
  let a = await talk('how many products do I have');
  const w = await p.evaluate(() => { const s = [...document.querySelectorAll('#ltAns .lt-w')]; return { n: s.length, delays: s.slice(0, 4).map((x) => parseFloat(x.style.animationDelay)), all: document.getElementById('ltAns').classList.contains('lt-all') }; });
  T(w.n > 4 && w.delays[0] === 0 && w.delays[3] > w.delays[1] && !w.all, 'answer words light up one after another while it speaks', JSON.stringify(w));
  T(await p.locator('#ltFb').isVisible(), '👍 / 👎 shown under the answer');
  await p.waitForFunction(() => document.getElementById('ltAns').classList.contains('lt-all'), null, { timeout: 15000 }).catch(() => {});
  T(await p.evaluate(() => document.getElementById('ltAns').classList.contains('lt-all')), 'when the voice is done every word is shown');
  await p.evaluate(() => { window.__speakMs = 30; });
  await p.locator('#ltUp').click(); await p.waitForTimeout(300);
  let fb = await p.evaluate(() => JSON.parse(localStorage.getItem('kw-ltfb') || '[]'));
  T(fb.length === 1 && fb[0].ok === true && /products/.test(fb[0].q), '👍 kept on the phone with the question', JSON.stringify(fb));
  a = await talk('what are my sales today'); await p.locator('#ltDown').click();
  await p.waitForFunction(() => /get back to you/.test(document.getElementById('ltAns')?.textContent || ''), null, { timeout: 8000 }).catch(() => {});
  T(/Sorry, that wasn't a good answer. Want me to find out about ".*sales today"/.test(await ans()), '👎 says sorry and offers to find a better answer', await ans());
  fb = await p.evaluate(() => JSON.parse(localStorage.getItem('kw-ltfb') || '[]'));
  T(fb.length === 2 && fb[1].ok === false, '👎 kept on the phone');
  a = await talk('Tagalog', /Tagalog na tayo/);
  T(/Sige, Tagalog na tayo/.test(a) && await p.evaluate(() => localStorage.getItem('kw-zlang-lock')) === 'tl', '"Tagalog" switches the answers to Tagalog', a);
  a = await talk('how many products do I have'); T(/^May \d+ paninda ka/.test(a), '…the next answer (asked in English) comes in Tagalog', a);
  a = await talk('English', /English from now on/);
  T(/talk in English/.test(a) && await p.evaluate(() => localStorage.getItem('kw-zlang-lock')) === 'en', '"English" switches back', a);
  T(!(await p.evaluate(() => (window.__spoken || []).some((x) => /[\u{1F300}-\u{1FAFF}]/u.test(x)))), 'no emoji ever read out');
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `FAILED (${fails})` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

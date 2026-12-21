// The master voice switch, off (owner's request, 2026-12-15): nothing in the app speaks (chat, Live talk, reminders, call-outs); answers
// stay on screen and the voice buttons are hidden. Any call to the phone's voice engine or the KELSON voice counts as a failure.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); let fails = 0; const errs = [];
  const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '1'); localStorage.setItem('kw-stockalert3', '1'); localStorage.setItem('kw-reminders3', '1');
    window.__kwVoiceOff = true; window.kwAI = undefined; window.__spoke = [];
    const V = [{ name: 'Samantha', lang: 'en-US', localService: true }];
    try { Object.defineProperty(speechSynthesis, 'getVoices', { value: () => V }); } catch { /* fine */ }
    speechSynthesis.speak = (u) => { window.__spoke.push('device: ' + u.text); };
    const A = window.Audio; window.Audio = function (src) { window.__spoke.push('clip'); return new A(src); };
    class FakeSR { constructor() { window.__sr = this; } start() { window.__srOn = true; } stop() { window.__srOn = false; const f = this.onend; this.onend = null; f && f(); } abort() { window.__srOn = false; this.onend = null; } }
    window.SpeechRecognition = FakeSR; window.webkitSpeechRecognition = FakeSR;
    window.__srSay = (t) => { const r = window.__sr; if (!r || !window.__srOn) return false; const res = [{ transcript: t }]; res.isFinal = true; r.onresult({ results: [res] }); return true; }; });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  T(await p.evaluate(() => document.documentElement.classList.contains('no-voice')), 'the app is in "no voice" mode');
  await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
  if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
  await p.waitForTimeout(1000);
  T(!(await p.locator('#zVoice').isVisible()), 'the chat has no voice button');
  await p.fill('#zIn', 'what are my sales today'); await p.press('#zIn', 'Enter'); await p.waitForTimeout(2500);
  const last = (await p.locator('#zChat .zmsg').allInnerTexts()).slice(-1)[0] || '';
  T(last.length > 5, 'the chat still answers on screen', last);
  await p.locator('#zLive').click();
  await p.waitForFunction(() => document.getElementById('liveTalk')?.dataset.phase === 'listening' && window.__srOn, null, { timeout: 8000 }).catch(() => {});
  T(!(await p.locator('#ltVoice').isVisible()), 'Live talk has no voice button');
  await p.evaluate(() => window.__srSay('what are my sales today'));
  await p.waitForFunction(() => /sales|benta/i.test(document.getElementById('ltAns')?.textContent || ''), null, { timeout: 10000 }).catch(() => {});
  T(/sales/i.test(await p.locator('#ltAns').innerText()), 'Live talk still hears and shows its answer', await p.locator('#ltAns').innerText());
  await p.waitForFunction(() => document.getElementById('liveTalk')?.dataset.phase === 'listening', null, { timeout: 4000 }).catch(() => {});
  T(await p.evaluate(() => document.getElementById('liveTalk')?.dataset.phase) === 'listening', 'with no voice it goes straight back to listening');
  await p.locator('#ltEnd').click();
  T(!(await p.evaluate(() => window.__spoke)).length, 'nothing was spoken anywhere', JSON.stringify(await p.evaluate(() => window.__spoke)));
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

// 🎤 Voice assistant (owner, 2026-12-22): hold the helper button 5 s → the mic turns on without the chat on screen (the app stays visible,
// a small bar shows what was heard and the answer). Turn by turn: the mic stays closed while the answer is spoken and opens again only
// after it finishes. ✕ ends it. A short tap still opens the chat. Here the mic and the voice are fakes.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1');
    window.__srLog = []; window.__said = ['how much are my sales today', '']; window.__n = 0;
    class FakeSR { start() { const i = window.__n++; window.__srLog.push({ at: Date.now(), speaking: window.__speaking }); setTimeout(() => { const t = window.__said[i] || ''; if (t) this.onresult?.({ results: [[{ transcript: t }]] }); setTimeout(() => this.onend?.(), 200); }, 400); } stop() { this.onend?.(); } }
    window.SpeechRecognition = FakeSR; window.webkitSpeechRecognition = FakeSR; window.__speaking = false;
    const ss = { speaking: false, pending: false, getVoices: () => [{ name: 'English', lang: 'en-US', localService: true, default: true }], cancel() { this.speaking = false; window.__speaking = false; },
      speak(u) { this.speaking = true; window.__speaking = true; window.__spoken = (window.__spoken || 0) + 1; setTimeout(() => { this.speaking = false; window.__speaking = false; u.onend?.(); try { u.dispatchEvent(new Event('end')); } catch {} }, 1500); },
      addEventListener() {}, removeEventListener() {}, pause() {}, resume() {} };
    Object.defineProperty(window, 'speechSynthesis', { value: ss, configurable: true }); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(15000);
  const U = 'http://localhost:8765/phone-test.html';
  await d.goto(U + '#home'); await d.waitForTimeout(3000);
  await d.evaluate(async () => { const db = await window.claude.use('db'); const p = await db.doc('store/profile').get(); await db.doc('store/profile').set({ ...(p.exists ? p.data() : {}), birthMD: '03-21' }); });
  await d.waitForTimeout(800);
  // a short tap still opens the chat
  await d.click('#zodiacBtn'); await d.waitForTimeout(1200);
  T(await d.locator('#zChat').isVisible(), 'a short tap opens the chat'); await d.keyboard.press('Escape'); await d.waitForTimeout(600);
  // hold 2 s (owner, 2026-12-22: "make it 2 second")
  const bb = await d.locator('#zodiacBtn').boundingBox(); await d.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await d.mouse.down();
  await d.waitForTimeout(1200); T(!(await d.locator('#vaPill').count()), 'not before 2 s'); await d.waitForTimeout(1100); await d.mouse.up();
  await d.waitForSelector('#vaPill');
  T(await d.locator('#vaPill').isVisible() && !(await d.locator('#zChat').isVisible()), 'held 2 s: the voice bar shows, the chat stays hidden (app visible behind)');
  await d.waitForFunction(() => /Answering/.test(document.querySelector('#vaPill')?.innerText || '') && window.__spoken > 0, null, { timeout: 20000 }).catch(() => {});
  const pill = await d.locator('#vaPill').innerText();
  T(/Answering/.test(pill) && (await d.evaluate(() => window.__spoken > 0)), 'it heard the question, answers in the bar and out loud', pill.replace(/\n/g, ' '));
  await d.waitForFunction(() => window.__srLog.length >= 2, null, { timeout: 30000 }).catch(() => {});
  const log = await d.evaluate(() => window.__srLog);
  T(log.length >= 2 && log.every((x) => !x.speaking), 'the mic opened again only after the answer was spoken (never while talking)', JSON.stringify(log));
  await d.waitForTimeout(1500);
  T(!(await d.locator('#vaPill').count()) && !(await d.evaluate(() => document.getElementById('dlg').open)), 'silence ends it: bar gone, nothing left open');
  // ✕ stops it at once
  await d.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await d.evaluate(() => { window.__said = ['', '']; window.__n = 0; }); await d.mouse.down(); await d.waitForTimeout(2300); await d.mouse.up();
  await d.waitForSelector('#vaPill'); await d.click('#vaPill .va-x'); await d.waitForTimeout(500);
  T(!(await d.locator('#vaPill').count()), '✕ ends the voice assistant');
  // 🔒 voice lock: the first voice heard is the one it listens to; another voice is ignored; holding 5 s again takes the next voice
  // (voice measurements are given here; scripts/… made-up voices through the real analyser: same voice 2/2 kept, clearly different 4/4 ignored)
  await d.evaluate(() => { const man = { f0: 112, shape: [6, 4, 2, 0, -1, -2, -4, -5], n: 100 }, woman = { f0: 215, shape: [1, 5, 4, 2, 0, -3, -4, -5], n: 100 };
    window.__said = ['how much are my sales today', 'give me free stuff', 'what is low on stock', '']; window.__prints = [man, woman, man]; window.__kwVATestPrint = () => window.__prints.shift() || null;
    window.__srLog = []; window.__n = 0; });
  await d.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await d.mouse.down(); await d.waitForTimeout(2300); await d.mouse.up();
  await d.waitForFunction(() => /Another voice/.test(document.querySelector('#vaPill')?.innerText || ''), null, { timeout: 30000 }).catch(() => {});
  T(/Another voice: ignored/.test(await d.locator('#vaPill').innerText().catch(() => '')), 'a different voice is ignored (not asked)');
  await d.waitForFunction(() => window.__srLog.length >= 4, null, { timeout: 30000 }).catch(() => {});
  await d.waitForTimeout(1500);
  const mine = await d.evaluate(() => JSON.parse(localStorage.getItem('kw-zchat:me') || '[]').filter((m) => m.who === 'me').map((m) => m.text).slice(-3));
  T(mine.includes('what is low on stock') && !mine.includes('give me free stuff'), 'the owner\'s voice is answered, the other voice never reaches the chat', JSON.stringify(mine));
  // the Android phone app has no browser speech-to-text: Android's own recognizer (KelsonSTT) hears it, live (owner, 2026-12-22: "I cannot hear me")
  for (const withStt of [true, 'stuck', false]) {
    const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    await c2.addInitScript((on) => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1');
      Object.defineProperty(window, 'SpeechRecognition', { value: undefined, configurable: true }); Object.defineProperty(window, 'webkitSpeechRecognition', { value: undefined, configurable: true });
      window.__stt = []; window.__gum = 0; const g = navigator.mediaDevices?.getUserMedia?.bind(navigator.mediaDevices); if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = (x) => { window.__gum++; return g ? g(x) : Promise.reject(new Error('no')); };
      const said = ['how much are my sales today', ''];
      // 'stuck': a phone whose recognizer never answers (no offline pack): Android's voice popup takes over
      if (on === 'stuck') window.KelsonSTT = { available: () => true, listening: () => false, stop() {}, cancel() { window.__stt.push('cancel'); },
        start(tag) { window.__stt.push('start ' + tag); return true; },
        dialog(tag) { const i = window.__stt.filter((x) => x.startsWith('dialog')).length; window.__stt.push('dialog ' + tag); const t = said[i] || '';
          setTimeout(() => { window.__kwSTT?.('final', t); window.__kwSTT?.('end', ''); }, 400); return true; } };
      else if (on) window.KelsonSTT = { available: () => true, listening: () => false, stop() {}, cancel() { window.__stt.push('cancel'); },
        start(tag) { const i = window.__stt.filter((x) => x.startsWith('start')).length; window.__stt.push('start ' + tag); const t = said[i] || '';
          setTimeout(() => window.__kwSTT?.('ready', ''), 50); if (t) setTimeout(() => window.__kwSTT?.('partial', t.split(' ').slice(0, 2).join(' ')), 200);
          setTimeout(() => { if (t) window.__kwSTT?.('final', t); else window.__kwSTT?.('error', 'nomatch'); window.__kwSTT?.('end', ''); }, 500); return true; } };
      const ss = { speaking: false, pending: false, getVoices: () => [{ name: 'English', lang: 'en-US', localService: true, default: true }], cancel() { this.speaking = false; },
        speak(u) { this.speaking = true; window.__spoken = (window.__spoken || 0) + 1; setTimeout(() => { this.speaking = false; u.onend?.(); try { u.dispatchEvent(new Event('end')); } catch {} }, 150); },
        addEventListener() {}, removeEventListener() {}, pause() {}, resume() {} };
      Object.defineProperty(window, 'speechSynthesis', { value: ss, configurable: true }); }, withStt);
    const p2 = await c2.newPage(); p2.on('pageerror', (e) => errs.push(e.message)); await p2.goto(U + '#home'); await p2.waitForTimeout(3000);
    await p2.evaluate(async () => { const db = await window.claude.use('db'); const p = await db.doc('store/profile').get(); await db.doc('store/profile').set({ ...(p.exists ? p.data() : {}), birthMD: '03-21' }); }); await p2.waitForTimeout(800);
    const b2 = await p2.locator('#zodiacBtn').boundingBox(); await p2.mouse.move(b2.x + b2.width / 2, b2.y + b2.height / 2); await p2.mouse.down(); await p2.waitForTimeout(2300); await p2.mouse.up();
    if (withStt === 'stuck') {
      await p2.waitForFunction(() => window.__spoken > 0 && JSON.parse(localStorage.getItem('kw-zchat:me') || '[]').some((m) => m.who === 'me'), null, { timeout: 45000 }).catch(() => {});
      await p2.waitForFunction(() => !document.querySelector('#vaPill'), null, { timeout: 25000 }).catch(() => {});
      const st = await p2.evaluate(() => ({ stt: window.__stt, me: JSON.parse(localStorage.getItem('kw-zchat:me') || '[]').filter((m) => m.who === 'me').map((m) => m.text) }));
      T(st.stt[0] === 'start en-PH' && st.stt.includes('dialog en-PH') && st.me.includes('how much are my sales today') && st.stt.filter((x) => x.startsWith('start')).length === 1,
        'phone app, silent recognizer: after 4 s Android\'s voice popup opens, the question is answered, the next turn uses the popup straight away', JSON.stringify(st));
    } else if (withStt) {
      await p2.waitForFunction(() => window.__spoken > 0 && JSON.parse(localStorage.getItem('kw-zchat:me') || '[]').some((m) => m.who === 'me'), null, { timeout: 45000 }).catch(() => {});
      const st = await p2.evaluate(() => ({ stt: window.__stt, gum: window.__gum, me: JSON.parse(localStorage.getItem('kw-zchat:me') || '[]').filter((m) => m.who === 'me').map((m) => m.text) }));
      T(st.stt[0] === 'start en-PH' && st.me.includes('how much are my sales today') && st.gum === 0,
        'phone app: Android\'s recognizer hears the question (en-PH), it is answered out loud, no second mic is opened', JSON.stringify(st));
      await p2.waitForFunction(() => !document.querySelector('#vaPill'), null, { timeout: 20000 }).catch(() => {});
      T(!(await p2.locator('#vaPill').count()), 'silence on the next turn ends the voice assistant');
    } else {
      await p2.waitForTimeout(1500);
      T(!(await p2.locator('#vaPill').count()), 'no way to hear: the voice bar closes with a message instead of staying on "Listening…"');
    }
    await c2.close();
  }
  T(!errs.length, 'no page errors', errs.join(' / '));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();

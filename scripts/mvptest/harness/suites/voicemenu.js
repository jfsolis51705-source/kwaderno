// Voice menus for icons (owner, 2026-12-23: "when you say stock by voice, KELSON reads the numbered options aloud and waits for one, two or fast moving"):
// 🎤 tap (auto voice off) → "stock" → the menu is said aloud ("Number 1, How does it work. …") → the mic opens again by itself after the voice ends →
// "two" → the answer. Also through the voice assistant (helper held 2 s): "stock" → menu read → "fast moving" → answer. Fake mic and voice.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 400))); if (!c) fails++; };
  async function open(heard) { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript((heard) => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-zvreal', 'off'); localStorage.setItem('kw-zweb', 'off');
      window.__srLog = []; window.__heard = heard; window.__n = 0; window.__voice = [];
      class FakeSR { start() { const i = window.__n++; window.__srLog.push({ at: Date.now(), speaking: !!window.speechSynthesis.speaking }); setTimeout(() => { const t = window.__heard[i] || ''; if (t) this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: t }], { isFinal: true })] }); setTimeout(() => this.onend?.(), 200); }, 400); } stop() { this.onend?.(); } abort() { this.onend?.(); } }
      window.SpeechRecognition = FakeSR; window.webkitSpeechRecognition = FakeSR;
      let cur = null, q = [];
      const pump = () => { if (cur || !q.length) return; const u = cur = q.shift(); window.__voice.push(u.text); try { u.dispatchEvent(new Event('start')); } catch {} setTimeout(() => { cur = null; try { u.dispatchEvent(new Event('end')); } catch {} u.onend?.(); pump(); }, 600); };
      const ss = { get speaking() { return !!cur; }, get pending() { return q.length > 0; }, getVoices: () => [{ name: 'English', lang: 'en-GB', localService: true, default: true }],
        cancel() { const u = cur; cur = null; q = []; if (u) { try { u.dispatchEvent(new Event('end')); } catch {} } }, speak(u) { q.push(u); setTimeout(pump, 0); }, addEventListener() {}, removeEventListener() {}, pause() {}, resume() {} };
      Object.defineProperty(window, 'speechSynthesis', { value: ss, configurable: true }); }, heard);
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(15000);
    await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(3000);
    await p.evaluate(async () => { const db = await window.claude.use('db'); const r = await db.doc('store/profile').get(); await db.doc('store/profile').set({ ...(r.exists ? r.data() : {}), birthMD: '03-21' }); });
    await p.waitForTimeout(600); return [ctx, p]; }
  const said = (p) => p.evaluate(() => window.__voice.join(' | '));
  const lastZ = (p) => p.evaluate(() => [...document.querySelectorAll('#zChat .zmsg.zfrom')].pop()?.textContent || '');
  // 1) 🎤 tap with auto voice OFF: a spoken question is still answered aloud, the menu is read, the mic reopens, "two" is answered
  let [ctx, p] = await open(['stock', 'two']);
  await p.click('#zodiacBtn'); await p.waitForTimeout(3000); await p.click('#zMic');
  await p.waitForFunction(() => window.__voice.some((t) => /Say the number/.test(t)), null, { timeout: 15000 }).catch(() => {});
  const v = await said(p); console.log('said →', v.slice(0, 260));
  T(/What would you like to know about Stock/.test(v) && /Number 1, How does it work/.test(v) && /Number 3, Fast moving/.test(v) && /Say the number or the name/.test(v), 'menu is read aloud with numbers (auto voice off, asked by voice)', v);
  await p.waitForFunction(() => window.__n >= 2, null, { timeout: 25000 }).catch(() => {});
  const lg = await p.evaluate(() => window.__srLog);
  T(lg.length >= 2 && !lg[1].speaking, 'the mic opens again by itself, only after the voice finished', JSON.stringify(lg));
  await p.waitForTimeout(2500); let r = await lastZ(p);
  T(!/What would you like to know/.test(r) && /📦|product/i.test(r), '"two" (heard) → What\'s in my stock answer', r);
  // typed questions with auto voice off stay silent
  const n0 = await p.evaluate(() => window.__voice.length); await p.fill('#zIn', 'reports'); await p.press('#zIn', 'Enter'); await p.waitForTimeout(2500);
  T(await p.evaluate((n) => window.__voice.length === n, n0), 'typed "reports" with auto voice off: shown, not spoken, mic not reopened', await said(p));
  T(await p.evaluate(() => window.__n) === 2, 'mic not reopened after a typed menu');
  await ctx.close();
  // 2) voice assistant: hold the helper 2 s → "stock" → menu read → "fast moving" → answer
  [ctx, p] = await open(['stock', 'fast moving', '']);
  const bb = await p.locator('#zodiacBtn').boundingBox(); await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await p.waitForTimeout(2300); await p.mouse.up();
  await p.waitForFunction(() => window.__n >= 2, null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(3000);
  const v2 = await said(p); T(/Number 1, How does it work/.test(v2), 'voice assistant: the menu is read aloud', v2);
  const chat = await p.evaluate(() => [...document.querySelectorAll('#zChat .zmsg')].map((m) => m.textContent).join(' || '));
  T(/fast moving/i.test(chat) && !/What would you like to know about Stock\?[^|]*\|\|[^|]*fast moving \|\| What would/i.test(chat), 'voice assistant: "fast moving" answered after the menu', chat.slice(-400));
  await ctx.close();
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0); })();

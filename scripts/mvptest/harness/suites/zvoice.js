// Helper voice: pick Male / Female / Auto at sign-up, in Settings, or from the chat menu. The pick is saved
// in the store profile and on this phone, and the helper speaks with a voice of that kind, always at its natural pitch (a bent pitch sounds robotic; owner, 2026-12-15).
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const errs = []; let fails = 0; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { window.__kwVoiceTest = true; }); // these checks are about the voice (off in the app for now)
  await ctx.addInitScript(() => { try { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); } catch {}
    // a phone with one male and one female English voice; record what the helper speaks with
    const V = [{ name: 'English David', lang: 'en-US' }, { name: 'English Samantha', lang: 'en-US' }];
    window.__said = []; window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => V, speak: (u) => { window.__said.push({ text: u.text, voice: u.voice?.name, pitch: u.pitch }); setTimeout(() => u.onend?.(), 5); }, cancel() {}, pause() {}, resume() {}, speaking: false, pending: false, addEventListener() {} }, configurable: true }); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(10000);
  await p.goto('http://localhost:8765/merchant-test.html#home'); await p.waitForSelector('#su-name');
  const opts = await p.locator('#su-voice option').allInnerTexts();
  T(opts.length === 3 && /Auto/.test(opts[0]) && opts[1] === 'Male' && opts[2] === 'Female', 'sign-up has a helper voice choice: Auto, Male, Female', opts.join('|'));
  await p.fill('#su-name', 'Voice Test Store'); await p.check('#su-consent'); await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05');
  await p.selectOption('#su-voice', 'female'); await p.locator('button[type=submit]').click(); await p.waitForTimeout(2000);
  const prof = () => p.evaluate(() => [...window.__store.entries()].find(([k]) => /store\/profile$/.test(k))?.[1]);
  T((await prof())?.helperVoice === 'female', 'sign-up saves the pick in the store profile', JSON.stringify(await prof()));
  // chat menu: the voice button cycles female -> auto -> male and the helper answers in that voice
  await p.waitForTimeout(500); if (await p.locator('#dlg[open]').count()) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); } await p.locator('#zodiacBtn').click(); await p.waitForSelector('#zChat'); await p.click('#zPlus');
  T(/Voice: Female/.test(await p.locator('#zGender').innerText()), 'chat menu shows the current voice', await p.locator('#zGender').innerText());
  await p.evaluate(() => (window.__said = [])); await p.click('#zGender'); await p.waitForTimeout(300);
  T(/Auto/.test(await p.locator('#zGender').innerText()), 'tap: Auto', await p.locator('#zGender').innerText());
  await p.click('#zGender'); await p.waitForTimeout(400);
  T(/Voice: Male/.test(await p.locator('#zGender').innerText()) && (await prof())?.helperVoice === 'male', 'tap again: Male, saved', await p.locator('#zGender').innerText());
  const last = await p.evaluate(() => window.__said.at(-1));
  T(last?.voice === 'English David' && last.pitch === 1, 'Male uses the phone\'s male voice', JSON.stringify(last));
  // Settings: the select changes it, and Listen speaks with the female voice
  await p.goto('http://localhost:8765/merchant-test.html#home-settings'); await p.waitForSelector('#zVoiceG');
  T(await p.locator('#zVoiceG').inputValue() === 'male', 'Settings shows the saved voice', await p.locator('#zVoiceG').inputValue());
  await p.selectOption('#zVoiceG', 'female'); await p.waitForTimeout(500);
  T((await prof())?.helperVoice === 'female' && await p.evaluate(() => localStorage.getItem('kw-zgender')) === 'female', 'Settings saves Female', JSON.stringify(await prof()));
  if (await p.locator('#dlg[open]').count()) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
  await p.evaluate(() => (window.__said = [])); await p.click('#zVoiceTest'); await p.waitForTimeout(300);
  const t = await p.evaluate(() => window.__said[0]);
  T(t?.voice === 'English Samantha' && t.pitch === 1, 'Listen plays the female voice', JSON.stringify(t));
  // a phone with only a male voice: the pitch is not bent (that sounds like a robot); the voice is used as it is
  await p.evaluate(() => { const one = [{ name: 'English David', lang: 'en-US' }]; speechSynthesis.getVoices = () => one; window.__said = []; }); await p.click('#zVoiceTest'); await p.waitForTimeout(300);
  const t2 = await p.evaluate(() => window.__said[0]);
  T(t2 && t2.pitch === 1, 'no female voice on the phone: the voice keeps its natural pitch', JSON.stringify(t2));
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'} · errors: ${errs.length ? [...new Set(errs)].join('; ') : 'none'}`); await b.close(); process.exit(fails ? 1 : 0); })();

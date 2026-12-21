const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errors = [];
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 412, height: 860 } });
  await ctx.addInitScript(() => { window.__kwVoiceTest = true; }); // these checks are about the voice (off in the app for now)
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-layout', 'phone'); localStorage.setItem('kw-stockalert3', '1'); localStorage.setItem('kw-reminders3', '0');
    if (!sessionStorage.getItem('once')) { sessionStorage.setItem('once', '1'); localStorage.setItem('kw-expalert', '1'); }
    window.__spoken = []; if (window.speechSynthesis) window.speechSynthesis.speak = (u) => { window.__spoken.push('device:' + u.text); };
    // stub Claude's voice
    window.__tts = []; const real = window.claude; let st = () => {};
    const tts = { speak: (text, o) => { window.__tts.push({ text, o }); if (window.__ttsFail) return Promise.reject({ code: 'not_granted' }); st({ state: 'speaking' }); return new Promise((r) => setTimeout(() => { st({ state: 'idle' }); r(); }, 50)); }, stop() {}, onState: (f) => { st = f; } };
    const hook = () => { const c = window.claude; if (c && c.use && !c.__wrapped) { const u = c.use.bind(c); window.claude = { use: (n) => (n === 'tts' ? Promise.resolve(tts) : u(n)), __wrapped: true }; } };
    Object.defineProperty(window, '__hookTts', { value: hook }); setInterval(hook, 5); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errors.push(e.message)); d.setDefaultTimeout(10000);
  await d.goto('http://localhost:8765/phone-test.html#home'); await d.waitForSelector('.hero');
  await d.waitForSelector('#stockAlert.exp-alert', { timeout: 6000 }).catch(() => {});
  const t = await d.locator('#stockAlert').innerText().catch(() => '');
  check('expiry alert pops up after opening', /Expiring soon|Items have expired/.test(t), t);
  check('it lists batches with days left and date', /expire(s|d)/.test(t) && /\d{4}-\d\d-\d\d/.test(t), t);
  check('says how many days before it warns (7 by default)', /Alert 7 days before/.test(t), t);
  await d.waitForTimeout(1500);
  check('silent: nothing spoken by itself', !(await d.evaluate(() => window.__tts.length + window.__spoken.length)), JSON.stringify(await d.evaluate(() => window.__tts)));
  await d.locator('#stockAlert').getByRole('button', { name: 'Play sound and voice' }).click(); await d.waitForTimeout(1500);
  const tts = await d.evaluate(() => window.__tts);
  check('🔊 speaks it in Claude\'s voice (buttery), English', tts.length && tts[0].o.voice === 'buttery' && tts[0].o.language === 'en' && /expir/.test(tts[0].text), JSON.stringify(tts));
  check('phone voice not used', !(await d.evaluate(() => window.__spoken.length)), await d.evaluate(() => window.__spoken.join('|')));
  await d.locator('#expGo').click(); check('button opens the expiry list', await d.evaluate(() => location.hash) === '#products-expiry');
  // reload: same step already alerted → no repeat
  await d.goto('http://localhost:8765/phone-test.html#home'); await d.reload(); await d.waitForSelector('.hero'); await d.waitForTimeout(4000);
  check('does not repeat for the same step', (await d.locator('#stockAlert').count()) === 0);
  // a batch reaches the next step → alerts again
  await d.evaluate(() => { const m = JSON.parse(localStorage.getItem('kw-exp-alerted')); const k = Object.keys(m)[0]; m[k] = 30; localStorage.setItem('kw-exp-alerted', JSON.stringify(m)); });
  await d.goto('http://localhost:8765/phone-test.html#home'); await d.reload(); await d.waitForSelector('.hero'); await d.waitForTimeout(4000);
  console.log('dbg', await d.evaluate(() => [localStorage.getItem('kw-expalert'), localStorage.getItem('kw-stockalert3'), document.hidden, !!document.getElementById('lock'), document.getElementById('dlg')?.open, location.hash])); console.log('map', await d.evaluate(() => localStorage.getItem('kw-exp-alerted'))); const t2 = await d.locator('#stockAlert').innerText().catch(() => ''); const n2 = await d.locator('#stockAlert li').count();
  check('alerts again when a batch reaches its next step, only that batch', n2 === 1, t2);
  await d.locator('#stockAlert').getByRole('button', { name: 'Later' }).click();
  // settings
  await d.goto('http://localhost:8765/phone-test.html#home-settings'); await d.waitForSelector('#expLead');
  check('settings: on switch and first-alert choice', await d.locator('#expOn').isChecked() && (await d.locator('#expLead option').count()) === 5);
  await d.selectOption('#expLead', '30');
  await d.evaluate(() => window.__tts.length = 0); await d.click('#expTest'); await d.waitForSelector('#stockAlert.exp-alert');
  const t3 = await d.locator('#stockAlert').innerText(); check('30 days: more batches, "Alert 30 days before"', /Alert 30 days before/.test(t3) && (await d.locator('#stockAlert li').count()) >= 1, t3);
  await d.waitForTimeout(400); await d.screenshot({ path: process.argv[2] + '/expalert.png' });
  await d.locator('#stockAlert').getByRole('button', { name: 'Later' }).click();
  // Claude voice fails → falls back to the phone voice
  await d.evaluate(() => { window.__ttsFail = true; window.__spoken.length = 0; }); await d.click('#expTest'); await d.waitForSelector('#stockAlert.exp-alert'); await d.locator('#stockAlert').getByRole('button', { name: 'Play sound and voice' }).click(); await d.waitForTimeout(1600);
  check('if Claude\'s voice fails, the phone voice speaks instead', await d.evaluate(() => window.__spoken.some((x) => /expir/.test(x))), await d.evaluate(() => window.__spoken.join('|')));
  await d.locator('#stockAlert').getByRole('button', { name: 'Later' }).click();
  await d.uncheck('#expOn'); await d.goto('http://localhost:8765/phone-test.html#home'); await d.waitForSelector('.hero');
  await d.evaluate(() => localStorage.removeItem('kw-exp-alerted')); await d.reload(); await d.waitForSelector('.hero'); await d.waitForTimeout(7000);
  check('switched off: no expiry alert', (await d.locator('#stockAlert').count()) === 0);
  // voice picker in Ask Kwaderno settings
  await d.evaluate(() => { window.__ttsFail = false; window.__tts.length = 0; });
  await d.goto('http://localhost:8765/phone-test.html#home'); await d.waitForSelector('.hero');
  const gear = d.locator('button[aria-label*="etting"]').first(); 
  console.log('gear count', await gear.count());
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'} · errors: ${errors.length ? errors.join('; ') : 'none'}`); await b.close(); })();

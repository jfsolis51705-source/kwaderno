// Live talk: the owner talks, KELSON AI on the phone (Gemma 4) writes down the words, KELSON's own brain answers from the
// store's records, and the helper says it out loud; then it listens again, and the mic turns off after a set quiet time (5 min in the app; 30 s here).
// The phone's microphone is a fake one fed from a WAV file. By default the WAV is a made-up tone burst and KELSON AI is a stand-in
// that checks the recording it gets (16 kHz mono WAV, padded) and returns a fixed question. With LT_AUDIO=<a spoken question,
// 16 kHz WAV> and LT_GEMMA=<llama-server with the pinned Gemma 4 E2B + mmproj, e.g. http://127.0.0.1:8090>, the real Gemma 4
// hears the real recording, and LT_EXPECT=<regex> is what it must write down.
const { chromium } = require('playwright'); const fs = require('fs'); const os = require('os'); const path = require('path');
(async () => {
  let wav = process.env.LT_AUDIO; const real = !!(wav && process.env.LT_GEMMA);
  if (!wav) { // 1.5 s quiet, 1.4 s of a voice-like buzz (150 Hz with harmonics, syllable-shaped), 4 s quiet
    const sr = 16000, n = sr * 7, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
    for (let i = 0; i < n; i++) { const t = i / sr; let v = 0; if (t > 1.5 && t < 2.9) { const env = Math.abs(Math.sin(Math.PI * (t - 1.5) * 5)); for (let k = 1; k <= 6; k++) v += Math.sin(2 * Math.PI * 150 * k * t) / k; v *= 0.25 * env; } b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2); }
    wav = path.join(os.tmpdir(), 'kw-livetalk.wav'); fs.writeFileSync(wav, b); }
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}%noloop`, '--autoplay-policy=no-user-gesture-required'] });
  let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'] });
  const seen = []; // what the stand-in KELSON AI was given
  await ctx.exposeFunction('__ltHear', async (audio, user) => {
    const b64 = audio.split(',')[1], buf = Buffer.from(b64, 'base64');
    seen.push({ riff: buf.toString('ascii', 0, 4) + buf.toString('ascii', 8, 12), rate: buf.readUInt32LE(24), ch: buf.readUInt16LE(22), bits: buf.readUInt16LE(34), secs: (buf.length - 44) / 32000, user, bytes: buf.length });
    if (!real) return 'Magkano ang benta ko ngayong araw?';
    const t0 = Date.now(), r = await fetch(process.env.LT_GEMMA.replace(/\/$/, '') + '/v1/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: [{ type: 'input_audio', input_audio: { data: b64, format: 'wav' } }, { type: 'text', text: user }] }], max_tokens: 80, temperature: 0, chat_template_kwargs: { enable_thinking: false } }) });
    const j = await r.json(); seen[seen.length - 1].ms = Date.now() - t0; return String(j.choices?.[0]?.message?.content || '').trim(); });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); window.__kwLtQuiet = 30; window.__kwLtNoHello = true;
    window.kwAI = { ready: () => true, capable: () => true, status: () => ({ state: 'ready' }), hears: () => true, on: () => () => {},
      ask: async ({ user, audio }) => audio ? window.__ltHear(audio, user) : 'From the how-to notes: check the Reports tab.' }; });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
  if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
  await p.waitForTimeout(1500);
  T(await p.locator('#zLive').isVisible(), 'the chat has a Live talk button');
  await p.locator('#zLive').click();
  T(await p.locator('#liveTalk').isVisible(), 'Live talk opens full screen');
  const phases = []; await p.exposeFunction('__ltPhase', (x) => phases.push(x));
  await p.evaluate(() => new MutationObserver(() => window.__ltPhase(document.getElementById('liveTalk')?.dataset.phase)).observe(document.getElementById('liveTalk'), { attributes: true, attributeFilter: ['data-phase'] }));
  await p.waitForFunction(() => /benta|sales|today|ngayon|instant|noodle|left|natitira/i.test(document.getElementById('ltHeard')?.textContent || ''), null, { timeout: real ? 90000 : 30000 }).catch(() => {});
  const heard = await p.locator('#ltHeard').innerText().catch(() => '');
  T(seen.length >= 1, 'the voice went to KELSON AI on the phone as one recording', JSON.stringify(seen));
  const s0 = seen[0] || {};
  T(s0.riff === 'RIFFWAVE' && s0.rate === 16000 && s0.ch === 1 && s0.bits === 16, 'the recording is a 16 kHz mono 16-bit WAV', JSON.stringify(s0));
  T(s0.secs > 1.6 && s0.secs < 9, 'only the spoken part was recorded (plus a little quiet around it), not the silence after', String(s0.secs));
  T(/Never translate/.test(s0.user || '') && /sari-sari|warung/.test(s0.user || ''), 'KELSON AI is told to write the words down, not translate or answer them');
  if (real) { T(new RegExp(process.env.LT_EXPECT || '.', 'i').test(heard), `Gemma 4 wrote down the question (${s0.ms} ms)`, heard); console.log('heard: ' + heard); }
  else T(/Magkano ang benta ko ngayong araw/.test(heard), 'the words are shown big on the Live talk screen', heard);
  await p.waitForFunction(() => (document.getElementById('ltAns')?.textContent || '').length > 5, null, { timeout: 20000 }).catch(() => {});
  const ans = await p.locator('#ltAns').innerText().catch(() => '');
  T(ans.length > 5 && !/KELSON AI|Gemma|Claude/.test(ans), 'the helper answers on the Live talk screen, with no AI name', ans);
  const chat = (await p.locator('#zChat .zmsg').allInnerTexts()).join(' | ');
  T(chat.includes(heard.replace(/[“”…]/g, '').trim().slice(0, 12)) && chat.includes(ans.slice(0, 20)), 'the spoken question and the answer are kept in the chat too', chat.slice(-300));
  T(phases.includes('reading') && phases.includes('speaking'), 'it goes listening → hearing → reading → speaking', phases.join(','));
  await p.waitForFunction(() => document.getElementById('liveTalk')?.dataset.phase === 'listening', null, { timeout: 30000 }).catch(() => {});
  T(await p.evaluate(() => document.getElementById('liveTalk')?.dataset.phase) === 'listening', 'after the answer it listens again');
  // the room stays quiet: the mic turns off by itself after 30 s, and "Talk again" shows
  await p.waitForFunction(() => document.getElementById('liveTalk')?.dataset.phase === 'stopped', null, { timeout: 45000 }).catch(() => {});
  T(await p.evaluate(() => document.getElementById('liveTalk')?.dataset.phase) === 'stopped' && await p.locator('#ltAgain').isVisible(), '30 s with no voice: the mic turns off and "Talk again" shows');
  T(seen.length === 1, 'quiet is never sent to KELSON AI', String(seen.length));
  await p.locator('#ltEnd').click(); await p.waitForTimeout(300);
  T(!(await p.locator('#liveTalk').count()) && await p.locator('#zChat').isVisible(), 'End closes Live talk and goes back to the chat');
  // an older app (no hearing) and no voice typing in this browser: Live talk says what it needs instead
  await p.evaluate(() => { window.kwAI.hears = () => false; window.SpeechRecognition = undefined; window.webkitSpeechRecognition = undefined; });
  await p.locator('#zLive').click(); await p.waitForTimeout(300);
  T(/needs KELSON AI on this phone/.test(await p.locator('#ltState').innerText()), 'without KELSON AI or voice typing: it says Live talk needs KELSON AI');
  await p.locator('#ltEnd').click();
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();

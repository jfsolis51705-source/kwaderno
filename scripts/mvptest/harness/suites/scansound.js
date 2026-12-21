const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); let fails = 0; const errors = [];
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 412, height: 860 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-layout', 'phone'); window.__OCR_CDN = 'http://localhost:8765/cdn/npm'; delete window.BarcodeDetector;
    window.__tones = []; window.__vib = []; navigator.vibrate = (p) => { window.__vib.push(p); return true; };
    const AC = window.AudioContext; window.AudioContext = class extends AC { createOscillator() { const o = super.createOscillator(); const st = o.start.bind(o); o.start = (t) => { window.__tones.push(o.type + ':' + o.frequency.value); st(t); }; return o; } }; });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errors.push(e.message)); d.setDefaultTimeout(20000);
  const tones = async () => { const t = await d.evaluate(() => window.__tones.splice(0)); return t.join(','); };
  const pid = await (async () => { await d.goto('http://localhost:8765/phone-test.html#products'); await d.waitForTimeout(800);
    return d.evaluate(() => [...window.__store.entries()].find(([k, v]) => /^products\/[^/]+$/.test(k) && !v.archived && !(v.barcodes || []).length)[0].split('/')[1]); })();
  // camera photo that reads → beep
  await d.goto(`http://localhost:8765/phone-test.html#products-p-${pid}`); await d.getByRole('button', { name: 'Add barcode' }).click(); await tones();
  let [fc] = await Promise.all([d.waitForEvent('filechooser'), d.getByRole('button', { name: 'Take a photo of the barcode' }).click()]); await fc.setFiles(process.argv[2] + '/bc-clean.jpg');
  await d.waitForFunction(() => window.__tones.length, null, { timeout: 15000 }); await d.waitForTimeout(200);
  let t = await tones(); check('barcode read → one high beep', t === 'square:2400', t);
  check('phone vibrates briefly', (await d.evaluate(() => window.__vib.splice(0)))[0] === 40);
  // photo without a barcode → buzz
  await d.evaluate(async (id) => { const db = await window.claude.use('db'); const p = window.__store.get('products/' + id); await db.doc('products/' + id).set({ ...p, barcodes: [] }); }, pid); await d.waitForTimeout(300);
  await d.goto(`http://localhost:8765/phone-test.html#products-p-${pid}`); await d.getByRole('button', { name: 'Add barcode' }).click();
  [fc] = await Promise.all([d.waitForEvent('filechooser'), d.getByRole('button', { name: 'Choose from gallery' }).click()]); await fc.setFiles(process.argv[2] + '/bc-none.jpg');
  await d.locator('#dlg [role=status]', { hasText: 'No barcode found' }).waitFor({ timeout: 25000 }); await d.waitForTimeout(200);
  t = await tones(); check('no barcode → low double buzz', t === 'sawtooth:220,sawtooth:180', t);
  await d.fill('#bcTyped', '4800016644291'); await d.getByRole('button', { name: 'Use this number' }).click(); await d.waitForTimeout(150);
  t = await tones(); check('mistyped number → buzz', t === 'sawtooth:220,sawtooth:180', t);
  await d.fill('#bcTyped', '4800016644290'); await d.getByRole('button', { name: 'Use this number' }).click(); await d.waitForTimeout(300);
  t = await tones(); check('correct typed number → beep', t === 'square:2400', t);
  // USB / Bluetooth scanner in Sell: types digits + Enter
  await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForSelector('.tiles'); await d.waitForTimeout(300); await tones();
  const box = d.locator('input[type=search]').first(); await box.click(); await box.type('4800016644290'); await box.press('Enter'); await d.waitForTimeout(300);
  t = await tones(); check('USB scanner, known code → beep and added to sale', t === 'square:2400' && /\+1 /.test(await d.locator('.toast').innerText().catch(() => '')), t);
  await box.click(); await box.fill(''); await box.type('9999999999994'); await box.press('Enter'); await d.waitForTimeout(400);
  t = await tones(); check('USB scanner, unknown code → buzz + "New barcode" stays open', t === 'sawtooth:220,sawtooth:180' && (await d.locator('#dlg[open]').innerText()).includes('9999999999994'), t);
  await d.keyboard.press('Escape');
  // switch off
  await d.goto('http://localhost:8765/phone-test.html#home-settings'); await d.waitForSelector('#scanSound');
  check('Settings has a Scanner sound switch (on)', await d.isChecked('#scanSound'));
  await d.getByRole('button', { name: '▶ Buzz' }).click(); await d.waitForTimeout(100); t = await tones(); check('▶ Buzz preview plays', t === 'sawtooth:220,sawtooth:180', t);
  await d.uncheck('#scanSound'); await d.getByRole('button', { name: '▶ Beep' }).click(); await d.waitForTimeout(100);
  t = await tones(); check('switched off → silent', t === '', t);
  await d.check('#scanSound'); await d.waitForTimeout(100); t = await tones(); check('switched back on → plays a sample beep', t === 'square:2400', t);
  await d.screenshot({ path: process.argv[2] + '/scansound-settings.png' });
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'} · errors: ${errors.length ? errors.join('; ') : 'none'}`); await b.close(); })();

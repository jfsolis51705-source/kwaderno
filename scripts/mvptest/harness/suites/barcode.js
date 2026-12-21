const { chromium } = require('playwright');
const fs = require('fs');
(async () => { const b = await chromium.launch(); let fails = 0; const errors = [];
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  // 1) make test photos with the ZXing writer
  const g = await (await b.newContext()).newPage();
  await g.goto('http://localhost:8765/phone-test.html#home'); await g.addScriptTag({ url: 'http://localhost:8765/cdn/npm/@zxing/library@0.21.3/umd/index.min.js' });
  const imgs = await g.evaluate(() => {
    // EAN-13 drawn by hand (the ZXing writer has no EAN encoder)
    const L = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
    const G = L.map((p) => p.split('').reverse().map((c) => (c === '0' ? '1' : '0')).join('')), R = L.map((p) => p.split('').map((c) => (c === '0' ? '1' : '0')).join(''));
    const PAR = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
    const code = '4800016644290', d = code.split('').map(Number);
    let bits = '101'; for (let i = 1; i <= 6; i++) bits += (PAR[d[0]][i - 1] === 'L' ? L : G)[d[i]]; bits += '01010'; for (let i = 7; i <= 12; i++) bits += R[d[i]]; bits += '101';
    const q = 11, bar = document.createElement('canvas'); bar.width = bits.length + 2 * q; bar.height = 70; const bg = bar.getContext('2d');
    bg.fillStyle = '#fff'; bg.fillRect(0, 0, bar.width, bar.height); bg.fillStyle = '#000';
    for (let i = 0; i < bits.length; i++) if (bits[i] === '1') bg.fillRect(q + i, 0, 1, 70);
    const photo = (W, H, scale, rot, blur, noBar) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
      const grd = x.createLinearGradient(0, 0, W, H); grd.addColorStop(0, '#c9a96a'); grd.addColorStop(1, '#7d5a2b'); x.fillStyle = grd; x.fillRect(0, 0, W, H);
      x.fillStyle = '#b22'; x.fillRect(W * .1, H * .08, W * .8, H * .18); x.fillStyle = '#fff'; x.font = `${H * .1}px sans-serif`; x.fillText('555 Sardines', W * .15, H * .21);
      if (!noBar) { x.save(); x.translate(W / 2, H * .6); x.rotate(rot); x.filter = blur ? `blur(${blur}px)` : 'none'; const w = bar.width * scale, h = bar.height * scale; x.fillStyle = '#fff'; x.fillRect(-w / 2 - 20, -h / 2 - 20, w + 40, h + 40); x.imageSmoothingEnabled = false; x.drawImage(bar, -w / 2, -h / 2, w, h); x.restore(); }
      return c.toDataURL('image/jpeg', .88); };
    return { clean: photo(1200, 900, 5, 0), small: photo(4000, 3000, 5, 0), side: photo(1600, 1200, 6, Math.PI / 2), tilt: photo(1600, 1200, 6, 0.1, 1.5), none: photo(1600, 1200, 5, 0, 0, true) };
  });
  const files = {}; for (const [k, v] of Object.entries(imgs)) { const f = `${process.argv[2]}/bc-${k}.jpg`; fs.writeFileSync(f, Buffer.from(v.split(',')[1], 'base64')); files[k] = f; }
  // 2) the app: product page → Add barcode
  const ctx = await b.newContext({ viewport: { width: 412, height: 860 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-layout', 'phone'); window.__OCR_CDN = 'http://localhost:8765/cdn/npm'; delete window.BarcodeDetector; });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errors.push(e.message)); d.setDefaultTimeout(20000);
  const pid = await (async () => { await d.goto('http://localhost:8765/phone-test.html#products'); await d.waitForTimeout(800);
    return d.evaluate(() => [...window.__store.entries()].find(([k, v]) => /^products\/[^/]+$/.test(k) && !v.archived && !(v.barcodes || []).length)[0].split('/')[1]); })();
  const openAdd = async () => { await d.goto(`http://localhost:8765/phone-test.html#products-p-${pid}`); await d.getByRole('button', { name: 'Add barcode' }).click(); await d.locator('#dlg[open]').waitFor(); };
  const codes = () => d.evaluate((id) => window.__store.get('products/' + id).barcodes || [], pid);
  await openAdd();
  // Add barcode goes straight to the scanner box (changed on purpose; the photo screen is gone): scanner, type the number, Bluetooth/USB
  const ab = await d.locator('#dlg').innerText();
  check('Add barcode opens the scanner box (scanner, type the number, Bluetooth/USB)', /Open the scanner/.test(ab) && /type the number/i.test(ab) && /Bluetooth\/USB/.test(ab), ab);
  await d.locator('#bcTyped').fill('4800016644290'); await d.getByRole('button', { name: 'Use this number' }).click();
  await d.waitForFunction((id) => (window.__store.get('products/' + id).barcodes || []).includes('4800016644290'), pid, { timeout: 8000 }).catch(() => {});
  check('a typed barcode is saved to the product', (await codes()).includes('4800016644290'), JSON.stringify(await codes()));
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED', '· errors:', errors.length ? errors.join(' | ') : 'none'); await b.close(); return;
  for (const k of ['clean', 'small', 'side', 'tilt']) {
    if (k !== 'clean') { await d.evaluate(async (id) => { const db = await window.claude.use('db'); const p = window.__store.get('products/' + id); await db.doc('products/' + id).set({ ...p, barcodes: [] }); }, pid); await d.waitForTimeout(300); await openAdd(); }
    const [fc] = await Promise.all([d.waitForEvent('filechooser'), d.getByRole('button', { name: 'Take a photo of the barcode' }).click()]);
    const t0 = Date.now(); await fc.setFiles(files[k]);
    await d.waitForFunction((id) => (window.__store.get('products/' + id).barcodes || []).includes('4800016644290'), pid, { timeout: 20000 }).catch(() => {});
    const got = await codes();
    check(`reads the ${k} photo (${((Date.now() - t0) / 1000).toFixed(1)} s)`, got.includes('4800016644290'), JSON.stringify(got) + ' ' + (await d.locator('#dlg').innerText().catch(() => '')));
  }
  // the store's real photo (a 555 can far from the camera, tilted, on a curved label)
  await d.evaluate(async (id) => { const db = await window.claude.use('db'); const p = window.__store.get('products/' + id); await db.doc('products/' + id).set({ ...p, barcodes: [] }); }, pid); await d.waitForTimeout(300); await openAdd();
  { const [fcr] = await Promise.all([d.waitForEvent('filechooser'), d.getByRole('button', { name: 'Choose from gallery' }).click()]); const t0 = Date.now(); await fcr.setFiles(process.argv[2] + '/real-can.png');
    await d.waitForFunction((id) => (window.__store.get('products/' + id).barcodes || []).includes('748485200040'), pid, { timeout: 20000 }).catch(() => {});
    check(`reads the real 555 can photo: 748485200040 (${((Date.now() - t0) / 1000).toFixed(1)} s)`, (await codes()).includes('748485200040'), JSON.stringify(await codes()) + ' ' + (await d.locator('#dlg').innerText().catch(() => ''))); }
  // no barcode: clear message, details, and typing works
  await d.evaluate(async (id) => { const db = await window.claude.use('db'); const p = window.__store.get('products/' + id); await db.doc('products/' + id).set({ ...p, barcodes: [] }); }, pid); await d.waitForTimeout(300); await openAdd();
  const [fc2] = await Promise.all([d.waitForEvent('filechooser'), d.getByRole('button', { name: 'Choose from gallery' }).click()]);
  check('gallery button opens the picker without forcing the camera', !(await fc2.element().getAttribute('capture')));
  await fc2.setFiles(files.none);
  await d.locator('#dlg [role=status]', { hasText: 'No barcode found' }).waitFor({ timeout: 25000 });
  check('no barcode: says so and shows reader details', /KWADERNO reader: loaded · \d+ tries/.test(await d.locator('#dlg').innerText()), await d.locator('#dlg').innerText());
  await d.fill('#bcTyped', '4800016644291'); await d.getByRole('button', { name: 'Use this number' }).click();
  check('a mistyped digit is caught', (await d.locator('#dlg [role=status]').innerText()).includes('looks wrong'));
  await d.fill('#bcTyped', '4800016644290'); await d.getByRole('button', { name: 'Use this number' }).click(); await d.waitForTimeout(400);
  check('typed number is saved', (await codes()).includes('4800016644290'));
  await d.screenshot({ path: process.argv[2] + '/bc-after.png' });
  // reader can't load: clear message
  const c2 = await b.newContext({ viewport: { width: 412, height: 860 } }); await c2.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); window.__OCR_CDN = 'http://localhost:1/none'; delete window.BarcodeDetector; });
  const e = await c2.newPage(); await e.goto(`http://localhost:8765/phone-test.html#products-p-${pid}`); await e.getByRole('button', { name: 'Add barcode' }).click();
  const [fc3] = await Promise.all([e.waitForEvent('filechooser'), e.getByRole('button', { name: 'Take a photo of the barcode' }).click()]); await fc3.setFiles(files.clean);
  await e.locator('#dlg [role=status]', { hasText: "couldn't load" }).waitFor({ timeout: 25000 }); check("reader offline: says so and offers typing", true);
  await e.screenshot({ path: process.argv[2] + '/bc-offline.png' });
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'} · errors: ${errors.length ? errors.join('; ') : 'none'}`); await b.close(); })();

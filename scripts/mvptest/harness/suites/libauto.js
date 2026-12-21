const { chromium, devices } = require('playwright');
(async () => { const S = process.argv[2]; const b = await chromium.launch(); let fails = 0; const errors = [];
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  // library seeded before the app loads: name match, wrong-size, barcode-only
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); const iv = setInterval(() => { const s = window.__store; if (!s) return; clearInterval(iv);
    s.set('library/t1', { name: '555 Tuna Adobo 155 g', photo: { id: 'a1', url: '/_blob/a1' } });
    s.set('library/t2', { name: '555 Tuna Mechado 425g', photo: { id: 'a2', url: '/_blob/a2' } });
    s.set('library/t3', { name: 'Totally Different Label', barcodes: ['4800000000017'], photo: { id: 'a3', url: '/_blob/a3' } }); }, 0); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message)); p.setDefaultTimeout(15000);
  await p.goto('http://localhost:8765/phone-test.html#sell'); await p.waitForSelector('.tile'); await p.waitForTimeout(800);
  const tile = (n) => p.evaluate((n) => { const t = [...document.querySelectorAll('.tile')].find((t) => t.innerText.includes(n)); const i = t?.querySelector('img.pimg'); return t ? (i ? i.getAttribute('src') + (i.dataset.lib ? ' (library)' : '') : 'placeholder') : 'no tile'; }, n);
  const adobo = await tile('Tuna Adobo'), mech = await tile('Tuna Mechado'), cald = await tile('Tuna Caldereta');
  check('name + size match → library photo shows', /a1 \(library\)/.test(adobo), adobo);
  check('different size (425g vs 155g) → NOT used', mech === 'placeholder', mech);
  check('no library photo → placeholder stays', cald === 'placeholder', cald);
  await p.screenshot({ path: S + '/lib-sell.png' });
  // barcode: give a store product that barcode → library photo by barcode even though names differ
  await p.evaluate(() => { const s = window.__store; for (const [k, v] of s.entries()) if (/products\//.test(k) && v.name.includes('Tuna Caldereta')) s.set(k, { ...v, barcodes: ['4800000000017'] }); });
  await p.goto('http://localhost:8765/lock-test.html#sell'); await p.evaluate(() => { const s = window.__store; for (const [k, v] of s.entries()) if (/products\//.test(k) && v.name.includes('Tuna Caldereta')) s.set(k, { ...v, barcodes: ['4800000000017'] }); }); await p.reload(); await p.waitForSelector('.tile'); await p.waitForTimeout(800);
  const c2 = await tile('Tuna Caldereta'); check('barcode match → library photo', /a3/.test(c2), c2);
  // own photo wins
  // admin: missing list + AI flow
  const a = await ctx.newPage(); a.on('pageerror', (e) => errors.push(e.message)); a.setDefaultTimeout(15000);
  await a.goto('http://localhost:8765/lock-test.html#admin-library'); await a.waitForSelector('#libMissing');
  const ms = await a.locator('#libMissing').innerText(); console.log(ms.slice(0, 260).replace(/\n/g, ' | '));
  check('Missing photos card: covered count + list with Add photo / AI', /covered/.test(ms) && /Add photo/.test(ms) && /AI/.test(ms));
  await a.evaluate(() => { const u = window.claude.use; window.claude.use = async (n) => n === 'sample' ? { json: async () => ({ brand: '555', name: 'Tuna Caldereta', size: '155g', barcode: '7484852000409' }) } : u(n); });
  const fc = a.waitForEvent('filechooser'); await a.click('#aiLibBtn'); await (await fc).setFiles(S + '/barcode-photo.jpg');
  await a.waitForSelector('#dlgBody .list li'); const rv = await a.locator('#dlgBody').innerText(); console.log(rv.replace(/\n/g, ' | ').slice(0, 300));
  check('AI read → matched to the store product', /Matches “555 Tuna Caldereta 155g”/.test(rv), rv);
  check('AI barcode prefilled', (await a.locator('#dlgBody .list li input[type=text]').nth(1).inputValue()) === '7484852000409');
  await a.screenshot({ path: S + '/lib-ai.png' });
  await a.locator('#dlgBody button', { hasText: 'Save to library' }).click(); await a.waitForTimeout(800);
  const lib = await a.evaluate(() => [...window.__store.entries()].filter(([k]) => k.startsWith('library/')).map(([, v]) => v).find((v) => v.source === 'ai-read'));
  check('saved once to the cloud library with barcode', lib && lib.name === '555 Tuna Caldereta 155g' && lib.barcodes[0] === '7484852000409' && lib.photo?.url, JSON.stringify(lib));
  await a.screenshot({ path: S + '/lib-missing.png', fullPage: true });
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'} · errors: ${errors.length ? errors.join('; ') : 'none'}`); await b.close(); })();

const { chromium } = require('playwright');
(async () => { const S = process.argv[2]; const b = await chromium.launch(); let fails = 0; const errors = [];
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-layout', 'desktop'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errors.push(e.message)); d.setDefaultTimeout(15000);
  await d.goto('http://localhost:8765/lock-test.html#admin-visual'); await d.waitForTimeout(1200);
  const vid = await d.evaluate(async () => { const db = await window.claude.use('db'); const [k, v] = [...window.__store.entries()].find(([k]) => k.startsWith('visual/'));
    const photos = v.photos.map((p, i) => i === 0 ? { ...p, url: '/shelf-test.jpg', counted: true, items: [
      { name: 'Century Tuna Flakes in Oil', brand: 'Century', category: 'Canned goods', facings: 5, box: [0.05, 0.08, 0.3, 0.2] },
      { name: '555 Sardines', brand: '555', category: 'Canned goods', facings: 4, box: [0.4, 0.1, 0.25, 0.18] },
      { name: 'Alaska Condensada', brand: 'Alaska', category: 'Milk', facings: 2, box: [0.2, 0.5, 0.2, 0.25] }] } : { ...p, url: '/shelf-test.jpg' });
    await db.doc(k).set({ ...v, photos }); return k.split('/')[1]; });
  await d.waitForTimeout(600);
  const kp = await d.locator('.kpis').first().innerText(); check('KPIs: real photos + SAMPLE check-ins counted apart, "With product boxes"', /Real photos in app/.test(kp) && /SAMPLE check-ins/.test(kp) && /With product boxes/.test(kp), kp);
  check('"Read N photos with AI" button present', /Read \d+ photo\(s\) with AI/.test(await d.locator('#readAllBtn').innerText()));
  await d.goto('http://localhost:8765/lock-test.html#admin-v-' + vid); await d.waitForSelector('.vphoto');
  check('album: yellow numbered boxes on the first photo (3)', (await d.locator('.vphoto').first().locator('.lvm-box').count()) === 3);
  check('album: SAMPLE tag on sample check-ins', (await d.locator('.vphoto .sample-tag').count()) >= 1);
  await d.waitForTimeout(1500); console.log(JSON.stringify(await d.evaluate(() => [...document.querySelectorAll('.vphoto')].map((c) => { const w = c.querySelector('.boxwrap').getBoundingClientRect(), i = c.querySelector('img').getBoundingClientRect(), b = c.getBoundingClientRect(); return [Math.round(b.top), Math.round(w.top), Math.round(w.height), Math.round(i.top), Math.round(i.height), c.querySelector('.boxlayer')?.className]; })))); await d.locator('.vgrid').screenshot({ path: S + '/lvm-album.png' });
  await d.click('#boxToggle'); await d.waitForTimeout(300); check('switch hides the boxes', (await d.locator('.lvm-box').count()) === 0); await d.click('#boxToggle'); await d.waitForTimeout(300);
  await d.locator('.vphoto button').first().click(); await d.waitForTimeout(1000);
  check('tap photo → shelf breakdown page (numbered boxes + table)', /#admin-audit-d-/.test(d.url()) && /Facing|Breakdown/i.test(await d.locator('#app').innerText()), d.url());
  await d.screenshot({ path: S + '/lvm-drill.png' });
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'} · errors: ${errors.length ? errors.join('; ') : 'none'}`); await b.close(); })();

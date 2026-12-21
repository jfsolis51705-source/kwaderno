// POS lock (owner, 2026-12-20: "i want pos have lock also") and the kitchen on a TV ("kitchen can share full screen on tv").
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  for (const lay of ['desktop', 'phone']) {
    const ctx = await b.newContext(lay === 'phone' ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1366, height: 820 } });
    await ctx.addInitScript((l) => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-layout', l); }, lay);
    const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(lay + ': ' + e.message)); d.setDefaultTimeout(10000);
    await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForSelector('.tile'); await d.waitForTimeout(300);
    T(await d.locator('#posLock').isVisible(), lay + ': POS shows 🔒 Lock');
    const box = async (sel) => d.locator(sel).boundingBox();
    const lb = await box('#posLock'), hb = await box('#posHome').catch(() => null), bb = lay === 'desktop' ? await box('#posBarBtn').catch(() => null) : null;
    const over = (a, c) => a && c && a.x < c.x + c.width && c.x < a.x + a.width && a.y < c.y + c.height && c.y < a.y + a.height;
    T(!over(lb, hb) && !over(lb, bb), lay + ': 🔒 does not cover Home or the menu button', JSON.stringify({ lb, hb, bb }));
    await d.locator('#posLock').click(); await d.waitForTimeout(300);
    T(await d.locator('#posHome').count() === 0 && await d.locator('#posBarBtn').count() === 0 && !(await d.evaluate(() => document.documentElement.classList.contains('posbar'))), lay + ': locked: no Home, no menu bar');
    await d.evaluate(() => { location.hash = '#home'; }); await d.waitForTimeout(400);
    T((await d.evaluate(() => location.hash)) === '#sell' && await d.locator('.tile').count() > 0, lay + ': going Home stays on the POS');
    await d.reload(); await d.waitForSelector('.tile'); await d.waitForTimeout(300);
    T(/Locked/.test(await d.locator('#posLock').textContent()), lay + ': stays locked after a reload');
    await d.locator('#posLock').click(); await d.waitForTimeout(400); T(!(await d.locator('#dlg[open]').count()), lay + ': a tap does not unlock');
    const lb2 = await box('#posLock'); await d.mouse.move(lb2.x + 10, lb2.y + 10); await d.mouse.down(); await d.waitForTimeout(1700); await d.mouse.up();
    await d.waitForSelector('#dlg[open]'); await d.locator('#dlg button', { hasText: 'Unlock' }).click(); await d.waitForTimeout(400);
    T(await d.locator('#posHome').count() === 1 && /Lock/.test(await d.locator('#posLock').textContent()) && !/Locked/.test(await d.locator('#posLock').textContent()), lay + ': hold 1.5 s + yes unlocks');
    await ctx.close();
  }
  // kitchen on a TV
  const ctx = await b.newContext({ viewport: { width: 1366, height: 820 } }); await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-layout', 'desktop'); localStorage.setItem('kw-kitfull', '0'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push('tv: ' + e.message)); d.setDefaultTimeout(10000);
  await d.goto('http://localhost:8765/phone-test.html#home-kitchen'); await d.waitForSelector('#kitTvBtn');
  await d.locator('#kitTvBtn').click(); await d.waitForSelector('#kitTvDlg');
  const t = await d.locator('#kitTvDlg').textContent();
  T(/Screen cast/.test(t) && /own browser/.test(t) && /HDMI/.test(t) && /Bluetooth carries sound only/.test(t), 'TV dialog gives cast, TV browser and HDMI, and says Bluetooth is sound only', t.slice(0, 200));
  const f0 = await d.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.view.kitchen h2')).fontSize));
  await d.locator('#kitTvMode').click(); await d.waitForTimeout(400);
  const st = await d.evaluate(() => ({ tv: document.documentElement.classList.contains('kittv'), full: document.documentElement.classList.contains('kitfull'), f: parseFloat(getComputedStyle(document.querySelector('.view.kitchen h2')).fontSize) }));
  T(st.tv && st.full && st.f > f0 * 1.2, 'TV mode: full screen kitchen with big text', JSON.stringify({ ...st, f0 }));
  T(!errs.length, 'no page errors', errs.join(' / '));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();

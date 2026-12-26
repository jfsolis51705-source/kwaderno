// 📷 Shelf Scan offline + unknown packs to the Super Admin (owner, 2026-12-26: "For now let's don't use smart ai online"; "use offline gemma4 to show
// object that it cannot read and send it to super admin KELSON terminal; then human intervention will do its work"): the online reader is not asked;
// KELSON's photo reader (stubbed) names what it knows; the rest of each shelf row that looks like a pack is cut out, KELSON AI on the phone (stubbed)
// reads a brand hint, ✕ drops one, and with "Help KELSON learn" the pictures go to reports/<store>/shelf/unknown. A plain wall makes no tile.
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs'); const os = require('os');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  // a made-up shelf: 1 row, 6 colourful packs on the left 2/3, a plain wall on the right 1/3
  const mk = await b.newPage(); const png = await mk.evaluate(() => { const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 400 }), g = c.getContext('2d');
    g.fillStyle = '#d8d4cc'; g.fillRect(0, 0, 1200, 400); const cols = ['#c0392b', '#f1c40f', '#2980b9', '#27ae60', '#8e44ad', '#e67e22'];
    for (let i = 0; i < 6; i++) { const x = 10 + i * 130; g.fillStyle = cols[i]; g.fillRect(x, 40, 120, 330); g.fillStyle = '#fff'; g.fillRect(x + 10, 120, 100, 60); g.fillStyle = '#111'; g.font = 'bold 26px sans-serif'; g.fillText('BR' + i, x + 22, 160);
      for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#000' : '#fff'; g.fillRect(x + 8 + k * 13, 250, 9, 70); } }
    return c.toDataURL('image/png').split(',')[1]; }); await mk.close();
  const IMG = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kwshelf-')), 'shelf.png'); fs.writeFileSync(IMG, Buffer.from(png, 'base64'));
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-scanai-ok', '1');
    window.__calls = 0; window.__asks = 0;
    window.kwReadServer = { status: () => 'ready', check: async () => true, gemma: () => true, gemmaReady: async () => true, shelf: async () => { window.__calls++; return []; } };
    // the photo reader knows the first pack only (left 0-11%)
    window.__kwShelfPhotoStub = async () => [{ key: 'pf:0', name: 'Ligo Sardines', read: 'Ligo Sardines', p: null, sku: null, facings: 1, count: 1, boxes: [[0.008, 0.1, 0.1, 0.83]], score: 0.9 }];
  });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(20000);
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  await p.locator('.app', { hasText: 'Scanner' }).click(); await p.click('#scShelf'); await p.waitForSelector('#ssCard');
  await p.selectOption('#ssRows', '1');
  // KELSON AI on the phone, only from here (a bare stub at start-up would take over the app's start)
  await p.evaluate(() => { window.kwAI = { ready: () => true, ask: async () => { window.__asks++; return window.__asks === 1 ? 'none' : '555 Tuna Mechado'; } }; });
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#ssTake')]); await fc.setFiles(IMG);
  if (await p.locator('#scanAiYes').count()) await p.click('#scanAiYes');
  await p.waitForSelector('#ssUnk', { timeout: 30000 }).catch(() => {});
  await p.waitForFunction(() => !/reading…/.test(document.getElementById('ssUnk')?.innerText || 'reading…'), null, { timeout: 30000 }).catch(() => {});
  const r = await p.evaluate(() => ({ tiles: document.querySelectorAll('.ssUnkTile').length, hints: [...document.querySelectorAll('.ssUnkHint')].map((e) => e.textContent), boxes: document.querySelectorAll('.ss-unk').length,
    list: document.getElementById('ssList')?.innerText || '', smart: document.getElementById('ssSmart')?.textContent || '', agree: !!document.getElementById('ssUnkAgree'), calls: window.__calls,
    lefts: [...document.querySelectorAll('.ss-unk')].map((e) => parseFloat(e.style.left)) }));
  T(r.calls === 0, 'the online smart AI is not asked (off for now)', JSON.stringify(r));
  T(/Ligo Sardines/.test(r.list), "the photo reader's product shows in the list", r.list);
  T(r.tiles >= 3 && r.tiles <= 6 && r.boxes === r.tiles, `the packs it didn't know show as "Not recognised" tiles with orange boxes (${r.tiles})`, JSON.stringify(r));
  T(r.lefts.every((x) => x > 5 && x < 66), 'no tile on the known pack or on the plain wall', JSON.stringify(r.lefts));
  T(r.hints.some((x) => /555 Tuna Mechado/.test(x)) && !r.hints.some((x) => /none/i.test(x)), 'KELSON AI on the phone writes a brand hint; "none" is not shown', JSON.stringify(r.hints));
  T(/KELSON AI on the phone/.test(r.smart), 'the whole-shelf read with KELSON AI on the phone stays available (offline, slow)', r.smart);
  T(r.agree, 'without "Help KELSON learn" it asks to turn it on (no sending)', JSON.stringify(r));
  await p.locator('.ssUnkOff').first().click();
  await p.click('#ssUnkAgreeOn'); await p.waitForTimeout(1500);
  const n0 = await p.evaluate(() => document.querySelectorAll('.ssUnkTile').length);
  await p.click('#ssUnkSend'); await p.waitForTimeout(1500);
  const sent = await p.evaluate(() => { const e = [...window.__store.entries()].find(([k]) => /^reports\/[^/]+\/shelf\/unknown$/.test(k)); return e ? { path: e[0], items: e[1].items.map((x) => ({ img: /^data:image\/jpeg/.test(x.img), n: x.img.length, hint: x.hint })) } : null; });
  T(sent && sent.items.length === n0 - 1 && sent.items.every((x) => x.img && x.n < 40000), 'sent: the pack pictures (minus the ✕ one) go to reports/<store>/shelf/unknown, small JPEGs', JSON.stringify(sent));
  T(sent && sent.items.some((x) => x.hint === '555 Tuna Mechado'), 'the hint goes with it for the team', JSON.stringify(sent));
  T(/✓ Sent/.test(await p.locator('#ssUnk').innerText()), 'the tiles say Sent');
  T(!errs.length, 'no page errors', errs.join(' | '));
  await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL crashed: ' + e.message); process.exit(1); });

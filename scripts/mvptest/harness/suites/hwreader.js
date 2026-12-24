// 📒 Messy handwriting reader (owner, 2026-12-24: "i want super admin to know if the tensor flow already knows how to read messy handwriting";
// "all messy handwriting will be direct to super admin data then update the tensorflow … offline"; "as long as they agree on data privacy"):
// stores with "Help KELSON learn" send confirmed letter shapes (16×16 ink dots) and their phone's own page scores; the Super Admin sees a
// verdict, trains a small TensorFlow.js network from every store's shapes and publishes it; phones run it offline. Needs ./tf/tf.min.js.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(15000);
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  const db = (fn, ...a) => p.evaluate(async ([src, a]) => { const db = await window.claude.use('db'); return (0, eval)('(' + src + ')')(db, ...a); }, [fn.toString(), a]);
  // made-up handwriting: 8 letters, each a stroke pattern drawn with random jitter and specks (no real person's writing)
  const shapes = await p.evaluate(() => { const L = 'ABCDEFGH'.split(''), out = [];
    const draw = (c) => { const g = new Uint8Array(256), set = (x, y) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && x < 16 && y >= 0 && y < 16) g[y * 16 + x] = 1; }, j = () => (Math.random() - 0.5) * 2.2, k = c.charCodeAt(0) - 65;
      for (let t = 0; t < 16; t++) { if (k & 1) set(3 + j() / 2, t); if (k & 2) set(t, 3 + j() / 2); if (k & 4) set(t + j() / 2, t + j() / 2); if (!(k & 1)) set(12 + j() / 2, t); if (k === 0 || k === 7) set(t, 12 + j() / 2); if (k === 3 || k === 6) set(15 - t, t + j() / 2); }
      for (let n = 0; n < 4; n++) set(Math.random() * 16, Math.random() * 16);
      const bits = new Uint32Array(8); g.forEach((v, i) => { if (v) bits[i >> 5] |= 1 << (i & 31); }); return [...bits].map((n) => (n >>> 0).toString(16).padStart(8, '0')).join(''); };
    for (let s = 0; s < 3; s++) { const list = []; for (const c of L) for (let n = 0; n < 40; n++) list.push([c, draw(c)]); out.push(list); } return out; });
  // the phone side: kw-hwscore + pen memory → summary learned.hw / penS, only with "Help KELSON learn"
  await p.evaluate((mem) => { localStorage.setItem('kw-penmem', JSON.stringify({ v: 1, s: mem.slice(0, 120) })); localStorage.setItem('kw-hwscore', JSON.stringify([55, 60, 58, 62, 64, 70, 78, 81].map((acc) => ({ at: '2026-12-24', acc, mem: 100 })))); }, shapes[0]);
  await db(async (db) => { const prof = (await db.doc('store/profile').get()).data() || {}; await db.doc('store/profile').set({ ...prof, share: { ...(prof.share || {}), learn: false } }); });
  await p.reload(); await p.waitForTimeout(5000);
  const summary = () => p.evaluate(() => [...window.__store.entries()].find(([k, v]) => /^stores\/[^/]+$/.test(k) && v.ownerStore)?.[1] || null);
  T(!(await summary())?.learned?.penS, 'no consent ("Help KELSON learn" off): no letter shapes leave the phone', JSON.stringify((await summary())?.learned || null).slice(0, 200));
  await db(async (db) => { const prof = (await db.doc('store/profile').get()).data() || {}; await db.doc('store/profile').set({ ...prof, share: { ...(prof.share || {}), learn: true } }); });
  await p.waitForTimeout(4500);
  const L = (await summary())?.learned;
  T(L?.hw?.pages === 8 && L.hw.first === 60 && L.hw.recent === 71, 'with consent: the phone sends its page scores (first 5 avg 60%, last 5 avg 71%)', JSON.stringify(L?.hw));
  T(Array.isArray(L?.penS) && L.penS.length === 120 && L.penS.every((x) => x[0].length === 1 && /^[0-9a-f]{64}$/.test(x[1])), 'with consent: letter shapes only (one letter + 64 hex ink dots), never photos', JSON.stringify(L?.penS?.[0]));
  // two more stores with shapes
  await db(async (db, sh) => { await db.doc('stores/zzhw2').set({ name: 'Store two', country: 'PH', share: { learn: true }, learned: { hw: { pages: 6, first: 50, recent: 66, mem: 120 }, penS: sh[1] } });
    await db.doc('stores/zzhw3').set({ name: 'Store three', country: 'PH', share: { learn: true }, learned: { hw: { pages: 4, first: 40, recent: 52, mem: 120 }, penS: sh[2] } }); }, shapes);
  await p.goto('http://localhost:8765/phone-test.html#admin-learned'); await p.waitForSelector('#hwReader', { timeout: 15000 }).catch(() => {});
  const v0 = await p.locator('#hwVerdict').innerText().catch(() => '');
  T(/Not yet|Getting there/.test(v0) && /not trained/.test(v0 + (await p.locator('#hwModelPill').innerText().catch(() => ''))) || /No reader trained/.test(await p.locator('#hwModelPill').innerText().catch(() => '')), 'Super Admin sees the verdict before training', v0);
  T(/\d+ letters from 3 stores/.test(await p.locator('#hwPool').innerText().catch(() => '')) && (await p.locator('#hwRows tr').count()) >= 4, 'it counts letters per store and lists each store with first / last page scores');
  await p.click('#hwTrain'); await p.waitForFunction(() => /Trained on|stopped|Need/.test(document.getElementById('hwMsg')?.textContent || ''), null, { timeout: 120000 }).catch(() => {});
  const msg = await p.locator('#hwMsg').innerText().catch(() => '');
  const M = await db(async (db) => { const d = await db.doc('network/hwmodel').get(); return d.exists ? d.data() : null; });
  T(/Trained on \d+ letters from 3 stores: \d+% right/.test(msg) && M?.classes?.length === 8 && M.w1.length === 256 * M.h, 'Train builds the TensorFlow reader and publishes it to network/hwmodel', msg);
  T(M && M.acc >= 80, `the reader is right on letters it never saw (${M?.acc}%)`, JSON.stringify({ acc: M?.acc, n: M?.n }));
  const v1 = await p.locator('#hwVerdict').innerText().catch(() => '');
  T(/Getting there|Yes|Not yet/.test(v1) && /\d+% on unseen letters|\d+% right on letters/.test(v1), 'the verdict now shows the reader\'s score', v1);
  // a phone uses it offline: plain JavaScript, no download
  const hits = await p.evaluate((sh) => { let ok = 0, n = 0; for (const [c, hx] of sh[0].slice(120)) { const g = window.kwLearn.hw(hx); if (g) { n++; if (g.t === c) ok++; } } return { ok, n }; }, shapes);
  T(hits.n > 40 && hits.ok / hits.n >= 0.85, `phones read letters with it offline (${hits.ok}/${hits.n} sure answers right)`, JSON.stringify(hits));
  T(!errs.length, 'no page errors', errs.join(' | '));
  await b.close(); console.log(fails ? `FAILED ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();

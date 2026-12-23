// Exports the chat's icon menus (SUBJ in demo/kwaderno-mvp.html) to data/kelson-faq/icon-menus.json, in English, Tagalog and Bahasa Indonesia,
// for the Business Knowledge PDF and the Super Admin terminal. Needs the test page: cd scripts/mvptest/harness && sh build-tests.sh && python3 -m http.server 8765
// Usage: node scripts/kb-pdf/export_menus.js [url]
const fs = require('fs'), path = require('path'); const { chromium } = require('playwright');
(async () => { const url = process.argv[2] || 'http://localhost:8765/phone-test.html#home'; const b = await chromium.launch(); const p = await b.newPage();
  await p.goto(url); await p.waitForTimeout(3000);
  await p.evaluate(async () => { const db = await window.claude.use('db'); const r = await db.doc('store/profile').get(); await db.doc('store/profile').set({ ...(r.exists ? r.data() : {}), birthMD: '03-21' }); });
  await p.click('#zodiacBtn'); await p.waitForFunction(() => typeof window.__kwSubjList === 'function', null, { timeout: 15000 });
  const out = { v: 1, note: 'Made by scripts/kb-pdf/export_menus.js from the app; do not edit by hand.', langs: {} };
  for (const lg of ['en', 'tl', 'id']) out.langs[lg] = await p.evaluate((l) => window.__kwSubjList(l), lg);
  const f = path.join(__dirname, '../../data/kelson-faq/icon-menus.json'); fs.writeFileSync(f, JSON.stringify(out, null, 1) + '\n');
  // the Super Admin terminal keeps its own copy (it is one file, also used offline by the desktop kit)
  const tf = path.join(__dirname, '../../admin-terminal/index.html'), th = fs.readFileSync(tf, 'utf8'), blob = JSON.stringify(out).replace(/</g, '\\u003c');
  const nh = th.replace(/(<script type="application\/json" id="kwIconMenus">)[\s\S]*?(<\/script>)/, (m, a, b) => a + blob + b); if (nh === th && !th.includes(blob)) throw new Error('kwIconMenus block not found in the terminal'); fs.writeFileSync(tf, nh);
  console.log('wrote', f, out.langs.en.length, 'icons,', out.langs.en.reduce((a, s) => a + s.opts.length, 0), 'options'); await b.close(); })();

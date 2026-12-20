const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const errors = []; let fails = 0;
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const d = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage(); d.on('pageerror', (e) => errors.push(e.message)); d.setDefaultTimeout(6000);
  await d.goto('http://localhost:8765/phone-test.html#admin-kb'); await d.waitForTimeout(500);
  await d.locator('#kbAuto').uncheck(); await d.locator('#kbAutoPub').uncheck(); await d.waitForTimeout(200); // test the manual review path
  await d.evaluate(async () => {
    window.__calls = []; const j0 = window.__sample?.json;
    window.__sample = Object.assign(async () => ({ text: '' }), { json: async (p) => { if (!p.includes('You write short, practical guidance')) return j0 ? j0(p) : {}; window.__calls.push(p);
      if (/manok/.test(p.split('Rules:')[0])) return { offtopic: true };
      return { offtopic: false, q: 'Paano magtinda ng yelo sa tindahan?', cat: 'Paglago', keywords: ['yelo', 'ice', 'freezer'], bullets: ['Linisin ang tubig at lalagyan.', 'Kuwentahin ang dagdag na kuryente.', 'Itanong sa munisipyo kung may permit.'], steps: ['Alamin ang presyo ng yelo sa paligid.'], link: 'expenses',
        en: { q: 'How do I sell ice at my store?', bullets: ['Use clean water and containers.', 'Count the extra electricity cost.', 'Ask the municipality about permits.'], steps: ['Check ice prices nearby.'] } }; } });
    const db = await window.claude.use('db'); const now = new Date().toISOString();
    await db.doc('stores/s-q1').set({ name: 'Store Q1', days: [], items: [], asks: [
      { q: 'paano itaas ang presyo ng paninda nang hindi nawawala ang suki', at: now, kind: 'none' },
      { q: 'Paano magtinda ng yelo para kumita?', at: now, kind: 'none' },
      { q: 'Paano mag-alaga ng manok sa tindahan?', at: now, kind: 'none' } ] });
  });
  await d.waitForTimeout(400);
  const rows = await d.locator('.list li').allTextContents();
  check('3 questions need an answer', rows.length === 3, rows.join(' || '));
  check('existing answer suggested for the price question', rows.some((r) => /itaas ang presyo/.test(r) && /Existing answer fits/.test(r)), rows.join(' || '));
  await d.getByRole('button', { name: /Auto-answer 3/ }).click(); await d.waitForTimeout(1500);
  const calls = await d.evaluate(() => window.__calls);
  check('Claude called only for new topics (2 calls, not 3)', calls.length === 2, calls.length);
  check('Claude prompt includes network data from the stores', calls[0]?.includes('Median gross margin') && calls[0]?.includes('stores ('), calls[0]?.slice(0, 200));
  const kb = await d.evaluate(() => [...window.__store.entries()].filter(([k]) => /^network\/kb\/items\//.test(k)).map(([k, v]) => [k, v]));
  check('price question reused the existing answer (wording added, no AI)', kb.some(([k, v]) => k.endsWith('raise-price') && v.alts?.some((a) => /itaas ang presyo/.test(a))), JSON.stringify(kb.map(([k]) => k)));
  const meta = await d.evaluate(() => window.__store.get('admin/kbmeta'));
  check('one Claude draft waiting for review', meta?.drafts?.length === 1, JSON.stringify(meta?.drafts?.map((x) => x.q)));
  check('not-business question hidden', meta?.dismissed?.length >= 1, JSON.stringify(meta?.dismissed));
  check('nothing left needing an answer', (await d.locator('text=Nothing waiting').count()) === 1, await d.locator('.card').last().textContent());
  await d.getByRole('button', { name: 'Review & publish' }).click(); await d.waitForSelector('dialog[open] #kbQ');
  check('draft opens with Taglish and English filled', (await d.locator('#kbQ').inputValue()).includes('yelo') && (await d.locator('#kbQen').inputValue()).includes('ice'));
  await d.getByRole('button', { name: 'Publish to all stores' }).click(); await d.waitForTimeout(400);
  const pub = await d.evaluate(() => [...window.__store.entries()].filter(([k, v]) => /^network\/kb\/items\/kb-/.test(k)).map(([, v]) => v));
  check('published with source "Claude, approved" and English', pub.length === 1 && pub[0].source === 'ai-approved' && pub[0].en?.q === 'How do I sell ice at my store?', JSON.stringify(pub));
  check('draft removed after publishing', ((await d.evaluate(() => window.__store.get('admin/kbmeta')))?.drafts || []).length === 0);
  await d.screenshot({ path: process.argv[2] + '/adminai.png' });
  // store side: the offline brain now knows both
  await d.setViewportSize({ width: 390, height: 844 }); await d.goto('http://localhost:8765/phone-test.html#home'); await d.waitForSelector('#aiQ');
  const ask = async (q) => { await d.fill('#aiQ', q); await d.press('#aiQ', 'Enter'); await d.waitForTimeout(120); return d.locator('.banner h3').first().textContent(); };
  check('store answers the ice question offline', (await ask('Paano magtinda ng yelo para kumita?')) === 'Paano magtinda ng yelo sa tindahan?');
  check('store answers the price question with the reused answer', (await ask('paano itaas ang presyo ng paninda nang hindi nawawala ang suki')) === 'Paano magtaas ng presyo nang hindi nawawala ang suki?');
  await d.evaluate(() => document.getElementById('langToggle').click()); await d.waitForTimeout(100);
  check('…and in English', (await ask('How do I sell ice?')) === 'How do I sell ice at my store?');
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'} · errors: ${errors.length ? errors.join('; ') : 'none'}`); await b.close(); })();

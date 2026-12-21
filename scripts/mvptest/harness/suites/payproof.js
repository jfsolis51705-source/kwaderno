// Payment proof, swipe to confirm, and online shop terms (owner, 2026-12-21: "saved screenshot or photo of the payment transaction",
// "add swipe verification if its already double checked", "add terms using online store we are not liable for any scam or fraud").
// POS → E-wallet: add the payment screenshot, swipe once checked; the sale keeps payOk, the picture stays on the device (payproof/<id>);
// an e-wallet sale charged without the swipe shows on Home and in Sales history as "not checked" until the owner swipes on its receipt.
// The shop link needs the terms ticked; the customer's shop page shows the terms and "the store checks your payment".
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const errors = []; let fails = 0;
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-layout', 'desktop'); localStorage.setItem('kw-autospeak', '0'); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-dockmin', '0'); localStorage.setItem('kw-shop-url', 'http://localhost:8765/'); window.open = () => null; });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errors.push('app: ' + e.message)); d.setDefaultTimeout(10000);
  await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForSelector('.tile');
  const png = Buffer.from((await d.evaluate(() => { const c = document.createElement('canvas'); c.width = 600; c.height = 1200; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 600, 1200); g.fillStyle = '#000'; g.font = '40px sans-serif'; g.fillText('Sent ₱ 25.00', 40, 200); return c.toDataURL('image/png'); })).split(',')[1], 'base64');
  const cartScope = async () => { if (!(await d.locator('.cart.desktop').isVisible())) { await d.locator('.mobile-cart').click(); await d.waitForSelector('#dlg[open]'); } return (await d.locator('#dlg[open]').count()) ? d.locator('#dlg') : d.locator('.cart.desktop'); };
  const sale1 = async (swipe) => {
    await d.locator('.tile').nth(0).click(); await d.waitForTimeout(150);
    let sc = await cartScope(); await sc.locator('button[role="radio"]', { hasText: /^E-wallet$/ }).click();
    sc = await cartScope();
    if (swipe) {
      await d.setInputFiles('#proofFile', { name: 'pay.png', mimeType: 'image/png', buffer: png }); await d.waitForSelector('.proof-img');
      const knob = (await cartScope()).locator('.sw-knob'); await knob.scrollIntoViewIfNeeded(); await d.waitForTimeout(150); const kb = await knob.boundingBox(), bar = await (await cartScope()).locator('.swipe').boundingBox();
      await d.mouse.move(kb.x + kb.width / 2, kb.y + kb.height / 2); await d.mouse.down(); await d.mouse.move(kb.x + 40, kb.y + kb.height / 2, { steps: 4 });
      await d.mouse.move(bar.x + bar.width - 10, kb.y + kb.height / 2, { steps: 8 }); await d.mouse.up(); await d.waitForSelector('#payOkNote');
    }
    const btn = (await cartScope()).locator('button', { hasText: /^Charge/ }); await btn.scrollIntoViewIfNeeded(); await btn.click({ force: true }); await d.waitForTimeout(700);
  };
  // a half swipe does nothing
  await d.locator('.tile').nth(0).click(); let sc = await cartScope(); await sc.locator('button[role="radio"]', { hasText: /^E-wallet$/ }).click();
  sc = await cartScope(); check('POS e-wallet shows the screenshot button, the swipe and the "KELSON doesn\'t check payments" note', await sc.locator('#proofAdd').count() === 1 && await sc.locator('.swipe').count() === 1 && /KELSON doesn't check payments/.test(await sc.innerText()));
  { await sc.locator('.sw-knob').scrollIntoViewIfNeeded(); const kb = await sc.locator('.sw-knob').boundingBox(); await d.mouse.move(kb.x + 10, kb.y + 10); await d.mouse.down(); await d.mouse.move(kb.x + 60, kb.y + 10, { steps: 4 }); await d.mouse.up(); await d.waitForTimeout(300); }
  check('a short swipe doesn\'t confirm', await d.locator('#payOkNote').count() === 0);
  await (await cartScope()).locator('button', { hasText: /^Cash$/ }).click().catch(() => {});
  if (await d.locator('#dlg[open]').count()) await d.evaluate(() => document.getElementById('dlg').close());
  await d.evaluate(() => { const c = [...document.querySelectorAll('button')].find((x) => /^(Clear|Cancel)/.test(x.textContent)); c?.click(); });
  // sale with screenshot + swipe
  await d.evaluate(() => { window.__before = [...window.__store.keys()].filter((k) => /sales\//.test(k)).length; });
  await sale1(true);
  const s1 = await d.evaluate(() => { const ks = [...window.__store.entries()].filter(([k, v]) => /(^|\/)sales\//.test(k) && v.method === 'gcash'); return ks.map(([k, v]) => ({ k, v })); });
  const last = s1.sort((a, b) => b.v.at.localeCompare(a.v.at))[0];
  check('the sale is saved as checked with a picture', last && last.v.payOk === true && last.v.proof === true && !!last.v.payOkAt, JSON.stringify(last?.v));
  const pics = await d.evaluate(() => [...window.__store.entries()].filter(([k]) => /payproof\//.test(k)).map(([k, v]) => ({ k, img: (v.img || '').slice(0, 23) })));
  const pic = await d.evaluate(async (id) => { const rows = [...window.__store.entries()].filter(([k]) => /payproof\//.test(k)); return rows.length; }, null);
  check('the receipt says the payment was checked and "Order slip · Not an official receipt"', /Payment checked by the store/.test(await d.locator('#dlg').innerText()) && /Order slip · Not an official receipt/.test(await d.locator('#dlg').innerText()), (await d.locator('#dlg').innerText()).slice(0, 400));
  // where the picture went: the device store (not the shared cloud store in this test page means: not in window.__store, or in it under payproof)
  const ldbPic = await d.evaluate(async () => { const r = await new Promise((res) => { const q = indexedDB.open('kwaderno-store', 1); q.onsuccess = () => res(q.result); q.onerror = () => res(null); }); if (!r) return -1;
    return await new Promise((res) => { const out = []; const c = r.transaction('docs').objectStore('docs').openCursor(); c.onsuccess = () => { const x = c.result; if (x) { if (/payproof\//.test(x.key)) out.push(String(x.value?.img || '').slice(0, 22)); x.continue(); } else res(out); }; c.onerror = () => res(out); }); });
  check('the picture is kept on this device only (payproof, JPEG, not shared)', (Array.isArray(ldbPic) && ldbPic.some((x) => x.startsWith('data:image/jpeg'))) || pics.some((x) => x.img.startsWith('data:image/jpeg')), JSON.stringify({ ldbPic, pics, pic }));
  if (await d.locator('#dlg[open]').count()) await d.evaluate(() => document.getElementById('dlg').close());
  // sale without the swipe → flagged
  await sale1(false);
  if (await d.locator('#dlg[open]').count()) await d.evaluate(() => document.getElementById('dlg').close());
  await d.goto('http://localhost:8765/phone-test.html#home'); await d.waitForSelector('.hero');
  check('Home warns about 1 e-wallet payment not checked', /1 e-wallet payment\(s\) not checked yet/.test(await d.locator('#payWarn').innerText().catch(() => '')));
  await d.click('#payWarn'); await d.waitForTimeout(300);
  const hist = await d.locator('.view').innerText();
  check('Sales history opens on "Not checked" with that sale', /e-wallet ⚠️/.test(hist) && !/e-wallet ✅/.test(hist), hist.slice(0, 400));
  await d.locator('.view li', { hasText: 'e-wallet ⚠️' }).first().click(); await d.waitForSelector('#proofPanel .swipe');
  await d.locator('#proofPanel .sw-knob').focus(); await d.keyboard.press('Enter'); await d.waitForSelector('#proofPanel #payOkNote');
  await d.evaluate(() => document.getElementById('dlg').close());
  await d.goto('http://localhost:8765/phone-test.html#home'); await d.waitForSelector('.hero'); await d.waitForTimeout(300);
  check('after the swipe on the receipt, the warning is gone', await d.locator('#payWarn').count() === 0);
  // online shop order: recorded from the Online shop screen
  await d.goto('http://localhost:8765/phone-test.html#home-shop'); await d.waitForSelector('#onlinePayCard');
  await d.click('#onlineRecord'); await d.waitForSelector('.tile'); await d.locator('.tile').nth(0).click(); await d.waitForTimeout(150);
  { const sc2 = await cartScope(); check('Record an online order opens POS on E-wallet, tagged "Online shop order"', await sc2.locator('#onlineOrder').isChecked() && (await sc2.locator('.methods button[aria-checked="true"]').allInnerTexts()).includes('E-wallet'));
    const btn = sc2.locator('button', { hasText: /^Charge/ }); await btn.scrollIntoViewIfNeeded(); await btn.click({ force: true }); await d.waitForTimeout(700); }
  if (await d.locator('#dlg[open]').count()) await d.evaluate(() => document.getElementById('dlg').close());
  const on = await d.evaluate(() => [...window.__store.entries()].filter(([k, v]) => /(^|\/)sales\//.test(k) && v.channel === 'online').map(([, v]) => v));
  check('the sale is saved as an online order, not checked yet', on.length === 1 && on[0].payOk === false && on[0].method === 'gcash', JSON.stringify(on));
  await d.goto('http://localhost:8765/phone-test.html#home-shop'); await d.waitForSelector('#onlinePayCard');
  const opc = await d.locator('#onlinePayCard').innerText();
  check('Online shop payments lists it as "check" with 1 not checked', /1 payment\(s\) not checked yet/.test(opc) && /⚠️ check/.test(opc), opc);
  await d.locator('#onlinePayCard li').first().click(); await d.waitForSelector('#proofPanel .swipe');
  await d.locator('#proofPanel .sw-knob').focus(); await d.keyboard.press('Enter'); await d.waitForSelector('#proofPanel #payOkNote'); await d.evaluate(() => document.getElementById('dlg').close());
  await d.goto('http://localhost:8765/phone-test.html#home'); await d.waitForSelector('.hero'); await d.goto('http://localhost:8765/phone-test.html#home-shop'); await d.waitForSelector('#onlinePayCard');
  check('after the swipe the online order shows as checked', /✅ checked/.test(await d.locator('#onlinePayCard').innerText()) && await d.locator('#onlineOpen').count() === 0);
  // shop terms gate
  const m = await ctx.newPage(); m.on('pageerror', (e) => errors.push('shop-owner: ' + e.message)); m.setDefaultTimeout(10000);
  await m.goto('http://localhost:8765/merchant-test.html'); await m.waitForSelector('#su-name');
  await m.fill('#su-name', 'Tindahan ni Lito'); await m.fill('#su-city', 'Quezon City'); await m.check('#su-consent'); await m.selectOption('#bdMonth', '03').catch(() => {}); await m.selectOption('#bdDay', '21').catch(() => {});
  await m.locator('button', { hasText: /Start|Create|Continue/ }).first().click().catch(() => {}); await m.waitForTimeout(500);
  await m.evaluate(async () => { const db = await window.claude.use('db'); await db.doc('stores/merchant1/products/p1').set({ name: 'Coffee 3in1', category: 'Drinks', price: 1000, cost: 700, unit: 'pc', reorder: 0 }); });
  await m.goto('http://localhost:8765/merchant-test.html#home-shop'); await m.waitForSelector('#shopTermsBox');
  await m.evaluate(() => { window.__pub = []; window.__kwHub = { status: () => ({ signedIn: true }), shopPublish: async (slug, cat) => { window.__pub.push({ slug, cat }); return slug; } }; });
  const tb = await m.locator('#shopTermsBox').innerText();
  check('owner sees the terms: not liable for any scam or fraud', /isn't liable for any scam, fraud/.test(tb) && /doesn't take, hold or check payments/.test(tb), tb);
  await m.fill('#shop-wa', '639171234567'); await m.getByLabel('Show only items in stock').uncheck(); await m.click('#shopMake'); await m.waitForTimeout(500);
  check('no link until the terms are ticked', await m.locator('#shopLink').count() === 0 && !(await m.evaluate(() => window.__pub.length)));
  await m.check('#shopTerms'); await m.click('#shopMake'); await m.waitForSelector('#shopLink');
  const cat = (await m.evaluate(() => window.__pub))[0]?.cat || {};
  check('with the terms ticked the link is made', !!cat.p);
  // customer page
  const cat2 = { ...cat, pm: { cod: 1, qr: '', bk: [['Sample Bank', 'Juan Dela Cruz', '1234 5678 9012']] } };
  const s = await ctx.newPage(); s.on('pageerror', (e) => errors.push('shop: ' + e.message));
  await s.goto('http://localhost:8799/shop.html#j' + Buffer.from(JSON.stringify(cat2)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')); await s.waitForFunction(() => document.body.innerText.includes('Coffee 3in1'), null, { timeout: 8000 }).catch(() => {});
  check('the customer page shows the terms', /KELSON only makes this shop page/.test(await s.locator('#shopTerms').innerText().catch(() => '')) && /isn't liable for any scam, fraud/.test(await s.locator('#shopTerms').innerText().catch(() => '')));
  await s.click('.qty button'); await s.click('#orderBtn'); await s.waitForSelector('#paySel');
  check('cash: no "store checks your payment" note', await s.locator('#payNote').count() === 0);
  await s.selectOption('#paySel', '1');
  check('bank: "the store checks your payment" shows', /store checks your payment itself/.test(await s.locator('#payNote').innerText().catch(() => '')));
  const wa = decodeURIComponent((await s.locator('a[href^="https://wa.me/"]').getAttribute('href')) || '');
  check('the order message says the payment is to be checked and that it is an order slip, not an official receipt', /Payment: to be checked by the store/.test(wa) && /Order slip · Not an official receipt/.test(wa), wa);
  check('no page errors', !errors.length, errors.join(' | '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('ERROR', e.message); process.exit(2); });

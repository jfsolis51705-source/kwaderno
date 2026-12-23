// Think mode picks itself (owner, 2026-12-23): simple questions → fast, hard ones → think. Run: node thinkpicktest.js http://localhost:<port>/index.html
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(process.argv[2]); await p.waitForTimeout(2500);
  const simple = ["what is markup", "how do I add a product", "paano magdagdag ng produkto", "store hours", "ano ang FIFO", "apa itu margin", "how to print receipt", "hello", "thank you", "where is the scanner"];
  const hard = ["matumal ang benta, ano gagawin ko?", "why is my profit so small even though sales are good", "should I give credit to my neighbour", "which is better supplier A or supplier B for rice", "how can we grow sales this month", "my staff is stealing what should I do", "bakit lugi ang tindahan", "kenapa penjualan turun", "do I need a BIR permit for my sari-sari store", "plan for opening a second branch"];
  const r = await p.evaluate(([s, h]) => ({ s: s.map(q => [q, window.__kwThink.HARD(q)]), h: h.map(q => [q, window.__kwThink.HARD(q)]), mode: window.__kwThink.TMODE() }), [simple, hard]);
  const sOk = r.s.filter(x => !x[1]).length, hOk = r.h.filter(x => x[1]).length;
  console.log("mode", r.mode, "| simple → fast", sOk + "/10", r.s.filter(x => x[1]).map(x => x[0]).join("; "), "| hard → think", hOk + "/10", r.h.filter(x => !x[1]).map(x => x[0]).join("; "), "| errors", errs.length);
  await b.close(); })();

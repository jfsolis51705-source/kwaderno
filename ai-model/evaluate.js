require('../scanner-pwa-src/faq.js'); require('../scanner-pwa-src/meaning.js'); const fs = require('fs'); const K = globalThis.KelsonFAQ;
const ai = globalThis.KelsonMeaning.load(JSON.parse(fs.readFileSync(process.argv[2] || 'kelson-meaning.json')));
const F = [ // what an owner would have: auto answers + their own
 { id: 'hours', topic: 'hours', q: 'What time are you open?', alt: ['Anong oras kayo bukas?', 'Aap kab khulte hain?'], a: 'h' },
 { id: 'location', topic: 'where', q: 'Where are you located?', alt: ['Saan kayo?', 'Aap kahan hain?'], a: 'l' },
 { id: 'delivery', topic: 'deliver', q: 'Do you deliver?', alt: ['May delivery ba?', 'Delivery hai?'], a: 'd' },
 { id: 'payment', topic: 'pay', q: 'How can I pay?', alt: ['Paano magbayad?', 'Adayegi kaise karein?'], a: 'p' },
 { id: 'order', topic: 'order', q: 'How do I order?', alt: ['Paano umorder?'], a: 'o' },
 { id: 'contact', topic: 'contact', q: 'How can I contact you?', alt: ['Ano number niyo?'], a: 'c' },
 { id: 'menu', topic: 'menu', q: 'What do you sell?', alt: ['Menu?', 'Ano meron kayo?'], a: 'm' },
 { id: 'credit', q: 'Can I buy on credit and pay later?', a: 'cr' }, { id: 'discount', q: 'Do you give discounts?', a: 'di' },
 { id: 'wholesale', q: 'Do you have a wholesale price for big orders?', a: 'wh' }, { id: 'wifi', q: 'Do you have wifi?', a: 'wi' },
 { id: 'parking', q: 'Is there parking?', a: 'pa' }, { id: 'dine_in', q: 'Can we sit and eat inside?', a: 'dn' }, { id: 'returns', q: 'Can I return or exchange an item?', a: 're' },
 { id: 'booking', q: 'Can I book an appointment or reserve?', a: 'bo' }];
const P = ['Spanish Latte 16oz', 'Asukal Puti 1kg', 'Cheeni 1kg', 'Doodh 1L', 'Ensaymada', 'Lucky Me Pancit Canton 60g', 'Itlog (dozen)', 'Tapal Danedar 190g', 'Chawal Basmati 1kg', 'Mantika 1L', 'Bigas 1kg'].map((n, i) => ({ n, p: 1000 + i }));
const T = JSON.parse(fs.readFileSync(process.argv[4] || 'test.json'));
for (const useAi of [false, true]) {
  let right = 0, wrong = 0, owner = 0; const bad = [];
  for (const [lab, q] of T) {
    const r = K.answer(q, F, P, useAi ? { ai } : {});
    const exp = lab === 'price' || lab === 'availability' ? 'product' : lab === 'human' ? 'human' : lab === 'greeting' || lab === 'thanks' ? 'smalltalk' : 'faq:' + lab;
    const got = r.kind === 'faq' ? 'faq:' + r.faq.id : r.kind;
    if (got === exp || (exp === 'product' && r.kind === 'none' && r.reason === 'product')) right++;
    else if (r.kind === 'none' || (exp === 'human' && got === 'none') || (exp === 'smalltalk' && got === 'none')) { owner++; bad.push(['→owner', lab, q]); }
    else { wrong++; bad.push(['WRONG ' + got, lab, q]); }
  }
  console.log(`${useAi ? 'WITH AI   ' : 'rules only'}: right ${right}/${T.length} (${(100 * right / T.length).toFixed(0)}%) · passed to owner ${owner} · wrong answer ${wrong}`);
  if (useAi && process.argv[3]) bad.forEach((b) => console.log('  ', b.join(' | ')));
}

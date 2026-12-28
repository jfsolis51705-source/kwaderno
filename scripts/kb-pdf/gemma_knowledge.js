// Gemma 4 chat knowledge = the PDFs (owner, 2026-12-23: "Download the all pdf to gemma4 chat knowledge"). Puts the same sources the PDFs are made from
// into the pages where Gemma 4 answers, so the chat uses them with every question (Gemma 4 isn't retrained: the right notes are handed to it each time):
//   - KELSON English Reading & Reply Guide (scripts/kb-pdf/english_guide.json) → #kwEnGuide in the store app and the Super Admin terminal
//   - Business Knowledge Pack answers (data/kelson-faq/biz-kb.json) → #kwBizKb in the store app and the terminal
//   - icon menus (data/kelson-faq/icon-menus.json) are kept in the terminal by export_menus.js; the store app has them as SUBJ.
// Usage: node scripts/kb-pdf/gemma_knowledge.js   (run after changing any of these files; then publish_all)
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '../..');
const blob = (f) => JSON.stringify(JSON.parse(fs.readFileSync(path.join(R, f), 'utf8'))).replace(/</g, '\\u003c');
const put = (file, id, json) => { const f = path.join(R, file); let h = fs.readFileSync(f, 'utf8'); const tag = `<script type="application/json" id="${id}">`;
  const re = new RegExp(tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\\s\\S]*?</script>');
  if (re.test(h)) h = h.replace(re, () => tag + json + '</script>');
  else { const at = h.indexOf('<script type="application/json"'); if (at < 0) throw new Error('no json block in ' + file); h = h.slice(0, at) + tag + json + '</script>\n' + h.slice(at); }
  fs.writeFileSync(f, h); console.log(file, id, json.length, 'chars'); };
const en = blob('scripts/kb-pdf/english_guide.json'), kb = blob('data/kelson-faq/biz-kb.json');
put('demo/kwaderno-mvp.html', 'kwEnGuide', en);
put('admin-terminal/index.html', 'kwEnGuide', en);
put('demo/kwaderno-mvp.html', 'kwBizKb', kb);
put('admin-terminal/index.html', 'kwBizKb', kb);

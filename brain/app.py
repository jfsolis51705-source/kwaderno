"""KELSON Brain: local web app (standard library only). Run:  python3 app.py   then open http://127.0.0.1:8000"""
import json
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

from brain_engine import TUNABLE, Brain

HERE = os.path.dirname(os.path.abspath(__file__))
BRAIN = Brain(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "brain.json"))
PORT = int(os.environ.get("PORT", "8000"))

PAGE = r"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>KELSON Brain</title><style>
:root{--bg:#f5f6f4;--card:#fff;--ink:#17201c;--muted:#5d6b66;--line:#dce2df;--acc:#0f766e;--acc-ink:#fff;--soft:#e4f2ef;--warn:#b45309;--bad:#b42318}
@media (prefers-color-scheme:dark){:root{--bg:#0e1412;--card:#161e1b;--ink:#e6ece9;--muted:#98a7a1;--line:#27322e;--acc:#2dd4bf;--acc-ink:#04201b;--soft:#12302c;--warn:#f59e0b;--bad:#f97066}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
header{display:flex;gap:10px;align-items:center;padding:12px 16px;border-bottom:1px solid var(--line);background:var(--card);flex-wrap:wrap}
header h1{font-size:17px;margin:0 auto 0 0}.pill{font-size:12px;padding:4px 10px;border-radius:999px;background:var(--soft)}
main{display:grid;grid-template-columns:1.15fr 1fr 1fr;gap:12px;padding:12px;height:calc(100vh - 58px)}
@media (max-width:1000px){main{grid-template-columns:1fr;height:auto}}
section{background:var(--card);border:1px solid var(--line);border-radius:12px;display:flex;flex-direction:column;min-height:0;overflow:hidden}
section h2{font-size:14px;margin:0;padding:10px 12px;border-bottom:1px solid var(--line);display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.scroll{overflow:auto;padding:10px 12px;flex:1;min-height:200px}
button,input,textarea,select{font:inherit;color:inherit;background:var(--card);border:1px solid var(--line);border-radius:8px;padding:6px 10px}
button{cursor:pointer}button.p{background:var(--acc);color:var(--acc-ink);border-color:transparent}button.sm{padding:3px 8px;font-size:13px}
.msg{padding:8px 11px;border-radius:12px;margin:6px 0;max-width:88%;white-space:pre-wrap}.me{background:var(--acc);color:var(--acc-ink);margin-left:auto}.bot{background:var(--soft)}
.dbg{font:12px ui-monospace,monospace;color:var(--muted);margin:-2px 0 8px}
.row{display:flex;gap:6px;padding:10px 12px;border-top:1px solid var(--line)}.row input{flex:1}
.teach{border:1px dashed var(--warn);border-radius:10px;padding:8px;margin:6px 0;display:grid;gap:6px}
.tabs{display:flex;gap:4px;flex-wrap:wrap}.tabs button[aria-pressed=true]{background:var(--acc);color:var(--acc-ink)}
table{width:100%;border-collapse:collapse;font-size:13px}td,th{border-bottom:1px solid var(--line);padding:5px 4px;text-align:left;vertical-align:top}
.muted{color:var(--muted);font-size:13px}.low{color:var(--bad);font-weight:600}.log{font-size:13px;padding:5px 0;border-bottom:1px solid var(--line)}
.k{font-size:11px;padding:1px 6px;border-radius:6px;background:var(--soft);margin-right:6px}
dialog{border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);width:min(620px,94vw)}dialog::backdrop{background:#0006}
.grid{display:grid;gap:8px}label.f{display:grid;gap:3px;font-size:13px}
</style></head><body>
<header><h1>🧠 KELSON Brain</h1><span class="pill" id="ctx">Active context: none</span><span class="pill" id="low"></span>
<button class="sm" id="backupBtn">💾 Backup</button><select id="snapSel" aria-label="Snapshots"></select><button class="sm" id="restoreBtn">↩ Restore</button></header>
<main>
<section><h2>Live Chat <span class="muted">type /debug to see how each answer was made</span></h2><div class="scroll" id="chat"></div>
<form class="row" id="form"><input id="msg" placeholder="Ask, “Remember: …”, “Update …”, “Log: …”" autocomplete="off"><button class="p">Send</button></form></section>
<section><h2>Learned Data &amp; Q&amp;A Memory <span class="tabs" id="tabs"></span></h2><div class="scroll" id="mem"></div></section>
<section><h2>Live Logbook <button class="sm" id="sumBtn">Daily Summary</button><button class="sm" id="impBtn">Import CSV</button>
<button class="sm" data-exp="data">⬇ Data</button><button class="sm" data-exp="qa">⬇ Q&amp;A</button><button class="sm" data-exp="logbook">⬇ Log</button></h2><div class="scroll" id="log"></div></section>
</main>
<dialog id="imp"><form method="dialog" class="grid" id="impForm"><h3 style="margin:0">Import CSV</h3>
<label class="f">Type<select id="impKind"><option value="data">Items: name,quantity,price,notes</option><option value="qa">Q&amp;A: question,answer,variations (| between)</option></select></label>
<label class="f">Upload a file<input type="file" id="impFile" accept=".csv,text/csv"></label>
<label class="f">…or paste CSV<textarea id="impText" rows="7"></textarea></label>
<div class="muted" id="impOut"></div>
<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" id="tplBtn">Download template</button><button type="button" class="p" id="impGo">Import</button><button value="close">Close</button></div></form></dialog>
<script>
const $=(s)=>document.querySelector(s);let S=null,debug=false,tab="items";
const el=(t,a={},...k)=>{const e=document.createElement(t);for(const[x,v]of Object.entries(a)){if(v==null)continue;if(x==="text")e.textContent=v;else if(x.startsWith("on"))e.addEventListener(x.slice(2),v);else e.setAttribute(x,v)}for(const c of k.flat())if(c!=null)e.append(c.nodeType?c:document.createTextNode(String(c)));return e};
async function api(path,body){const r=await fetch(path,body===undefined?{}:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});if(!r.ok)throw new Error((await r.json().catch(()=>({error:r.statusText}))).error||r.statusText);return r.headers.get("content-type").includes("json")?r.json():r.text()}
function say(who,text){$("#chat").append(el("div",{class:"msg "+who,text}));$("#chat").scrollTop=1e9}
function teachCard(q){const ta=el("input",{placeholder:"Type how I should answer…"});const box=el("div",{class:"teach"},el("div",{class:"muted",text:"Teach me: “"+q+"”"}),ta,
 el("div",{},el("button",{class:"p sm",type:"button",onclick:async()=>{if(!ta.value.trim())return;const r=await api("/api/teach",{query:q,answer:ta.value});box.replaceWith(el("div",{class:"msg bot",text:r.reply}));load()}},"Save answer")," ",el("button",{class:"sm",type:"button",onclick:()=>box.remove()},"Skip")));$("#chat").append(box);ta.focus()}
$("#form").addEventListener("submit",async(e)=>{e.preventDefault();const m=$("#msg").value.trim();if(!m)return;$("#msg").value="";
 if(m==="/debug"){debug=!debug;say("bot","Debug is "+(debug?"on":"off")+".");return}
 if(m==="/context"){say("bot","I remember: "+(S.context.items.join(", ")||"nothing yet")+(S.context.last_topic?" · last topic: "+S.context.last_topic:""));return}
 say("me",m);try{const o=await api("/api/chat",{message:m});say("bot",o.reply);if(debug)$("#chat").append(el("div",{class:"dbg",text:`tier ${o.tier} · score ${o.score.toFixed(2)} · intent ${o.intent} · items ${o.items.join(", ")||"-"} · last_topic ${o.context.last_topic||"-"}`}));if(o.needs_teach)teachCard(m)}catch(x){say("bot","Error: "+x.message)}load()});
function tabsUI(){$("#tabs").replaceChildren(...[["items","Items"],["qa","Q&A"],["syn","Synonyms"],["tune","Tuning"]].map(([k,l])=>el("button",{class:"sm","aria-pressed":String(tab===k),onclick:()=>{tab=k;render()}},l)))}
function render(){if(!S)return;tabsUI();const m=$("#mem");const low=new Set(S.low_stock);
 $("#ctx").textContent="Active context: "+(S.context.items.length?S.context.items.slice(0,3).join(", "):"none")+(S.context.last_topic&&!S.context.items.includes(S.context.last_topic)?" · "+S.context.last_topic:"");
 $("#low").textContent=S.low_stock.length?"⚠ Low: "+S.low_stock.join(", "):"✓ Stock OK";
 if(tab==="items")m.replaceChildren(el("table",{},el("tr",{},...["Item","Qty","Price","Notes"].map(h=>el("th",{text:h}))),...S.data_records.map(r=>el("tr",{},el("td",{text:r.name}),el("td",{class:low.has(r.name)?"low":null,text:r.quantity}),el("td",{text:Number(r.price).toFixed(2)}),el("td",{class:"muted",text:r.notes||""})))));
 if(tab==="qa")m.replaceChildren(...S.qa_memory.map(q=>el("div",{class:"log"},el("b",{text:q.question}),el("span",{class:"muted",text:"  asked "+q.times_asked+"×"}),el("div",{class:"muted",text:"Also: "+(q.variations.join(" · ")||"-")}),el("div",{text:"→ "+q.answers.join("  |  ")}))));
 if(tab==="syn"){const a=el("input",{placeholder:"alias, e.g. qty",style:"flex:1;min-width:0"}),c=el("input",{placeholder:"means, e.g. quantity",style:"flex:1;min-width:0"});
  m.replaceChildren(el("div",{class:"muted",text:"Words I treat as the same. Learned ones can be removed."}),el("div",{style:"display:flex;gap:6px;margin:8px 0"},a,c,el("button",{class:"p sm",onclick:async()=>{try{await api("/api/synonyms",{action:"add",alias:a.value,canonical:c.value});load()}catch(x){alert(x.message)}}},"Add")),
   el("table",{},...Object.entries(S.learned_synonyms).map(([x,y])=>el("tr",{},el("td",{text:x}),el("td",{text:"= "+y}),el("td",{},el("button",{class:"sm",onclick:async()=>{await api("/api/synonyms",{action:"remove",alias:x});load()}},"Remove"))))),
   el("details",{},el("summary",{class:"muted",text:"Built-in synonyms ("+Object.keys(S.synonyms).length+")"}),el("div",{class:"muted",text:Object.entries(S.synonyms).map(([x,y])=>x+"="+y).join(", ")})))}
 if(tab==="tune"){const ins={};m.replaceChildren(el("div",{class:"muted",text:"Lower = looser matching (more answers, more mistakes). Higher = stricter (more teach-back). Changes are logged and snapshotted."}),
  ...Object.entries(S.settings).map(([k,v])=>{const i=el("input",{type:"range",min:"0",max:"1",step:"0.01",value:v});const o=el("span",{text:Number(v).toFixed(2)});i.oninput=()=>o.textContent=Number(i.value).toFixed(2);ins[k]=i;return el("label",{class:"f"},k,el("div",{style:"display:flex;gap:8px;align-items:center"},i,o))}),
  el("button",{class:"p sm",onclick:async()=>{try{await api("/api/tune",Object.fromEntries(Object.entries(ins).map(([k,i])=>[k,Number(i.value)])));load()}catch(x){alert(x.message)}}},"Save tuning"))}
 $("#log").replaceChildren(...S.logbook.slice().reverse().map(e=>el("div",{class:"log"},el("span",{class:"k",text:e.kind}),el("span",{class:"muted",text:e.ts.slice(5,16).replace("T"," ")+"  "}),e.text)));
 $("#snapSel").replaceChildren(...(S.snapshots.length?S.snapshots:["(no snapshots)"]).map(f=>el("option",{value:f,text:f.replace(/^brain_/,"").replace(/\.json$/,"")})))}
async function load(){S=await api("/api/state");render()}
$("#sumBtn").onclick=async()=>{const r=await api("/api/summary",{date:null});say("bot",r.summary);load()};
document.querySelectorAll("[data-exp]").forEach(b=>b.onclick=()=>{location.href="/api/export?kind="+b.dataset.exp});
$("#impBtn").onclick=()=>{$("#impOut").textContent="";$("#imp").showModal()};
$("#tplBtn").onclick=()=>{location.href="/api/template?kind="+$("#impKind").value};
$("#impFile").onchange=async(e)=>{const f=e.target.files[0];if(f)$("#impText").value=await f.text()};
$("#impGo").onclick=async()=>{try{const r=await api("/api/import",{kind:$("#impKind").value,csv:$("#impText").value});$("#impOut").textContent=Object.entries(r).filter(([k])=>k!=="skipped").map(([k,v])=>k+": "+v).join(" · ")+(r.skipped.length?" · skipped: "+r.skipped.map(s=>"line "+s.line+" ("+s.reason+")").join("; "):"");load()}catch(x){$("#impOut").textContent=x.message}};
$("#backupBtn").onclick=async()=>{const r=await api("/api/backup",{});say("bot","Snapshot saved: "+r.snapshot);load()};
$("#restoreBtn").onclick=async()=>{const f=$("#snapSel").value;if(!f||f.startsWith("("))return;if(!confirm("Restore "+f+"? Current memory is snapshotted first."))return;try{const r=await api("/api/restore",{filename:f});say("bot","Restored "+r.restored+".");load()}catch(x){alert(x.message)}};
say("bot","Hi! Ask me about your items, teach me answers, or type /debug.");load();
</script></body></html>"""


class Handler(BaseHTTPRequestHandler):
    def _send(self, code, body, ctype="application/json; charset=utf-8", extra=None):
        data = body if isinstance(body, bytes) else (json.dumps(body, ensure_ascii=False) if ctype.startswith("application/json") else body).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(data)

    def _body(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n > 5_000_000:
            raise ValueError("request too large")
        return json.loads(self.rfile.read(n) or b"{}")

    def log_message(self, fmt, *args):
        pass

    def do_GET(self):
        u = urlparse(self.path)
        q = parse_qs(u.query)
        try:
            if u.path == "/":
                return self._send(200, PAGE, "text/html; charset=utf-8")
            if u.path == "/api/state":
                return self._send(200, BRAIN.state())
            if u.path == "/api/export":
                kind = q.get("kind", ["data"])[0]
                return self._send(200, BRAIN.export_csv(kind), "text/csv; charset=utf-8", {"Content-Disposition": f'attachment; filename="{kind}.csv"'})
            if u.path == "/api/template":
                kind = q.get("kind", ["data"])[0]
                return self._send(200, Brain.csv_template(kind), "text/csv; charset=utf-8", {"Content-Disposition": f'attachment; filename="{kind}_template.csv"'})
            return self._send(404, {"error": "not found"})
        except ValueError as e:
            return self._send(400, {"error": str(e)})

    def do_POST(self):
        try:
            b = self._body()
            p = urlparse(self.path).path
            if p == "/api/chat":
                return self._send(200, BRAIN.respond(str(b.get("message", ""))[:1000]))
            if p == "/api/teach":
                return self._send(200, BRAIN.teach(str(b.get("answer", ""))[:2000], str(b.get("query", ""))[:1000]))
            if p == "/api/import":
                text = str(b.get("csv", ""))
                rep = BRAIN.import_data_csv(text) if b.get("kind") == "data" else BRAIN.import_qa_csv(text)
                return self._send(200, rep)
            if p == "/api/summary":
                return self._send(200, {"summary": BRAIN.summarize_logbook(b.get("date"))})
            if p == "/api/synonyms":
                if b.get("action") == "add":
                    a, c = BRAIN.add_synonym(str(b.get("alias", "")), str(b.get("canonical", "")))
                    return self._send(200, {"added": [a, c]})
                return self._send(200, {"removed": BRAIN.remove_synonym(str(b.get("alias", "")))})
            if p == "/api/tune":
                return self._send(200, BRAIN.tune(**{k: b[k] for k in TUNABLE if k in b}))
            if p == "/api/backup":
                return self._send(200, {"snapshot": BRAIN.create_snapshot("manual")})
            if p == "/api/restore":
                return self._send(200, {"restored": BRAIN.restore_snapshot(str(b.get("filename", "")))})
            return self._send(404, {"error": "not found"})
        except (ValueError, FileNotFoundError, KeyError) as e:
            return self._send(400, {"error": str(e)})


if __name__ == "__main__":
    print(f"KELSON Brain running on http://127.0.0.1:{PORT}  (Ctrl+C to stop)")
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()

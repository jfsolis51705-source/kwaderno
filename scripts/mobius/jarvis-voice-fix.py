import sys
p = sys.argv[1]
s = open(p, encoding="utf-8").read()
def rep(old, new):
    global s
    n = s.count(old)
    assert n == 1, (n, old[:80])
    s = s.replace(old, new)

# 1) speech: no hard cut at 1800 characters
rep('await say(text.replace(/[•✓✗→]/g, " ").slice(0, 1800));', 'await say(text.replace(/[•✓✗→]/g, " "));')
rep('.replace(/\\s{2,}/g, " ").trim().slice(0, 1990); }', '.replace(/\\s{2,}/g, " ").trim(); }')

# 3) one locked British male device voice + sentence-sized queue (replaces the single long utterance)
old_leo = s[s.index('function leoSay(text) {'):]
old_leo = old_leo[:old_leo.index('speechSynthesis.speak(u); } catch { res(); } }); }') + len('speechSynthesis.speak(u); } catch { res(); } }); }')]
rep(old_leo, '''// Device voice (only for lines George has no recording for): one calm British English male voice, normal rate and pitch, picked once and kept
let DEVV = null;
function devVoice() { try { const vs = speechSynthesis.getVoices() || []; if (!vs.length) return null; if (DEVV && vs.includes(DEVV)) return DEVV;
  let saved = null; try { saved = localStorage.getItem("kiko-devvoice"); } catch { /* fine */ } const s0 = saved && vs.find((v) => (v.voiceURI || v.name) === saved);
  const pick = s0 || leoPick()?.v; if (!pick) return null; DEVV = pick; try { localStorage.setItem("kiko-devvoice", pick.voiceURI || pick.name); } catch { /* fine */ }
  try { const b = K$("kVoice"); if (b) b.title = "Device voice: " + pick.name + " (" + pick.lang + ")"; } catch { /* fine */ } return DEVV; } catch { return null; } }
// long replies are split into sentence-sized pieces (about 180 characters at most) and queued, so nothing is cut off mid-sentence
function speechChunks(text, max = 180) { const out = []; for (let s of String(text || "").split(/(?<=[.!?…])\\s+|\\n+/)) { s = s.trim();
  while (s.length > max) { let i = s.lastIndexOf(", ", max); if (i < 60) i = s.lastIndexOf(" ", max); if (i < 1) i = max; out.push(s.slice(0, i + 1).trim()); s = s.slice(i + 1).trim(); } if (s) out.push(s); } return out.filter((x) => /[a-z0-9]/i.test(x)); }
async function deviceSay(text, g = SAYG) { const v = devVoice(); if (!v) return false;
  for (const c of speechChunks(text)) { if (g !== SAYG) break; await new Promise((res) => { try { const u = new SpeechSynthesisUtterance(c.replace(/₱\\s?([\\d,.]+)/g, "$1 pesos")); u.voice = v; u.lang = v.lang; u.rate = 1; u.pitch = 1;
    const t = setTimeout(res, c.split(/\\s+/).length * 650 + 4000); u.onend = u.onerror = () => { clearTimeout(t); res(); }; speechSynthesis.speak(u); } catch { res(); } }); }
  return true; }
function leoSay(text) { if (!devVoice()) return null; try { speechSynthesis.cancel(); } catch { /* fine */ } return deviceSay(text); }''')

# george path: a sentence with no recording and no word-bank match is spoken by the device voice instead of being skipped
rep('if (!sents.some((x) => packFind(x)) && !(await wordBank())) return;', 'if (!sents.some((x) => packFind(x)) && !(await wordBank())) { await deviceSay(text, me); return; }')
rep('else { await wordSay(s, me); }', 'else if (!(await wordSay(s, me)) && me === SAYG) await deviceSay(s, me);')
rep('return sleep(Math.max(2500, text.split(/\\s+/).length * 330)); } // no recordings loaded: stay silent rather than use a second voice',
    'if (await deviceSay(text, me)) return; return sleep(Math.max(2500, text.split(/\\s+/).length * 330)); } // no recordings loaded: the device voice reads it')
rep('if ("speechSynthesis" in window) return new Promise((res) => { try { const u = new SpeechSynthesisUtterance(text); u.lang = "en-US"; const g = setTimeout(res, text.split(/\\s+/).length * 600 + 3000); u.onend = u.onerror = () => { clearTimeout(g); res(); }; speechSynthesis.speak(u); } catch { res(); } });',
    'if ("speechSynthesis" in window && (await deviceSay(text, me))) return;')

# 2) duplicate voice input: ignore the same message again within 4 seconds
rep('async function run(raw) { const q = String(raw || "").trim() || (KFILE ? "Check this and tell me what needs fixing." : ""); if (!q) return;',
    'let lastRun = { k: "", at: 0 };\nasync function run(raw) { const q = String(raw || "").trim() || (KFILE ? "Check this and tell me what needs fixing." : ""); if (!q) return;\n  { const k = q.toLowerCase().replace(/[\\s.,!?]+/g, " ").trim(), now = Date.now(); if (k === lastRun.k && now - lastRun.at < 4000) { inp.value = ""; return; } lastRun = { k, at: now }; } // the same message twice within 4 s (a double voice result) is ignored')
# mic stops after one final result (dictation and the browser fallback)
rep('d.onFinal(({ text }) => { if (HF.on) return hfHeard(text, true); said = (said + " " + text).trim(); inp.value = said; });',
    'd.onFinal(({ text }) => { if (HF.on) return hfHeard(text, true); said = (said + " " + text).trim(); inp.value = said; d.stop().catch(() => {}); }); // one final result, then the mic stops')
rep('r.onresult = (e) => (inp.value = [...e.results].map((x) => x[0].transcript).join(" ")); r.onend = () => { hud.classList.remove("listen"); K$("kMic").classList.remove("live"); if (inp.value.trim()) run(inp.value); };',
    'r.continuous = false; let rDone = false; r.onresult = (e) => { inp.value = [...e.results].map((x) => x[0].transcript).join(" "); if (e.results[e.results.length - 1]?.isFinal) try { r.stop(); } catch { /* fine */ } }; r.onend = () => { hud.classList.remove("listen"); K$("kMic").classList.remove("live"); if (rDone) return; rDone = true; if (inp.value.trim()) run(inp.value); };')

# on-screen text: show the whole AI reply, say if Claude cut it short, and scroll to its end
rep('const txt = String(r.text || "").replace(/[#*`]/g, "").trim(); box.textContent = txt; const src = document.createElement("span"); src.className = "src"; src.textContent = "Claude · as J.A.R.V.I.S."; box.append(src);',
    'const txt = String(r.text || "").replace(/[#*`]/g, "").trim(); box.textContent = txt + (r.truncated ? "\\n…(cut short; say \\"go on\\" and I\'ll continue)" : ""); const src = document.createElement("span"); src.className = "src"; src.textContent = "Claude · as J.A.R.V.I.S."; box.append(src); log.scrollTop = log.scrollHeight;')
open(p, "w", encoding="utf-8").write(s)
print("ok")

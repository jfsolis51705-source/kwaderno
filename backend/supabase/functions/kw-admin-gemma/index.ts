// Super Admin terminal: Gemma 4 hosted by Google (owner, 2026-12-25: "Google's free 31B free on desktop").
// - Super Admin accounts only (public.admins). The terminal asks here first; when Google is busy, over its free limit or
//   offline, the terminal answers with Gemma 4 on the Super Admin's own computer instead.
// - Models, smartest first: Gemini Flash, Gemma 4 31B, Gemma 4 26B-A4B, then Gemini Flash-Lite (Google hosts no Gemma E4B / E2B for this key).
// - The terminal sends the chat (store questions already have names, numbers and links taken out; summaries hold counts only).
//   Nothing is kept here. On Google's free tier Google may use what is sent.
// - The key is the project secret GOOGLE_AI_KEY (set by the owner in the Supabase dashboard), never in code.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, apikey, authorization", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const out = (status: number, body: Record<string, unknown>) => new Response(JSON.stringify(body), { status, headers: { ...cors, "content-type": "application/json" } });
const GOOGLE = "https://generativelanguage.googleapis.com/v1beta";
// smartest first (owner, 2026-12-25: "use the smartest first"): Gemini Flash, Gemma 4 31B, Gemma 4 26B-A4B, Gemini Flash-Lite
const GEMMA = ["gemma-4-31b-it", "gemma-4-26b-a4b-it"];
// Google retired Gemini 2.5 Flash / Flash-Lite for new keys (404 "no longer available to new users", logs 2026-12-25): use the newest
// Flash and Flash-Lite this key may use, asked once and kept 6 h. Gemini 3+ thinks by level (low), 2.x by a token budget.
let gemAt = 0, gemPick = { flash: "gemini-3.5-flash", lite: "gemini-3.5-flash-lite" };
async function gemini(key: string) {
  if (Date.now() - gemAt < 6 * 3600_000) return gemPick;
  try {
    const r = await fetch(`${GOOGLE}/models?pageSize=1000`, { headers: { "x-goog-api-key": key } });
    if (r.ok) { const j = await r.json(), best = (lite: boolean) => { let b = "", bv = -1;
        for (const m of (j?.models || []) as { name?: string; supportedGenerationMethods?: string[] }[]) { const n = String(m?.name || "").slice(7), x = /^gemini-(\d+(?:\.\d+)?)-flash(-lite)?$/.exec(n);
          if (!x || !!x[2] !== lite || !(m.supportedGenerationMethods || ["generateContent"]).includes("generateContent")) continue; if (+x[1] > bv) { bv = +x[1]; b = n; } }
        return b; };
      gemPick = { flash: best(false) || gemPick.flash, lite: best(true) || gemPick.lite }; gemAt = Date.now(); console.log("gemini models", gemPick.flash, gemPick.lite); }
  } catch { /* keep the last pick */ }
  return gemPick;
}
const thinkCfg = (model: string, budget: number) => /^gemini-2\./.test(model) ? { thinkingConfig: { thinkingBudget: budget } } : /^gemini-/.test(model) ? { thinkingConfig: { thinkingLevel: "low" } } : {};

type Part = { type?: string; text?: string; image_url?: { url?: string } };
type Msg = { role?: string; content?: string | Part[] };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return out(405, { error: "method" });
  const key = Deno.env.get("GOOGLE_AI_KEY") || "";
  if (!key) return out(503, { error: "not_set" });
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: who } = jwt ? await admin.auth.getUser(jwt) : { data: null };
  const uid = who?.user?.id;
  if (!uid) return out(401, { error: "sign_in" });
  const { data: adm } = await admin.from("admins").select("user_id").eq("user_id", uid).maybeSingle();
  if (!adm) return out(403, { error: "not_admin" });

  let msgs: Msg[] = [], maxTok = 800, temp = 0.4, probe = false;
  try { const b = await req.json(); probe = !!b.probe; msgs = Array.isArray(b.messages) ? b.messages.slice(-40) : [];
    maxTok = Math.max(64, Math.min(4000, Number(b.max_tokens) || 800)); temp = Math.max(0, Math.min(1.5, Number(b.temperature ?? 0.4))); } catch { return out(400, { error: "bad_request" }); }
  if (probe) { const g = await gemini(Deno.env.get("GOOGLE_AI_KEY") || ""); return out(200, { ok: true, models: [g.flash, ...GEMMA, g.lite] }); }
  // Gemma on Google takes no separate system text: the rules go first in the first user turn
  const sys = msgs.filter((m) => m.role === "system").map((m) => typeof m.content === "string" ? m.content : "").join("\n\n").slice(0, 60000);
  const parts = (c: Msg["content"]) => { if (typeof c === "string") return [{ text: c.slice(0, 60000) }];
    const ps: Record<string, unknown>[] = [];
    for (const p of c || []) { if (p.type === "text" && p.text) ps.push({ text: String(p.text).slice(0, 60000) });
      else if (p.type === "image_url") { const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(p.image_url?.url || ""); if (m && m[2].length < 5_600_000) ps.push({ inline_data: { mime_type: m[1], data: m[2] } }); } }
    return ps; };
  const contents = msgs.filter((m) => m.role !== "system").map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: parts(m.content) })).filter((m) => m.parts.length);
  if (!contents.length || contents[contents.length - 1].role !== "user") return out(400, { error: "messages" });
  if (sys) contents[0].parts.unshift({ text: sys + "\n\n" });
  const t0 = Date.now(); let st = 0;
  const gp = await gemini(key);
  for (const model of [gp.flash, ...GEMMA, gp.lite]) {
    const left = 140_000 - (Date.now() - t0); if (left < 10_000) break;
    try {
      let r: Response | null = null;
      for (let i = 0; i < 2; i++) { // a busy (503/500) answer is tried once more after a short wait
        const ac = new AbortController(), tm = setTimeout(() => ac.abort(), Math.min(/lite/.test(model) ? 40_000 : 70_000, 140_000 - (Date.now() - t0)));
        r = await fetch(`${GOOGLE}/models/${model}:generateContent`, { method: "POST", signal: ac.signal,
          headers: { "content-type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({ generationConfig: { temperature: temp, ...(model === gp.flash ? { maxOutputTokens: maxTok + 1024, ...(i === 0 ? thinkCfg(model, 1024) : {}) } : model === gp.lite ? { maxOutputTokens: maxTok + 512, ...(i === 0 ? thinkCfg(model, 0) : {}) } : { maxOutputTokens: maxTok }) }, contents }) }).finally(() => clearTimeout(tm));
        if (r.status === 400 && i === 0 && /gemini/.test(model)) { console.log("kw-admin-gemma", model, 400, (await r.text()).replace(/\s+/g, " ").slice(0, 160)); continue; } // retried without the thinking setting
        if (r.ok || i === 1 || (r.status !== 503 && r.status !== 500)) break;
        console.log("kw-admin-gemma", model, r.status, (await r.text()).replace(/\s+/g, " ").slice(0, 200)); await new Promise((f) => setTimeout(f, 1500)); }
      st = r!.status;
      if (!r!.ok) { console.log("kw-admin-gemma", model, r!.status, (await r!.text()).replace(/\s+/g, " ").slice(0, 200)); continue; } // busy or refused: next model
      const j = await r!.json(), c = j?.candidates?.[0];
      const text = (c?.content?.parts || []).filter((x: { thought?: boolean }) => !x?.thought).map((x: { text?: string }) => x?.text || "").join("");
      console.log("kw-admin-gemma ok", model, Date.now() - t0, "ms");
      if (text.trim()) return out(200, { text, model, ms: Date.now() - t0, truncated: c?.finishReason === "MAX_TOKENS" });
    } catch (e) { console.log("kw-admin-gemma failed", model, String((e as Error)?.name || e).slice(0, 60)); }
  }
  return out(st === 429 ? 429 : 503, { error: st === 429 ? "limit" : "busy" });
});

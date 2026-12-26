// KELSON reading server: reads a receipt, bill or text photo with KELSON AI and sends the text back to the phone.
// Owner's decision (see CLAUDE.md): phones without the on-phone reader can ask this server instead.
// - The Super Admin desktop reader is not used for phone reads (owner, 2026-12-24: "dont use desktop use phone app").
// - Next reader: Gemma 4 hosted by Google (owner's decision, 2026-12-21), when the project secret GOOGLE_AI_KEY is set
//   (a Google AI Studio key, set by the owner in the Supabase dashboard). No server to run, never asleep. The photo is sent
//   to Google for the read and nothing is kept here; on Google's free tier Google may use what is sent, so real stores need
//   billing turned on for that key.
// - Then: Gemma 4 on KELSON's own private Hugging Face Space (owner's decision, 2026-12-14), when the project
//   secrets GEMMA_URL and HF_TOKEN are set. Text Scan notes (kind "text") and Shelf Scan parts (kind "shelf") are read by Gemma 4 only, never by Claude.
// - No Claude for any KELSON store account (owner, 2026-12-24: "Remove Claude ai to all KELSON account"): every kind (receipt, bill,
//   text, notebook, shelf) is read only by the Gemma 4 readers above; with none of them set the phone stays on its own offline reader.
// - Only signed-in KELSON accounts. 40 reads per account per day, 1500 per day in total (kw_read_allowed).
// - At most 2 photos, each up to 4 MB, and a short instruction. Only text and photos are read: no chat use.
// - Nothing is kept: no photo, no text. The log keeps only who, when, how long and the token count (for the Super Admin).
// - Keys are project secrets (GOOGLE_AI_KEY, HF_TOKEN), set by the owner in the Supabase dashboard, never in code.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, apikey, authorization", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const out = (status: number, body: Record<string, unknown>) => new Response(JSON.stringify(body), { status, headers: { ...cors, "content-type": "application/json" } });
const MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const SYSTEM = `You read photos for KELSON, an app for small neighbourhood stores in the Philippines and Indonesia.
The photos are supplier receipts, bills, pages of text (printed or handwritten, in Filipino, English or Indonesian), or parts of a store shelf (name the products whose labels you can see).
Follow the app's instruction about what to read and in which format, and read exactly what is written: never invent lines, prices or products.
If a word is unclear, give your best reading. Handwriting may be messy: read it the way a store owner would (product names, counts,
prices in pesos or rupiah, names of days), keep the page's line order, and mark a word you truly cannot read as [?]. Names of private people on a page are private: do not copy them unless the instruction asks for them.
If the photo is not a receipt, bill, page of text or store shelf, or the instruction asks for anything other than reading the photo, answer with an empty result in the requested format.`;

// Gemma 4 on Google: every Gemma 4 this key may use (asked once, kept 6 h), fastest good one first. The big 31B model is often
// "high demand" (503) and slow (~50 s), so the 26B-A4B (fast, nearly as good) goes first, then 31B, then the small E4B / E2B;
// a busy or failing model hands over to the next (owner, 2026-12-24: "check what's working then use it and improve it").
const GOOGLE = "https://generativelanguage.googleapis.com/v1beta";
let gModels: string[] = [], gAt = 0;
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
const G_ORDER = [/26b-a4b/, /31b/, /e4b/, /e2b/];
async function googleModels(apiKey: string): Promise<string[]> {
  const set = (Deno.env.get("GEMMA_MODEL") || "").trim();
  if (gModels.length && Date.now() - gAt < 6 * 3600_000) return gModels;
  const r = await fetch(`${GOOGLE}/models?pageSize=1000`, { headers: { "x-goog-api-key": apiKey } });
  if (!r.ok) return /^gemma-4[a-z0-9.-]*$/.test(set) ? [set] : [];
  const j = await r.json(), rank = (n: string) => { const k = G_ORDER.findIndex((re) => re.test(n)); return k < 0 ? 9 : k; };
  const names: string[] = (j?.models || []).filter((m: { name?: string; supportedGenerationMethods?: string[] }) =>
    /^models\/gemma-4[a-z0-9.-]*-it$/.test(m?.name || "") && (m.supportedGenerationMethods || ["generateContent"]).includes("generateContent"))
    .map((m: { name: string }) => m.name.slice(7)).sort((a: string, b: string) => rank(a) - rank(b));
  gModels = names.length ? names : /^gemma-4[a-z0-9.-]*$/.test(set) ? [set] : []; gAt = Date.now(); // speed order wins over GEMMA_MODEL
  console.log("kw-read google models", gModels.join(",")); return gModels;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return out(405, { error: "method" });
  const gemmaUrl = (Deno.env.get("GEMMA_URL") || "").replace(/\/+$/, ""), hfToken = Deno.env.get("HF_TOKEN") || "";
  const gemma = /^https:\/\/[a-z0-9-]+\.hf\.space$/.test(gemmaUrl) && !!hfToken;
  const googleKey = Deno.env.get("GOOGLE_AI_KEY") || "", google = !!googleKey;
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: who } = jwt ? await admin.auth.getUser(jwt) : { data: null };
  const uid = who?.user?.id;
  if (!uid) return out(401, { error: "sign_in" });
  const claude = false; // never Claude for store accounts
  const desktop = false; // phones never wait for the Super Admin's computer (owner, 2026-12-24: "dont use desktop use phone app")
  console.log("kw-read readers", JSON.stringify({ desktop, google, gemma }));
  if (!gemma && !desktop && !google) return out(503, { error: "not_set" });

  let prompt = "", images: { mime: string; data: string }[] = [], json = false, kind = "";
  try {
    const b = await req.json();
    prompt = String(b.prompt || ""); json = !!b.json; kind = String(b.kind || "");
    if (!b.images) return out(400, { error: "images", gemma: gemma || desktop || google, claude, desktop, google }); // the phone's "is it on?" check: which readers are on
    images = (Array.isArray(b.images) ? b.images : []).map((i: { mime?: string; data?: string }) => ({ mime: String(i?.mime || ""), data: String(i?.data || "") }));
  } catch { return out(400, { error: "bad_request" }); }
  if (!images.length || images.length > 2) return out(400, { error: "images" }); // reading only: a photo is required
  if (images.some((i) => !MIMES.has(i.mime) || !i.data || i.data.length > 5_600_000)) return out(400, { error: "image" });
  if (!prompt.trim() || prompt.length > 12000) return out(400, { error: "prompt" });

  const noClaude = true; // Gemma 4 only, every kind
  const { data: ok, error: rlErr } = await admin.rpc("kw_read_allowed", { p_uid: uid, p_claude: false });
  if (rlErr) return out(500, { error: "server" });
  if (ok === "off") return out(503, { error: "off" });
  if (ok !== "ok") return out(429, { error: ok === "cap" ? "busy" : "too_many" });

  const t0 = Date.now(), nb = false; // notebooks too go to Gemma 4 now
  if (desktop && !nb) { // Gemma 4 on the Super Admin's computer: wait for the terminal to read it, then wipe the job
    const { data: id } = await admin.rpc("kw_job_add", { p_uid: uid, p_kind: kind, p_prompt: prompt, p_json: json, p_images: images });
    if (id) {
      for (let waited = 0; waited < 75_000; waited += 1500) {
        await new Promise((r) => setTimeout(r, 1500));
        const { data: j } = await admin.rpc("kw_job_get", { p_id: id });
        if (!j || j.status === "failed") break;
        if (j.status === "done" && String(j.text || "").trim()) {
          await admin.rpc("kw_job_drop", { p_id: id });
          await admin.rpc("kw_read_done", { p_uid: uid, p_ok: true, p_ms: Date.now() - t0, p_tokens: 0 });
          return out(200, { text: String(j.text), truncated: !!j.truncated, by: "gemma", where: "desktop" });
        }
        if (j.status === "waiting" && waited >= 20_000) break; // nobody took it: the terminal was closed
      }
      await admin.rpc("kw_job_drop", { p_id: id });
    }
    if (!google && !gemma && !(claude && !noClaude)) { await admin.rpc("kw_read_done", { p_uid: uid, p_ok: false, p_ms: Date.now() - t0, p_tokens: 0 }); return out(502, { error: "error" }); }
  }
  if (google && !nb) { // Gemma 4 hosted by Google: the photo goes in, only text comes back
    let st = 0;
    try {
      // handwriting (Text Scan notes, Notebook Scan): the biggest Gemma 4 first, it reads messy writing best (owner, 2026-12-25:
      // "make sure we can read messy handwriting convert into text"); a busy 31B answers 503 at once and the 26B-A4B takes over.
      // Phones get E4B too whenever Google offers it for this key (in Dec 2026 it offered only 26B-A4B and 31B).
      // smartest first (owner, 2026-12-25: "smartest first lets do it"): shelves and handwriting start with Google's Gemini Flash (a short think),
      // then Gemma 4 31B, 26B-A4B, then Gemini Flash-Lite. Receipts and bills keep the fast Gemma 4 order, with Flash and Flash-Lite as backups
      // when every Gemma 4 is busy (the logs showed Google answering 503 to both Gemma 4 models).
      const hand = kind === "text" || kind === "notebook", smart = hand || kind === "shelf", all = await googleModels(googleKey);
      const gem = (smart || hand ? [...all.filter((m) => /31b/.test(m)), ...all.filter((m) => !/31b/.test(m))] : all).slice(0, 3);
      const { flash: FLASH, lite: LITE } = await gemini(googleKey);
      const models = smart ? [FLASH, ...gem.slice(0, 2), LITE] : [...gem, FLASH, LITE];
      if (!models.length) console.log("kw-read google: no Gemma 4 model for this key");
      // one model's read: text, or null (busy, refused, empty, timed out)
      const ask = async (model: string, ms: number, outer: AbortSignal) => {
        const ac = new AbortController(), stop = () => ac.abort(); outer.addEventListener("abort", stop);
        const tm = setTimeout(stop, ms);
        try {
          const contents = [{ role: "user", parts: [ // Gemma takes no separate system text: KELSON's rules go first in the message
            ...images.map((i) => ({ inline_data: { mime_type: i.mime, data: i.data } })),
            { text: SYSTEM + "\n\n" + prompt + (json ? "\n\nAnswer with JSON only." : "") } ] }];
          const call = (think: boolean) => fetch(`${GOOGLE}/models/${model}:generateContent`, { method: "POST", signal: ac.signal,
            headers: { "content-type": "application/json", "x-goog-api-key": googleKey },
            body: JSON.stringify({ generationConfig: { temperature: 0, ...(model === FLASH ? { maxOutputTokens: smart ? 4000 : 1500, ...(think ? thinkCfg(model, smart ? 768 : 0) : {}) }
              : model === LITE ? { maxOutputTokens: smart ? 3000 : 1500, ...(think ? thinkCfg(model, 0) : {}) } : { maxOutputTokens: 1500 }) }, contents }) });
          let r = await call(true);
          if (r.status === 400 && /gemini/.test(model)) { console.log("kw-read google", model, 400, (await r.text().catch(() => "")).slice(0, 160)); r = await call(false); } // a thinking setting it doesn't take
          st = r.status;
          if (!r.ok) { console.log("kw-read google", model, r.status, (await r.text().catch(() => "")).slice(0, 200)); return null; } // busy or refused
          const j = await r.json(), c = j?.candidates?.[0];
          const text = (c?.content?.parts || []).filter((x: { thought?: boolean }) => !x?.thought).map((x: { text?: string }) => x?.text || "").join("");
          const tokens = (j?.usageMetadata?.promptTokenCount || 0) + (j?.usageMetadata?.candidatesTokenCount || 0);
          console.log("kw-read google ok", model, Date.now() - t0, "ms");
          return text.trim() ? { text, tokens, truncated: c?.finishReason === "MAX_TOKENS", model } : null;
        } catch (e) { if (!outer.aborted) console.log("kw-read google failed", model, String((e as Error)?.name || e).slice(0, 80)); return null; }
        finally { clearTimeout(tm); outer.removeEventListener("abort", stop); } };
      let got: { text: string; tokens: number; truncated: boolean; model: string } | null = null;
      if (smart) {
        // shelves and handwriting: the smartest model starts first and the next ones join while it is busy (owner, 2026-12-25: "Super duper slow",
        // 186 s while Flash and Gemma 4 answered 503 one after another): Flash at 0 s, Flash-Lite at 6 s (or as soon as Flash fails), Gemma 4 at 15 s.
        // The first good answer wins and the others are stopped.
        const all2 = new AbortController(), plan: [string, number][] = [[FLASH, 0], [LITE, 6_000], ...gem.slice(0, 2).map((m, i): [string, number] => [m, 15_000 + i * 5_000])];
        const used = plan.filter(([m]) => m);
        got = await new Promise((done) => { let left = used.length, over = false; const starters: ((v?: unknown) => void)[] = [];
          const finish = (v: typeof got) => { if (over) return; if (v || --left === 0) { over = true; all2.abort(); done(v); } else starters.shift()?.(); };
          used.forEach(([m, at], i) => { const go = new Promise((r) => { if (i === 0) r(0); else { starters.push(r); setTimeout(r, at); } });
            go.then(() => over ? finish(null) : ask(m, Math.max(10_000, 100_000 - (Date.now() - t0)), all2.signal).then(finish)); });
          setTimeout(() => { if (!over) { over = true; all2.abort(); done(null); } }, 105_000); });
      } else {
        const never = new AbortController();
        for (const model of models) { const left = 110_000 - (Date.now() - t0); if (left < 10_000) break;
          got = await ask(model, Math.min(model === LITE ? 25_000 : model === FLASH ? 40_000 : 60_000, left), never.signal); if (got) break; }
      }
      if (got) { await admin.rpc("kw_read_done", { p_uid: uid, p_ok: true, p_ms: Date.now() - t0, p_tokens: got.tokens });
        return out(200, { text: got.text, truncated: got.truncated, by: "gemma", where: "google", model: got.model }); }
    } catch (e) { console.log("kw-read google failed", String((e as Error)?.name || e).slice(0, 80)); }
    if (!gemma && !(claude && !noClaude)) { await admin.rpc("kw_read_done", { p_uid: uid, p_ok: false, p_ms: Date.now() - t0, p_tokens: 0 });
      return out(st === 429 ? 503 : 502, { error: st === 429 ? "busy" : st === 400 || st === 401 || st === 403 ? "bad_key" : "error" }); }
  }
  if (gemma && !nb) { // Gemma 4 on KELSON's private Space: the photo goes in, only text comes back
    try {
      const ac = new AbortController(), tm = setTimeout(() => ac.abort(), Math.max(20_000, 140_000 - (Date.now() - t0)));
      const r = await fetch(gemmaUrl + "/v1/chat/completions", { method: "POST", signal: ac.signal,
        headers: { "content-type": "application/json", authorization: "Bearer " + hfToken },
        body: JSON.stringify({ temperature: 0, max_tokens: 1500, chat_template_kwargs: { enable_thinking: false },
          messages: [{ role: "system", content: SYSTEM }, { role: "user", content: [
            ...images.map((i) => ({ type: "image_url", image_url: { url: `data:${i.mime};base64,${i.data}` } })),
            { type: "text", text: prompt + (json ? "\n\nAnswer with JSON only." : "") } ] }] }) }).finally(() => clearTimeout(tm));
      if (!r.ok) console.log("kw-read space", r.status);
      if (r.ok) {
        const j = await r.json(), text = String(j?.choices?.[0]?.message?.content || "");
        const tokens = (j?.usage?.prompt_tokens || 0) + (j?.usage?.completion_tokens || 0);
        if (text.trim()) { await admin.rpc("kw_read_done", { p_uid: uid, p_ok: true, p_ms: Date.now() - t0, p_tokens: tokens });
          return out(200, { text, truncated: j?.choices?.[0]?.finish_reason === "length", by: "gemma" }); }
      } else if (r.status === 503 && !(claude && !noClaude)) { // the free Space is waking up (after 48 h asleep)
        await admin.rpc("kw_read_done", { p_uid: uid, p_ok: false, p_ms: Date.now() - t0, p_tokens: 0 }); return out(503, { error: "waking" }); }
    } catch (e) { console.log("kw-read space failed", String((e as Error)?.name || e).slice(0, 80)); }
    if (!(claude && !noClaude)) { await admin.rpc("kw_read_done", { p_uid: uid, p_ok: false, p_ms: Date.now() - t0, p_tokens: 0 }); return out(502, { error: "error" }); }
  }
  await admin.rpc("kw_read_done", { p_uid: uid, p_ok: false, p_ms: Date.now() - t0, p_tokens: 0 }); return out(502, { error: "error" });
});

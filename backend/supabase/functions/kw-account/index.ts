// KELSON accounts without email (owner's decisions, 2026-12-20):
// - "recover": the owner scans their secret recovery QR (made in Settings) and chooses a new password. Only the QR's SHA-256
//   is kept; each QR works once; 10 wrong tries per hour per network address (kw_recovery_use).
// - "admin_delete" / "admin_reset": a Super Admin deletes an account (its synced store data too) or gives it a one-time
//   default password, shown once to the Super Admin; the owner must choose a new one at the next sign-in. Super Admin
//   accounts can't be deleted or reset here.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, apikey, authorization", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const out = (status: number, body: Record<string, unknown>) => new Response(JSON.stringify(body), { status, headers: { ...cors, "content-type": "application/json" } });
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return out(405, { error: "method" });
  let b: Record<string, unknown>; try { b = await req.json(); } catch { return out(400, { error: "bad_request" }); }
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const action = String(b.action || "");

  if (action === "recover") {
    const code = String(b.code || "").trim(), password = String(b.password || "");
    if (!/^KELSON-RECOVER-[A-Z2-9]{24,40}$/.test(code)) return out(400, { error: "code" });
    if (password.length < 8 || password.length > 72) return out(400, { error: "password" });
    const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
    const { data: r, error } = await admin.rpc("kw_recovery_use", { p_hash: await sha(code), p_ip: ip });
    if (error) return out(500, { error: "server" });
    if (r?.error) return out(r.error === "too_many" ? 429 : 404, { error: r.error });
    const { error: e2 } = await admin.auth.admin.updateUserById(r.uid, { password });
    if (e2) return out(500, { error: "server" });
    return out(200, { ok: true, email: r.email });
  }

  if (action === "admin_delete" || action === "admin_reset") {
    const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: who } = jwt ? await admin.auth.getUser(jwt) : { data: null };
    const me = who?.user?.id; if (!me) return out(401, { error: "sign_in" });
    const { data: isAdm } = await admin.from("admins").select("user_id").eq("user_id", me).maybeSingle();
    if (!isAdm) return out(403, { error: "admin_only" });
    const uid = String(b.uid || ""); if (!UUID.test(uid)) return out(400, { error: "uid" });
    const { data: target } = await admin.from("admins").select("user_id").eq("user_id", uid).maybeSingle();
    if (target) return out(403, { error: "is_admin" });
    if (action === "admin_delete") {
      await admin.rpc("kw_admin_forget", { p_uid: uid });
      const { error } = await admin.auth.admin.deleteUser(uid); if (error) return out(500, { error: "server" });
      return out(200, { ok: true });
    }
    const pick = (n: number, abc: string) => Array.from(crypto.getRandomValues(new Uint32Array(n)), (x) => abc[x % abc.length]).join("");
    const temp = "Kelson-" + pick(4, "ABCDEFGHJKMNPQRSTUVWXYZ") + "-" + pick(4, "23456789"); // one-time default password
    const { error } = await admin.auth.admin.updateUserById(uid, { password: temp }); if (error) return out(500, { error: "server" });
    await admin.rpc("kw_admin_mark_reset", { p_uid: uid });
    return out(200, { ok: true, password: temp });
  }
  return out(400, { error: "action" });
});

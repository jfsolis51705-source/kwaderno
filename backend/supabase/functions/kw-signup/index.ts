// KELSON store accounts: create an account with email + password, ready to use at once (no confirmation email,
// because the free email service only reaches the project's own team). Super Admin emails are refused here: those
// accounts must confirm their email the normal way, so nobody else can claim them.
// Limits: 10 new accounts per hour per network address. Passwords: at least 8 characters. No OTP, no email check (owner, 2026-12-20).
// The sign-up details (name, mobile, store name, kind, country, area) are kept for the Super Admin (kw_profile_put); never the password.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, apikey, authorization", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const out = (status: number, body: Record<string, unknown>) => new Response(JSON.stringify(body), { status, headers: { ...cors, "content-type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return out(405, { error: "method" });
  let email = "", password = "", profile: Record<string, unknown> | null = null;
  try { const b = await req.json(); email = String(b.email || "").trim().toLowerCase(); password = String(b.password || "");
    if (b.profile && typeof b.profile === "object") profile = Object.fromEntries(["name", "mobile", "store", "biz", "country", "area"].map((k) => [k, String((b.profile as Record<string, unknown>)[k] ?? "").slice(0, 120)])); }
  catch { return out(400, { error: "bad_request" }); }
  if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/.test(email)) return out(400, { error: "email" });
  if (password.length < 8 || password.length > 72) return out(400, { error: "password" });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  const { data: ok, error: rlErr } = await admin.rpc("kw_signup_allowed", { p_ip: ip, p_email: email });
  if (rlErr) return out(500, { error: "server" });
  if (ok === "admin") return out(403, { error: "confirm_needed" }); // Super Admin: use the normal sign-up with email confirmation
  if (ok !== "ok") return out(429, { error: "too_many" });

  const { data: made, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (!error && made?.user?.id && profile) await admin.rpc("kw_profile_put", { p_uid: made.user.id, p: profile });
  if (error) return out(/already|exists|registered/i.test(error.message) ? 409 : 400, { error: /already|exists|registered/i.test(error.message) ? "exists" : "create" });
  return out(200, { ok: true });
});

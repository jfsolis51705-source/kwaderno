import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth/current";

// Only the owner's own accounts may copy or take screenshots in the web portal.
// The addresses are kept as one-way SHA-256 fingerprints, never as text.
const ALLOW = new Set([
  "15d1bf08eb3a66eea487c21a67e25659235b3be5ffd98bff7562ff7f8cd513cc",
  "6f57deb616b6eb93d935389b5180bca1bfc0c03ae25d62282f015d0187b1c28b",
]);

export async function GET() {
  let allowed = false;
  try {
    const user = await getCurrentUser();
    if (user?.email) allowed = ALLOW.has(createHash("sha256").update(user.email.trim().toLowerCase()).digest("hex"));
  } catch {
    allowed = false; // stay protected
  }
  return NextResponse.json({ allowed }, { headers: { "cache-control": "no-store, private" } });
}

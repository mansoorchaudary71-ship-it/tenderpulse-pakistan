import { NextResponse } from "next/server";
import { API_HEADERS, clientIp, rateLimit } from "@/lib/security";
import { resolveEntitlement } from "@/lib/supabase/entitlement";

/** Current caller's entitlement (plan/status/seats only — no secrets). */
export async function GET(req: Request) {
  if (!rateLimit(clientIp(req), 60))
    return NextResponse.json({ error: "rate limited" }, { status: 429, headers: API_HEADERS });
  const ent = await resolveEntitlement(req);
  return NextResponse.json(ent, { headers: API_HEADERS });
}

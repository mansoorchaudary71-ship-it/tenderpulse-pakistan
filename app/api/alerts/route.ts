import { NextResponse } from "next/server";
import { alertSchema, rateLimit, clientIp, sameOrigin} from "@/lib/security";
import { demoMode, userFromRequest } from "@/lib/supabase/server";

/** Save alert preferences. Real: alert_preferences upsert. Demo: validated only. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "cross-origin request blocked" }, { status: 403 });
  if (!rateLimit(clientIp(req), 10))
    return NextResponse.json({ error: "rate limited" }, { status: 429 });
  const parsed = alertSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid", issues: parsed.error.issues }, { status: 400 });
  if (demoMode) return NextResponse.json({ ok: true, demo: true, stored: false, data: parsed.data });
  const { svc, user } = await userFromRequest(req);
  if (!svc) return NextResponse.json({ error: "Supabase service key not configured" }, { status: 503 });
  if (!user) return NextResponse.json({ error: "login required" }, { status: 401 });
  const d = parsed.data;
  const { error } = await svc.from("alert_preferences").upsert({
    user_id: user.id, whatsapp: d.whatsapp, digest_time: d.digestTime,
    districts: d.districts, min_value: d.minValue, max_value: d.maxValue, pec_codes: d.pecCodes,
    quiet_enabled: d.quietEnabled, quiet_start: d.quietStart, quiet_end: d.quietEnd,
    frequency: d.frequency, timezone: "Asia/Karachi",
    email_opt_in: d.emailOptIn, whatsapp_opt_in: d.whatsappOptIn,
    email_opted_at: d.emailOptIn ? new Date().toISOString() : null,
    whatsapp_opted_at: d.whatsappOptIn ? new Date().toISOString() : null,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, stored: true });
}

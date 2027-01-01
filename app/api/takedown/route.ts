import { NextResponse } from "next/server";
import { takedownSchema, rateLimit, clientIp, sameOrigin } from "@/lib/security";
import { demoMode, serviceClient } from "@/lib/supabase/server";

/** Takedown / correction request. Real: takedown_requests insert via the
    service client (status always 'received' — review is an admin action,
    never auto-removal). Demo: validated only, stored=false stated. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "cross-origin request blocked" }, { status: 403 });
  if (!rateLimit(clientIp(req), 5))
    return NextResponse.json({ error: "rate limited" }, { status: 429 });
  const parsed = takedownSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid", issues: parsed.error.issues }, { status: 400 });
  const d = parsed.data;
  if (demoMode) return NextResponse.json({ ok: true, demo: true, stored: false, reference: d.reference || null });
  const svc = serviceClient();
  if (!svc) return NextResponse.json({ error: "Supabase service key not configured" }, { status: 503 });
  const { error } = await svc.from("takedown_requests").insert({
    reference: d.reference || null, requester_name: d.requesterName,
    requester_email: d.requesterEmail, organization: d.organization || null,
    tender_ref: d.tenderRef || null, tender_title: d.tenderTitle,
    tender_url: d.tenderUrl || null, reason: d.reason, details: d.details,
    evidence_url: d.evidenceUrl || null, status: "received",
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, stored: true, reference: d.reference || null });
}

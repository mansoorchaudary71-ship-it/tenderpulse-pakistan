import { NextResponse } from "next/server";
import { takedownSchema, rateLimit, clientIp, sameOrigin } from "@/lib/security";
import { demoMode, serviceClient } from "@/lib/supabase/server";

/** Takedown / correction request. Real: takedown_requests insert via the
    service client (status always 'received' — review is an admin action,
    never auto-removal). Demo: validated only, stored=false stated. */
/** Requester status lookup: reference AND email must both match.
    Returns status fields only — never details or other requesters. */
export async function GET(req: Request) {
  if (!rateLimit(clientIp(req), 10))
    return NextResponse.json({ error: "rate limited" }, { status: 429 });
  const q = new URL(req.url).searchParams;
  const reference = (q.get("reference") || "").trim().toUpperCase();
  const email = (q.get("email") || "").trim().toLowerCase();
  if (!/^TP-TD-[0-9]{8}-[A-Z0-9]{5}$/.test(reference) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    return NextResponse.json({ error: "invalid reference or email" }, { status: 400 });
  if (demoMode) return NextResponse.json({ ok: true, demo: true, found: false });
  const svc = serviceClient();
  if (!svc) return NextResponse.json({ error: "Supabase service key not configured" }, { status: 503 });
  const { data, error } = await svc.from("takedown_requests")
    .select("reference,status,tender_title,reason,admin_note,created_at,updated_at")
    .eq("reference", reference).ilike("requester_email", email).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ ok: true, found: false });
  return NextResponse.json({ ok: true, found: true, request: {
    reference: data.reference, status: data.status, tenderTitle: data.tender_title,
    reason: data.reason, adminNote: data.admin_note || "",
    createdAt: data.created_at, updatedAt: data.updated_at,
  } });
}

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

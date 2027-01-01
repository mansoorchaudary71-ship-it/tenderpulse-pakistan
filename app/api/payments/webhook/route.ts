import { NextResponse } from "next/server";
import { serviceClient } from "@/lib/supabase/server";
import { API_HEADERS, clientIp, rateLimit } from "@/lib/security";
import { gatewayWebhookSchema, subscriptionEnd, verifyGatewaySignature } from "@/lib/payment-webhook";

/** Automated JazzCash/EasyPaisa activation, gated by merchant env.
    Signature first, event idempotency second, amount checked against
    Admin plan_config before any subscription is activated. */
export async function POST(req: Request) {
  if (!rateLimit(clientIp(req), 60)) return NextResponse.json({ error: "rate limited" }, { status: 429, headers: API_HEADERS });
  const secret = process.env.PAYMENT_GATEWAY_WEBHOOK_SECRET || "";
  if (!secret) return NextResponse.json({ error: "payment gateway is not configured" }, { status: 503, headers: API_HEADERS });
  const raw = await req.text();
  if (raw.length > 64_000) return NextResponse.json({ error: "payload too large" }, { status: 413, headers: API_HEADERS });
  const signature = req.headers.get("x-tenderpulse-signature") || req.headers.get("x-signature");
  if (!verifyGatewaySignature(raw, signature, secret))
    return NextResponse.json({ error: "invalid signature" }, { status: 401, headers: API_HEADERS });
  let json: unknown;
  try { json = JSON.parse(raw); } catch { return NextResponse.json({ error: "invalid JSON" }, { status: 400, headers: API_HEADERS }); }
  const parsed = gatewayWebhookSchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "invalid webhook", issues: parsed.error.issues }, { status: 400, headers: API_HEADERS });
  const d = parsed.data;
  const svc = serviceClient();
  if (!svc) return NextResponse.json({ error: "Supabase service key not configured" }, { status: 503, headers: API_HEADERS });

  const { data: existing } = await svc.from("payment_gateway_events")
    .select("id,processed_at,status").eq("provider", d.provider).eq("event_id", d.eventId).maybeSingle();
  if (existing?.processed_at)
    return NextResponse.json({ ok: true, duplicate: true, status: existing.status }, { headers: API_HEADERS });

  const defaults: Record<string, { monthly: number; annual: number; active: boolean }> = {
    starter: { monthly: 2999, annual: 2399, active: true },
    pro: { monthly: 5999, annual: 4799, active: true },
    enterprise: { monthly: 14999, annual: 11999, active: true },
  };
  let cfg = defaults[d.plan];
  const { data: row } = await svc.from("plan_config")
    .select("monthly,annual_monthly,active").eq("plan", d.plan).maybeSingle();
  if (row) cfg = { monthly: Number(row.monthly), annual: Number(row.annual_monthly), active: row.active !== false };
  const expected = d.billingCycle === "annual" ? cfg.annual * 12 : cfg.monthly;
  if (!cfg.active || d.amount !== expected)
    return NextResponse.json({ error: "amount or plan does not match plan_config" }, { status: 400, headers: API_HEADERS });
  const { data: profile } = await svc.from("profiles").select("id").eq("id", d.userId).maybeSingle();
  if (!profile) return NextResponse.json({ error: "user not found" }, { status: 404, headers: API_HEADERS });

  const eventRow = {
    provider: d.provider, event_id: d.eventId, reference: d.reference,
    user_id: d.userId, plan: d.plan, billing_cycle: d.billingCycle,
    amount: d.amount, status: d.status, raw_payload: d,
    processed_at: new Date().toISOString(),
  };
  const { error: eventError } = existing
    ? await svc.from("payment_gateway_events").update(eventRow).eq("id", existing.id)
    : await svc.from("payment_gateway_events").insert(eventRow);
  if (eventError) return NextResponse.json({ error: eventError.message }, { status: 500, headers: API_HEADERS });

  if (d.status === "succeeded") {
    await svc.from("profiles").update({ role: "subscriber" }).eq("id", d.userId);
    const { error } = await svc.from("subscriptions").insert({
      user_id: d.userId, plan: d.plan, status: "active",
      billing_cycle: d.billingCycle, gateway_provider: d.provider,
      gateway_reference: d.reference,
      current_period_end: subscriptionEnd(d.billingCycle),
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 500, headers: API_HEADERS });
  }
  return NextResponse.json({ ok: true, status: d.status, activated: d.status === "succeeded" }, { headers: API_HEADERS });
}

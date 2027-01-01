import { NextResponse } from "next/server";
import { demoMode, userFromRequest } from "@/lib/supabase/server";
import { rateLimit, clientIp, sameOrigin} from "@/lib/security";

/** Activate the one-time 7-day trial for the signed-in user. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "cross-origin request blocked" }, { status: 403 });
  if (!rateLimit(clientIp(req), 10))
    return NextResponse.json({ error: "rate limited" }, { status: 429 });
  if (demoMode)
    return NextResponse.json({ ok: true, demo: true, status: "trialing", note: "Trial is stored in this browser only; the live record will be created once Supabase keys are connected." });
  const { svc, user } = await userFromRequest(req);
  if (!svc) return NextResponse.json({ error: "Supabase service key not configured" }, { status: 503 });
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data: existing } = await svc.from("subscriptions").select("id,status,trial_ends_at")
    .eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (existing) return NextResponse.json({ ok: true, already: true, subscription: existing });
  await svc.from("profiles").upsert({ id: user.id, email: user.email, role: "user" });
  const trialEnds = new Date(Date.now() + 7 * 864e5).toISOString();
  const { data, error } = await svc.from("subscriptions")
    .insert({ user_id: user.id, plan: "pro", status: "trialing", trial_ends_at: trialEnds, current_period_end: trialEnds })
    .select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, subscription: data });
}

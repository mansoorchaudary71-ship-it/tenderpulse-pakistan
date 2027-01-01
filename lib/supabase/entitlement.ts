import { isEntitled, isStaff, seatLimitForPlan, type SubscriptionLike } from "@/lib/entitlements";
import { demoMode, userFromRequest } from "@/lib/supabase/server";

export type Entitlement = {
  entitled: boolean; demo: boolean; plan: string | null; status: string | null;
  via: "subscription" | "organization" | "staff" | "none"; seatLimit: number;
};

/** Resolve the caller's entitlement server-side (SRS §6). Demo mode is
    never entitled at the API layer — financial fields stay redacted. */
export async function resolveEntitlement(req: Request): Promise<Entitlement> {
  const base: Entitlement = { entitled: false, demo: demoMode, plan: null, status: null, via: "none", seatLimit: 1 };
  if (demoMode) return base;
  const { svc, user } = await userFromRequest(req);
  if (!svc || !user) return base;

  const { data: profile } = await svc.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (isStaff(profile?.role) || (process.env.ADMIN_EMAIL && user.email === process.env.ADMIN_EMAIL)) {
    return { ...base, entitled: true, via: "staff", plan: "enterprise", seatLimit: seatLimitForPlan("enterprise") };
  }
  const latestSub = async (userId: string): Promise<SubscriptionLike> => {
    const { data } = await svc.from("subscriptions")
      .select("plan,status,trial_ends_at,current_period_end")
      .eq("user_id", userId).order("created_at", { ascending: false }).limit(1).maybeSingle();
    return data;
  };
  const own = await latestSub(user.id);
  if (isEntitled(own)) {
    return { ...base, entitled: true, via: "subscription", plan: own?.plan ?? null, status: own?.status ?? null, seatLimit: seatLimitForPlan(own?.plan) };
  }
  // Organization seat: covered by the organization owner's subscription.
  const { data: memberships } = await svc.from("organization_members")
    .select("organization_id").eq("user_id", user.id).limit(10);
  for (const m of memberships ?? []) {
    const { data: org } = await svc.from("organizations").select("owner_id,plan,seat_limit")
      .eq("id", m.organization_id).maybeSingle();
    if (!org?.owner_id) continue;
    const ownerSub = await latestSub(org.owner_id);
    if (isEntitled(ownerSub)) {
      return { ...base, entitled: true, via: "organization", plan: ownerSub?.plan ?? org.plan ?? null, status: ownerSub?.status ?? null, seatLimit: org.seat_limit ?? seatLimitForPlan(ownerSub?.plan) };
    }
  }
  return { ...base, plan: own?.plan ?? null, status: own?.status ?? null };
}

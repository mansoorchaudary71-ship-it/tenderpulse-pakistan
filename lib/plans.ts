"use client";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";

/* Plan / price configuration (SRS §6/§9): Admin edits `plan_config`;
   the pricing page and checkout read it live. Launch placeholders are
   only the fallback until the owner confirms final pricing — no price
   is invented beyond those placeholders. */
export type PlanConfigRow = {
  plan: string; name: string; monthly: number; annualMonthly: number; active: boolean;
};
export const defaultPlanConfig: PlanConfigRow[] = [
  { plan: "starter", name: "Starter", monthly: 2999, annualMonthly: 2399, active: true },
  { plan: "pro", name: "Pro Contractor", monthly: 5999, annualMonthly: 4799, active: true },
  { plan: "enterprise", name: "Enterprise", monthly: 14999, annualMonthly: 11999, active: true },
];

export function mergePlanConfig(rows: Partial<PlanConfigRow>[] | null | undefined): PlanConfigRow[] {
  if (!rows?.length) return defaultPlanConfig;
  return defaultPlanConfig.map((d) => {
    const r = rows.find((x) => x.plan === d.plan);
    if (!r) return d;
    const monthly = Number(r.monthly), annualMonthly = Number(r.annualMonthly);
    return {
      plan: d.plan,
      name: (r.name || d.name).toString(),
      monthly: Number.isFinite(monthly) && monthly >= 0 ? monthly : d.monthly,
      annualMonthly: Number.isFinite(annualMonthly) && annualMonthly >= 0 ? annualMonthly : d.annualMonthly,
      active: r.active !== false,
    };
  });
}

/** Live: public-read `plan_config`. Demo/preview: admin browser store. */
export async function loadPlanConfig(): Promise<{ plans: PlanConfigRow[]; source: "live" | "browser" | "placeholder" }> {
  if (isSupabaseConfigured) {
    const sb = getSupabase();
    if (sb) {
      const { data, error } = await sb.from("plan_config")
        .select("plan,name,monthly,annual_monthly,active");
      if (!error && data?.length) {
        return {
          plans: mergePlanConfig(data.map((r: any) => ({
            plan: r.plan, name: r.name, monthly: r.monthly,
            annualMonthly: r.annual_monthly, active: r.active,
          }))),
          source: "live",
        };
      }
    }
  }
  try {
    const rows = JSON.parse(localStorage.getItem("tp-admin-plans") || "null");
    if (Array.isArray(rows) && rows.length) return { plans: mergePlanConfig(rows), source: "browser" };
  } catch { /* fall through */ }
  return { plans: defaultPlanConfig, source: "placeholder" };
}

export function expectedAmount(plans: PlanConfigRow[], planId: string, cycle: "monthly" | "annual"): number | null {
  const p = plans.find((x) => x.plan === planId && x.active);
  if (!p) return null;
  return cycle === "monthly" ? p.monthly : p.annualMonthly * 12;
}

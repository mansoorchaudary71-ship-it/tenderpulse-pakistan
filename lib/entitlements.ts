/* Server + client entitlement logic (SRS §6 blur-gate).
   Financial tender fields (estimated cost, CDR, tender fee, contacts,
   cutout) are only released to an active/trialing subscription, an
   organization seat covered by one, or staff. Everyone else receives a
   redacted record — the blur in the UI is cosmetic; this is the gate. */

export type SubscriptionLike = {
  plan?: string | null;
  status?: string | null;
  trial_ends_at?: string | null;
  current_period_end?: string | null;
} | null | undefined;

export const PLAN_SEATS: Record<string, number> = {
  starter: 1,
  pro: 5,
  enterprise: 25,
};

export function seatLimitForPlan(plan?: string | null): number {
  return PLAN_SEATS[(plan || "starter").toLowerCase()] ?? 1;
}

export function isEntitled(sub: SubscriptionLike, now = Date.now()): boolean {
  if (!sub?.status) return false;
  const status = sub.status.toLowerCase();
  if (status === "trialing") {
    return !sub.trial_ends_at || new Date(sub.trial_ends_at).getTime() > now;
  }
  if (status === "active") {
    return !sub.current_period_end || new Date(sub.current_period_end).getTime() > now;
  }
  return false;
}

export const STAFF_ROLES = ["admin", "super_admin", "billing", "content_reviewer"];
export const isStaff = (role?: string | null) => !!role && STAFF_ROLES.includes(role);

/** Fields withheld from non-entitled readers. */
export const GATED_FIELDS = [
  "estimatedCost", "estimated_cost", "cdrPercent", "cdr_percent",
  "tenderFee", "tender_fee", "cutoutUrl", "cutout_url", "rawUrl", "raw_url",
  "contactName", "contactPhone", "contactEmail",
] as const;

export function redactTender<T extends Record<string, unknown>>(row: T, entitled: boolean): T {
  if (entitled) return row;
  const out: Record<string, unknown> = { ...row };
  for (const f of GATED_FIELDS) if (f in out) out[f] = null;
  out.entitlement = "blurred";
  return out as T;
}

export function redactTenders<T extends Record<string, unknown>>(rows: T[], entitled: boolean): T[] {
  return rows.map((r) => redactTender(r, entitled));
}

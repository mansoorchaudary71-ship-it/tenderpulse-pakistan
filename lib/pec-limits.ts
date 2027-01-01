"use client";
import { getSupabase } from "@/lib/supabase/client";
import { demoGet, demoSet } from "@/lib/demo-store";

/* PEC category financial limits (SRS §7): values are NEVER invented in
   code. An admin enters each limit from the official PEC list with its
   source URL + effective date (Admin → PEC limits); only then does the
   Tools page show a figure. Until entry, every category honestly reads
   "check PEC". Demo = admin browser store; live = pec_category_limits
   (public read, admin write). */
export type PecLimit = {
  category: string; limitPkr: number | null; noLimit: boolean;
  sourceUrl: string; effectiveFrom: string; note: string;
};
export const PEC_CATEGORIES = ["C-A", "C-B", "C-1", "C-2", "C-3", "C-4", "C-5", "C-6"];
export const PEC_LIMITS_KEY = "tp-admin-pec-limits";
export const emptyPecLimits = (): PecLimit[] => PEC_CATEGORIES.map((category) => ({
  category, limitPkr: null, noLimit: false, sourceUrl: "", effectiveFrom: "", note: "",
}));
/** A limit counts as verified only with a figure (or explicit no-limit)
    AND an official source link — same rule as award winners. */
export const pecLimitVerified = (p: PecLimit) =>
  /^https?:\/\//i.test(p.sourceUrl || "") && (p.noLimit || (p.limitPkr != null && p.limitPkr > 0));

export function loadPecLimitsLocal(): PecLimit[] {
  const stored = demoGet<PecLimit[]>(PEC_LIMITS_KEY, []);
  return emptyPecLimits().map((e) => ({ ...e, ...(stored.find((s) => s.category === e.category) || {}) }));
}
export function storePecLimitsLocal(rows: PecLimit[]) { demoSet(PEC_LIMITS_KEY, rows); }

export async function loadPecLimits(demo: boolean): Promise<PecLimit[]> {
  const local = loadPecLimitsLocal();
  if (demo) return local;
  const sb = getSupabase();
  if (!sb) return local;
  const { data } = await sb.from("pec_category_limits")
    .select("category,limit_pkr,no_limit,source_url,effective_from,note");
  if (!data?.length) return local;
  return emptyPecLimits().map((e) => {
    const r: any = data.find((x: any) => x.category === e.category);
    return r ? {
      category: e.category, limitPkr: r.limit_pkr != null ? Number(r.limit_pkr) : null,
      noLimit: !!r.no_limit, sourceUrl: r.source_url || "",
      effectiveFrom: r.effective_from || "", note: r.note || "",
    } : e;
  });
}

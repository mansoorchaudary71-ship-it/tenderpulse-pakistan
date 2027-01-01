"use client";
import { getSupabase } from "@/lib/supabase/client";
import { demoGet } from "@/lib/demo-store";
import type { Tender } from "@/lib/data";

/* Award / result surface (SRS §7): records entered in Admin from official
   notices. Winner/amount are shown ONLY when an official source link is
   cited — an unverified row never publishes a winner. Demo reads the
   admin browser store; live reads verified `award_results` (public RLS). */
export type AwardResult = {
  id: string; tenderRef: string; tenderTitle: string; department: string;
  status: string; winner: string; amount: string; awardedOn: string;
  sourceUrl: string; note: string;
};
export const awardVerified = (a: AwardResult) => /^https?:\/\//i.test(a.sourceUrl || "");

export async function loadAwards(demo: boolean): Promise<AwardResult[]> {
  const local = demoGet<AwardResult[]>("tp-admin-awards", [])
    .map((a) => ({ ...a, tenderRef: a.tenderRef || "" }));
  if (demo) return local;
  const sb = getSupabase();
  if (!sb) return local;
  const { data } = await sb.from("award_results")
    .select("id,tender_ref,tender_title,department,status,winner,amount,awarded_on,source_url,note,verified")
    .eq("verified", true).not("source_url", "is", null)
    .order("created_at", { ascending: false }).limit(50);
  if (!data?.length) return local.filter(awardVerified);
  return data.map((r: any) => ({
    id: r.id, tenderRef: r.tender_ref || "", tenderTitle: r.tender_title,
    department: r.department || "", status: r.status, winner: r.winner || "",
    amount: r.amount ? String(r.amount) : "", awardedOn: r.awarded_on || "",
    sourceUrl: r.source_url || "", note: r.note || "",
  }));
}

const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
/** Match an award row to a tender: explicit ref first, then title +
    department. Never guesses a winner — matching only links records. */
export function awardForTender(awards: AwardResult[], t: Tender): AwardResult | null {
  const byRef = awards.find((a) => a.tenderRef && a.tenderRef.toLowerCase() === t.id.toLowerCase());
  if (byRef) return byRef;
  const title = norm(t.title.replace(/ \(preview listing\)$/, ""));
  return awards.find((a) =>
    norm(a.tenderTitle) === title &&
    (!a.department || norm(a.department) === norm(t.department))) || null;
}
export const awardsForDepartment = (awards: AwardResult[], dept: string) =>
  awards.filter((a) => norm(a.department) === norm(dept));

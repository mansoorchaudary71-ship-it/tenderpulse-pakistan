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
  status: string; winner: string; amount: string; awardedOn: string; province: string;
  sourceUrl: string; note: string;
};
export const awardVerified = (a: AwardResult) => /^https?:\/\//i.test(a.sourceUrl || "");

export async function loadAwards(demo: boolean): Promise<AwardResult[]> {
  const local = demoGet<AwardResult[]>("tp-admin-awards", [])
    .map((a) => ({ ...a, tenderRef: a.tenderRef || "", province: (a as AwardResult).province || "" }));
  if (demo) return local;
  const sb = getSupabase();
  if (!sb) return local;
  const { data } = await sb.from("award_results")
    .select("id,tender_ref,tender_title,department,status,winner,amount,awarded_on,source_url,note,verified,province")
    .eq("verified", true).not("source_url", "is", null)
    .order("created_at", { ascending: false }).limit(50);
  if (!data?.length) return local.filter(awardVerified);
  return data.map((r: any) => ({
    id: r.id, tenderRef: r.tender_ref || "", tenderTitle: r.tender_title,
    department: r.department || "", status: r.status, winner: r.winner || "",
    amount: r.amount ? String(r.amount) : "", awardedOn: r.awarded_on || "",
    sourceUrl: r.source_url || "", note: r.note || "", province: r.province || "",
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
/** Award history analytics by department (SRS §7). Amounts/winners are
    counted ONLY from source-verified rows; unverified rows contribute
    counts by status, never money. Empty input = honest zeroes. */
export type DepartmentAwardStats = {
  department: string; recorded: number; verified: number; awarded: number;
  totalAwardedPkr: number; averageAwardPkr: number | null;
  repeatWinners: { winner: string; wins: number }[];
};
export function awardAnalytics(awards: AwardResult[]): {
  departments: DepartmentAwardStats[]; verified: number; recorded: number;
  totalAwardedPkr: number; byStatus: { status: string; count: number }[];
} {
  const byDept = new Map<string, AwardResult[]>();
  for (const a of awards) {
    const key = a.department.trim() || "Department not recorded";
    byDept.set(key, [...(byDept.get(key) || []), a]);
  }
  const departments = [...byDept.entries()].map(([department, rows]) => {
    const verifiedRows = rows.filter(awardVerified);
    const amounts = verifiedRows.map((a) => Number(a.amount)).filter((n) => n > 0);
    const wins = new Map<string, number>();
    for (const a of verifiedRows) if (a.winner.trim()) wins.set(a.winner.trim(), (wins.get(a.winner.trim()) || 0) + 1);
    return {
      department, recorded: rows.length, verified: verifiedRows.length,
      awarded: rows.filter((a) => a.status === "Awarded").length,
      totalAwardedPkr: amounts.reduce((x, y) => x + y, 0),
      averageAwardPkr: amounts.length ? Math.round(amounts.reduce((x, y) => x + y, 0) / amounts.length) : null,
      repeatWinners: [...wins.entries()].filter(([, n]) => n > 1)
        .map(([winner, wins]) => ({ winner, wins })).sort((x, y) => y.wins - x.wins),
    };
  }).sort((a, b) => b.totalAwardedPkr - a.totalAwardedPkr || b.recorded - a.recorded);
  const statusMap = new Map<string, number>();
  for (const a of awards) statusMap.set(a.status, (statusMap.get(a.status) || 0) + 1);
  return {
    departments, recorded: awards.length,
    verified: awards.filter(awardVerified).length,
    totalAwardedPkr: departments.reduce((x, d) => x + d.totalAwardedPkr, 0),
    byStatus: [...statusMap.entries()].map(([status, count]) => ({ status, count })).sort((a, b) => b.count - a.count),
  };
}
export const awardsForDepartment = (awards: AwardResult[], dept: string) =>
  awards.filter((a) => norm(a.department) === norm(dept));

/** Award analytics BY WINNER: source-verified rows with a named winner
    only — an unverified winner never appears here. */
export type WinnerAwardStats = {
  winner: string; wins: number; totalAwardedPkr: number;
  averageAwardPkr: number | null; departments: string[];
  latestAwardedOn: string; shareOfVerifiedWins: number;
};
export function winnerAnalytics(awards: AwardResult[]): WinnerAwardStats[] {
  const verified = awards.filter((a) => awardVerified(a) && a.winner.trim());
  const byWinner = new Map<string, AwardResult[]>();
  for (const a of verified) byWinner.set(a.winner.trim(), [...(byWinner.get(a.winner.trim()) || []), a]);
  return [...byWinner.entries()].map(([winner, rows]) => {
    const amounts = rows.map((a) => Number(a.amount)).filter((n) => n > 0);
    const total = amounts.reduce((x, y) => x + y, 0);
    return {
      winner, wins: rows.length, totalAwardedPkr: total,
      averageAwardPkr: amounts.length ? Math.round(total / amounts.length) : null,
      departments: [...new Set(rows.map((a) => a.department.trim()).filter(Boolean))].sort(),
      latestAwardedOn: rows.map((a) => a.awardedOn).filter(Boolean).sort().slice(-1)[0] || "",
      shareOfVerifiedWins: verified.length ? Math.round(rows.length / verified.length * 100) : 0,
    };
  }).sort((a, b) => b.wins - a.wins || b.totalAwardedPkr - a.totalAwardedPkr);
}

/** Winner → department drilldown: for one verified winner, per-department
    wins/total/average/latest plus the underlying verified award rows.
    Unverified rows never enter, same rule as winnerAnalytics. */
export type WinnerDepartmentStats = {
  department: string; wins: number; totalAwardedPkr: number;
  averageAwardPkr: number | null; latestAwardedOn: string;
  shareOfWinnerWins: number;
};
export function winnerDepartmentDrilldown(awards: AwardResult[], winner: string): {
  departments: WinnerDepartmentStats[]; rows: AwardResult[];
} {
  const rows = awards
    .filter((a) => awardVerified(a) && norm(a.winner) === norm(winner) && a.winner.trim())
    .sort((a, b) => (b.awardedOn || "").localeCompare(a.awardedOn || ""));
  const byDept = new Map<string, AwardResult[]>();
  for (const a of rows) {
    const key = a.department.trim() || "Department not recorded";
    byDept.set(key, [...(byDept.get(key) || []), a]);
  }
  const departments = [...byDept.entries()].map(([department, deptRows]) => {
    const amounts = deptRows.map((a) => Number(a.amount)).filter((n) => n > 0);
    const total = amounts.reduce((x, y) => x + y, 0);
    return {
      department, wins: deptRows.length, totalAwardedPkr: total,
      averageAwardPkr: amounts.length ? Math.round(total / amounts.length) : null,
      latestAwardedOn: deptRows.map((a) => a.awardedOn).filter(Boolean).sort().slice(-1)[0] || "",
      shareOfWinnerWins: rows.length ? Math.round(deptRows.length / rows.length * 100) : 0,
    };
  }).sort((a, b) => b.wins - a.wins || b.totalAwardedPkr - a.totalAwardedPkr);
  return { departments, rows };
}

/** Winner → province drilldown: province comes from the award row as
    recorded in Admin, else from the matched tender in the current set,
    else honestly "Province not recorded" — never guessed. Verified
    rows only, same rule as winnerAnalytics. */
export type WinnerProvinceStats = {
  province: string; wins: number; totalAwardedPkr: number;
  averageAwardPkr: number | null; latestAwardedOn: string;
  shareOfWinnerWins: number; departments: string[];
};
export function awardProvince(a: AwardResult, rows: Tender[]): string {
  if (a.province?.trim()) return a.province.trim();
  const hit = rows.find((t) => awardForTender([a], t));
  return hit?.province || "Province not recorded";
}
export function winnerProvinceDrilldown(awards: AwardResult[], winner: string, rows: Tender[]): WinnerProvinceStats[] {
  const mine = awards.filter((a) => awardVerified(a) && a.winner.trim() && norm(a.winner) === norm(winner));
  const byProv = new Map<string, AwardResult[]>();
  for (const a of mine) {
    const p = awardProvince(a, rows);
    byProv.set(p, [...(byProv.get(p) || []), a]);
  }
  return [...byProv.entries()].map(([province, rs]) => {
    const amounts = rs.map((a) => Number(a.amount)).filter((n) => n > 0);
    const total = amounts.reduce((x, y) => x + y, 0);
    return {
      province, wins: rs.length, totalAwardedPkr: total,
      averageAwardPkr: amounts.length ? Math.round(total / amounts.length) : null,
      latestAwardedOn: rs.map((a) => a.awardedOn).filter(Boolean).sort().slice(-1)[0] || "",
      shareOfWinnerWins: mine.length ? Math.round(rs.length / mine.length * 100) : 0,
      departments: [...new Set(rs.map((a) => a.department.trim()).filter(Boolean))].sort(),
    };
  }).sort((a, b) => b.wins - a.wins || b.totalAwardedPkr - a.totalAwardedPkr);
}

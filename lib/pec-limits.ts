"use client";
import { getSupabase } from "@/lib/supabase/client";
import { demoGet, demoSet } from "@/lib/demo-store";

/* PEC category financial limits (SRS §7), seeded only from the official
   PEC Pakistani firms page checked 2027-01-01. The page labels the limits
   in million rupees; values below are converted to PKR. An admin may
   update them from a newer official PEC source. Demo = admin browser
   store; live = pec_category_limits (public read, admin write). */
export type PecLimit = {
  category: string; limitPkr: number | null; noLimit: boolean;
  sourceUrl: string; effectiveFrom: string; note: string;
};
export const PEC_CATEGORIES = ["C-A", "C-B", "C-1", "C-2", "C-3", "C-4", "C-5", "C-6"];
export const PEC_LIMITS_KEY = "tp-admin-pec-limits";
export const PEC_LIMITS_SOURCE_URL =
  "https://www.pec.org.pk/firm-registration/pakistani-constructor-operator-firms/pakistani-firms-fee/";
const OFFICIAL_LIMITS: Record<string, number | null> = {
  "C-A": null, "C-B": 4_000_000_000, "C-1": 2_500_000_000,
  "C-2": 1_000_000_000, "C-3": 500_000_000, "C-4": 200_000_000,
  "C-5": 65_000_000, "C-6": 25_000_000,
};
export const emptyPecLimits = (): PecLimit[] => PEC_CATEGORIES.map((category) => ({
  category, limitPkr: OFFICIAL_LIMITS[category], noLimit: category === "C-A",
  sourceUrl: PEC_LIMITS_SOURCE_URL, effectiveFrom: "",
  note: "Official PEC limit of construction cost of project; checked 2027-01-01.",
}));
/** A limit counts as verified only with a figure (or explicit no-limit)
    AND an official source link — same rule as award winners. */
export const pecLimitVerified = (p: PecLimit) =>
  /^https?:\/\//i.test(p.sourceUrl || "") && (p.noLimit || (p.limitPkr != null && p.limitPkr > 0));

export function loadPecLimitsLocal(): PecLimit[] {
  const stored = demoGet<PecLimit[]>(PEC_LIMITS_KEY, []);
  return emptyPecLimits().map((e) => {
    const hit = stored.find((s) => s.category === e.category);
    return hit && pecLimitVerified(hit) ? { ...e, ...hit } : e;
  });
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
    if (!r) return e;
    const live = {
      category: e.category, limitPkr: r.limit_pkr != null ? Number(r.limit_pkr) : null,
      noLimit: !!r.no_limit, sourceUrl: r.source_url || "",
      effectiveFrom: r.effective_from || "", note: r.note || "",
    };
    return pecLimitVerified(live) ? live : e;
  });
}

/* CSV import/export (Admin): columns category,limit_pkr,no_limit,
   source_url,effective_from,note. Import only stages rows in the
   editor — the admin reviews and clicks Save; a row still shows a
   figure only with limit/no-limit + official source. Values are
   never invented: unknown categories and bad figures are reported
   and skipped, not guessed. */
import { parseCsvTable } from "@/lib/pec-codes";
export const pecLimitCsvRows = (rows: PecLimit[]) => rows.map((r) => ({
  category: r.category, limit_pkr: r.noLimit ? "" : (r.limitPkr ?? ""),
  no_limit: r.noLimit ? "yes" : "no", source_url: r.sourceUrl,
  effective_from: r.effectiveFrom, note: r.note,
  verified: pecLimitVerified(r) ? "yes" : "no",
}));
export function parsePecLimitsCsv(text: string): { rows: PecLimit[]; errors: string[] } {
  const table = parseCsvTable(text);
  if (!table.length) return { rows: [], errors: ["CSV is empty."] };
  const head = table[0].map((h) => h.trim().toLowerCase().replace(/[\s-]+/g, "_"));
  const idx = (names: string[]) => head.findIndex((h) => names.includes(h));
  const ci = idx(["category", "pec_category"]);
  if (ci < 0) return { rows: [], errors: ["CSV needs a category column (header: category,limit_pkr,no_limit,source_url,effective_from,note)."] };
  const li = idx(["limit_pkr", "limit", "limitpkr"]), ni = idx(["no_limit", "nolimit", "unlimited"]),
    si = idx(["source_url", "sourceurl", "source", "url"]), ei = idx(["effective_from", "effectivefrom", "effective_date"]),
    oi = idx(["note", "notes"]);
  const rows: PecLimit[] = [], errors: string[] = [], seen = new Set<string>();
  table.slice(1).forEach((cells, n) => {
    const get = (i: number) => (i >= 0 ? (cells[i] || "").trim() : "");
    const category = get(ci).toUpperCase();
    if (!PEC_CATEGORIES.includes(category)) { errors.push(`Line ${n + 2}: unknown category "${get(ci)}" (expected ${PEC_CATEGORIES.join("/")}), skipped.`); return; }
    if (seen.has(category)) { errors.push(`Line ${n + 2}: duplicate category ${category}, skipped.`); return; }
    seen.add(category);
    const noLimit = /^(yes|true|1|y)$/i.test(get(ni));
    const rawLimit = get(li).replace(/[, ]/g, "");
    let limitPkr: number | null = null;
    if (!noLimit && rawLimit) {
      const v = Number(rawLimit);
      if (!Number.isFinite(v) || v <= 0) { errors.push(`Line ${n + 2} (${category}): limit_pkr "${get(li)}" is not a positive figure, skipped.`); return; }
      limitPkr = v;
    }
    const sourceUrl = get(si), effectiveFrom = get(ei);
    if (sourceUrl && !/^https?:\/\//i.test(sourceUrl)) errors.push(`Line ${n + 2} (${category}): source_url is not a URL — row imported but stays unverified (check PEC).`);
    if (effectiveFrom && !/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom)) errors.push(`Line ${n + 2} (${category}): effective_from should be YYYY-MM-DD.`);
    if (!noLimit && limitPkr == null) errors.push(`Line ${n + 2} (${category}): no limit_pkr and no_limit is not yes — row stays check PEC.`);
    rows.push({ category, limitPkr, noLimit, sourceUrl, effectiveFrom, note: get(oi) });
  });
  return { rows, errors };
}
export function mergePecLimitImport(current: PecLimit[], imported: PecLimit[]) {
  let updated = 0;
  const rows = current.map((r) => {
    const hit = imported.find((x) => x.category === r.category);
    if (hit) { updated++; return { ...r, ...hit }; }
    return r;
  });
  return { rows, updated };
}

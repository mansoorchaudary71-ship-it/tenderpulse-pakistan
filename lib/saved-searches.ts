/* Saved searches (SRS §4/§5): named All-Tenders filter sets.
   Browser store always; Supabase `saved_searches` sync when signed in
   (schema in supabase/schema.sql). No fake sync claim in demo mode. */
export type TenderFilters = {
  query: string; sources: string[]; provinces: string[]; districts: string[];
  departments: string[]; categories: string[]; pec: string[]; codes: string[];
  statuses: string[]; corrigendumOnly: boolean; minBudget: number; maxBudget: number;
  minMatch: number; datePreset: string; dateYear: string; dateMonth: string;
  dateFrom: string; dateTo: string; sortBy: string;
};
export type SavedSearch = { id: string; name: string; filters: TenderFilters; createdAt: string };

/* Organization scoping (SRS tranche 4): each workspace (personal or an
   organization) keeps its own saved searches. Personal scope migrates the
   legacy unscoped key once. */
const KEY = "tp-saved-searches";
const scopedKey = (scope: string) => scope && scope !== "personal" ? `${KEY}:${scope}` : KEY;
export function loadSavedSearches(scope = "personal"): SavedSearch[] {
  try {
    const rows = JSON.parse(localStorage.getItem(scopedKey(scope)) || "[]");
    return Array.isArray(rows) ? rows.filter((r) => r && r.id && r.name && r.filters) : [];
  } catch { return []; }
}
export function storeSavedSearches(rows: SavedSearch[], scope = "personal") {
  try { localStorage.setItem(scopedKey(scope), JSON.stringify(rows)); } catch { /* storage unavailable */ }
}
export const isOrgUuid = (scope: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(scope);
export function summarizeFilters(f: TenderFilters): string {
  const parts = [
    f.query && `“${f.query}”`, ...f.provinces, ...f.districts, ...f.departments,
    ...f.categories, ...f.pec.map((p) => `PEC ${p}`), ...f.codes, ...f.sources, ...f.statuses,
    f.minBudget > 0 || f.maxBudget > 0 ? `PKR ${Math.round(f.minBudget / 1e6)}M–${f.maxBudget > 0 ? Math.round(f.maxBudget / 1e6) + "M" : "∞"}` : "",
    f.minMatch > 0 ? `AI ${f.minMatch}%+` : "",
    f.datePreset !== "any" ? f.datePreset : "",
    f.dateFrom || f.dateTo ? `${f.dateFrom || "…"} — ${f.dateTo || "…"}` : "",
    f.corrigendumOnly ? "Corrigendum only" : "",
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "All tenders";
}

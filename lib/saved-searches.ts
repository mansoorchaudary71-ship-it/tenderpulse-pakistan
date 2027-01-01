/* Saved searches (SRS §4/§5): named All-Tenders filter sets.
   Browser store always; Supabase `saved_searches` sync when signed in
   (schema in supabase/schema.sql). No fake sync claim in demo mode. */
export type TenderFilters = {
  query: string; sources: string[]; provinces: string[]; districts: string[];
  departments: string[]; categories: string[]; pec: string[]; codes: string[];
  statuses: string[]; corrigendumOnly: boolean; minBudget: number; maxBudget: number;
  minMatch: number; datePreset: string; dateYear: string; dateMonth: string;
  dateFrom: string; dateTo: string; sortBy: string;
  /* "" = any, "__any__" = in a duplicate group, else a group id. */
  duplicateGroup?: string;
};
export type SavedSearch = {
  id: string; name: string; filters: TenderFilters; createdAt: string;
  /* Alert generation (SRS §8): when enabled, tenders matching the filters
     that were NOT in the baseline become in-app notifications. The
     baseline is captured at enable/save time so existing matches never
     spam the user; it advances after each generated batch. */
  alertsEnabled?: boolean; baselineIds?: string[]; lastCheckedAt?: string;
};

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
    f.duplicateGroup ? (f.duplicateGroup === "__any__" ? "In a duplicate group" : `Duplicate group ${f.duplicateGroup}`) : "",
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "All tenders";
}

import type { Tender } from "@/lib/data";
/** Does a tender match a saved filter set? Mirrors the All-Tenders list
    logic exactly (status "Extended" maps the corrigendum status). Score
    is the caller's AI-match score for the tender. */
/** Effective duplicate group: live column, else the admin browser store. */
export function duplicateGroupOf(t: Tender): string {
  if (t.duplicateGroupId) return t.duplicateGroupId;
  try { return JSON.parse(localStorage.getItem("tp-admin-dup-groups") || "{}")[t.id] || ""; }
  catch { return ""; }
}
export function matchesSavedSearch(t: Tender, f: TenderFilters, score: number, now = Date.now()): boolean {
  if (f.duplicateGroup) {
    const g = duplicateGroupOf(t);
    if (f.duplicateGroup === "__any__" ? !g : g !== f.duplicateGroup) return false;
  }
  if (f.sources?.length && !f.sources.includes(t.source)) return false;
  if (f.provinces?.length && !f.provinces.includes(t.province)) return false;
  if (f.districts?.length && !f.districts.includes(t.district)) return false;
  if (f.departments?.length && !f.departments.includes(t.department)) return false;
  if (f.categories?.length && !f.categories.includes(t.category)) return false;
  if (f.pec?.length && !f.pec.includes(t.pecCategory)) return false;
  if (f.codes?.length && !t.pecCodes.some((c) => f.codes.includes(c))) return false;
  if (f.corrigendumOnly && !t.corrigendums.length) return false;
  if (f.minBudget > 0 && t.estimatedCost < f.minBudget) return false;
  if (f.maxBudget > 0 && t.estimatedCost > f.maxBudget) return false;
  if (score < (f.minMatch || 0)) return false;
  if (f.statuses?.length && !f.statuses.includes(t.status === "Corrigendum Updated" ? "Extended" : t.status)) return false;
  const closeDate = new Date(t.closing);
  if (f.dateYear && f.dateYear !== "All" && closeDate.getFullYear() !== Number(f.dateYear)) return false;
  if (f.dateMonth && f.dateMonth !== "All" && closeDate.getMonth() + 1 !== Number(f.dateMonth)) return false;
  if (f.dateFrom && closeDate < new Date(`${f.dateFrom}T00:00:00`)) return false;
  if (f.dateTo && closeDate > new Date(`${f.dateTo}T23:59:59`)) return false;
  if (f.datePreset && f.datePreset !== "any") {
    const start = new Date(now); start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    if (f.datePreset === "today") end.setDate(end.getDate() + 1);
    else if (f.datePreset === "7d") end.setDate(end.getDate() + 7);
    else if (f.datePreset === "14d") end.setDate(end.getDate() + 14);
    else if (f.datePreset === "30d") end.setDate(end.getDate() + 30);
    else if (f.datePreset === "month") end.setMonth(end.getMonth() + 1, 1);
    else if (f.datePreset === "year") end.setFullYear(end.getFullYear() + 1, 0, 1);
    if (closeDate < start || closeDate >= end) return false;
  }
  if (f.query?.trim()) {
    const hay = `${t.title} ${t.titleUrdu} ${t.department} ${t.district} ${t.province} ${t.source} ${t.category} ${t.pecCategory} ${t.pecCodes.join(" ")} ${t.id} ${t.status}`.toLowerCase();
    if (!f.query.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w))) return false;
  }
  return true;
}
/** Every saved search in this browser, across personal + org scopes. */
export function loadAllSavedSearchScopes(): { scope: string; rows: SavedSearch[] }[] {
  const out: { scope: string; rows: SavedSearch[] }[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || "";
      if (k === KEY) out.push({ scope: "personal", rows: loadSavedSearches("personal") });
      else if (k.startsWith(`${KEY}:`)) {
        const scope = k.slice(KEY.length + 1);
        out.push({ scope, rows: loadSavedSearches(scope) });
      }
    }
  } catch { /* storage unavailable */ }
  return out;
}

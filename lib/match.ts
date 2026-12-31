import type { Tender } from "@/lib/data";

/** User firm profile used for dynamic AI-match scoring (Jorpex/Stotles pattern).
 *  Saved by Alerts/Onboarding to localStorage in demo, alert_preferences +
 *  profiles in live mode. No profile = neutral baseline, clearly labelled. */
export type FirmProfile = {
  pecCategory?: string;
  pecCodes?: string[];
  districts?: string[];
  minValue?: number;
  maxValue?: number;
};

export const PROFILE_KEY = "tp-alert-prefs";

export function loadProfile(): FirmProfile {
  try {
    return JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}") as FirmProfile;
  } catch {
    return {};
  }
}

const RANK: Record<string, number> = {
  "C-A": 8, "C-B": 7, "C-1": 6, "C-2": 5, "C-3": 4, "C-4": 3, "C-5": 2, "C-6": 1,
};

/** Dynamic 0-100 relevance score from the saved firm profile.
 *  Weights: PEC codes 40, category rank 25, district 20, budget band 15.
 *  This is a transparent rules score, not a trained model — labelled as such. */
export function matchScore(t: Tender, p: FirmProfile): { score: number; reasons: string[] } {
  const reasons: string[] = [];
  let score = 0;
  const codes = (p.pecCodes || []).map((c) => c.toUpperCase());
  if (codes.length) {
    const hit = t.pecCodes.filter((c) => codes.includes(c.toUpperCase()));
    if (hit.length) {
      score += Math.round(40 * (hit.length / t.pecCodes.length));
      reasons.push(`${hit.join("/")} code match`);
    } else reasons.push("PEC code mismatch");
  } else {
    score += 20;
    reasons.push("Set PEC codes in Alerts for exact scoring");
  }
  if (p.pecCategory && RANK[p.pecCategory] && RANK[t.pecCategory]) {
    if (RANK[p.pecCategory] >= RANK[t.pecCategory]) {
      score += 25;
      reasons.push(`${p.pecCategory} covers ${t.pecCategory} (verify PEC limit)`);
    } else reasons.push(`${t.pecCategory} above your ${p.pecCategory}`);
  } else score += 12;
  const districts = (p.districts || []).map((d) => d.toLowerCase());
  if (districts.length) {
    if (districts.includes(t.district.toLowerCase())) {
      score += 20;
      reasons.push(`${t.district} preferred district`);
    } else reasons.push(`${t.district} outside preferred districts`);
  } else score += 10;
  const min = p.minValue || 0;
  const max = p.maxValue || 0;
  if (max > 0) {
    if (t.estimatedCost >= min && t.estimatedCost <= max) {
      score += 15;
      reasons.push("Budget inside your band");
    } else reasons.push("Budget outside your band");
  } else score += 8;
  return { score: Math.min(100, score), reasons };
}

export function countdown(iso: string, now = Date.now()): string {
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return "closed";
  const d = Math.floor(ms / 864e5);
  const h = Math.floor((ms % 864e5) / 36e5);
  const m = Math.floor((ms % 36e5) / 6e4);
  return d > 0 ? `${d}d ${h}h remaining` : `${h}h ${m}m remaining`;
}

export function closingWithin(iso: string, hours: number, now = Date.now()): boolean {
  const ms = new Date(iso).getTime() - now;
  return ms > 0 && ms <= hours * 36e5;
}

/** Base-path-safe API URL (GitHub Pages preview lives under /tenderpulse-pakistan). */
export function apiPath(path: string): string {
  const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return base + path;
}

import type { Tender } from "@/lib/data";

/* Duplicate detection (SRS §3/§9): title-token overlap + department +
   closing-date agreement. Suggestion only — an admin confirms every
   merge; nothing is auto-deleted, auto-merged or auto-published. */
export type DupCandidate = { title: string; department: string; closing: string };
const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2);
export function duplicateScore(a: DupCandidate, b: DupCandidate): number {
  const A = new Set(norm(a.title)), B = new Set(norm(b.title));
  if (!A.size || !B.size) return 0;
  const hit = [...A].filter((w) => B.has(w)).length;
  let score = hit / Math.max(A.size, B.size);
  if (a.department && b.department && a.department.toLowerCase() === b.department.toLowerCase()) score += 0.2;
  const da = String(a.closing || "").slice(0, 10), db = String(b.closing || "").slice(0, 10);
  if (da && da === db) score += 0.1;
  return Math.min(1, score);
}
export const tenderCandidate = (t: Tender): DupCandidate =>
  ({ title: t.title.replace(/ \(preview listing\)$/, ""), department: t.department, closing: t.closing });
/** Live tender-set pairs that look like duplicates of each other. */
export function liveDuplicatePairs(rows: Tender[], threshold = 0.6) {
  return rows.flatMap((a, i) => rows.slice(i + 1)
    .map((b) => ({ a, b, score: duplicateScore(tenderCandidate(a), tenderCandidate(b)) }))
    .filter((x) => x.score >= threshold)).sort((x, y) => y.score - x.score);
}

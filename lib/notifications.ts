"use client";
import { getSupabase } from "@/lib/supabase/client";
import { tenders, type Tender } from "@/lib/data";
import { loadTracked } from "@/lib/tracking";

/* Tracked-organization alerts → in-app notifications (SRS §8).
   Generated from the current tender set only, deduped by a stable key
   so re-opening the page never duplicates an alert. Email/WhatsApp
   delivery still waits for Resend/WhatsApp — nothing is claimed sent. */
export type AppNotification = {
  id: string; title: string; body: string; read: boolean;
  created_at?: string; dedupeKey?: string; href?: string;
};

const KEY = "tp-notifications";

export function trackedAlertCandidates(rows: Tender[] = tenders): AppNotification[] {
  const tracked = loadTracked().filter((t) => t.alerts);
  if (!tracked.length) return [];
  const now = Date.now();
  const out: AppNotification[] = [];
  for (const t of rows) {
    const org = tracked.find((x) => x.name.toLowerCase() === t.department.toLowerCase());
    if (!org) continue;
    const days = Math.ceil((new Date(t.closing).getTime() - now) / 864e5);
    const title = t.title.replace(/ \(preview listing\)$/, "");
    out.push({
      id: `trk-${t.id}`,
      dedupeKey: `tracked:${org.name.toLowerCase()}:${t.id}`,
      title: `New tender from ${org.name}`,
      body: `${title} · ${t.district}, ${t.province} · closing ${t.closing.slice(0, 10)}${days >= 0 ? ` (${days} day${days === 1 ? "" : "s"} left)` : " (closed)"} · ${t.status}`,
      read: false, href: "/#all-tenders",
      created_at: new Date().toISOString(),
    });
    if (t.corrigendums.length) out.push({
      id: `trk-cor-${t.id}`,
      dedupeKey: `tracked-corrigendum:${org.name.toLowerCase()}:${t.id}:${t.corrigendums.length}`,
      title: `Corrigendum — ${org.name}`,
      body: `${title}: ${t.corrigendums[t.corrigendums.length - 1].note}`,
      read: false, href: "/#all-tenders",
      created_at: new Date().toISOString(),
    });
  }
  return out;
}

/** Demo: merge into the browser notification store (deduped).
    Live: insert missing rows into `notifications` (dedupe_key unique). */
export async function syncTrackedAlerts(opts: { demo: boolean; userId?: string | null }): Promise<AppNotification[]> {
  const candidates = trackedAlertCandidates();
  if (opts.demo) {
    let existing: AppNotification[] = [];
    try { existing = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { existing = []; }
    if (!Array.isArray(existing)) existing = [];
    const seen = new Set(existing.map((n) => n.dedupeKey || n.id));
    const fresh = candidates.filter((c) => !seen.has(c.dedupeKey || c.id));
    const next = [...fresh, ...existing];
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ }
    return next;
  }
  const sb = getSupabase();
  if (!sb || !opts.userId || !candidates.length) return [];
  const { data: existing } = await sb.from("notifications")
    .select("dedupe_key").eq("user_id", opts.userId).not("dedupe_key", "is", null);
  const seen = new Set((existing || []).map((r: any) => r.dedupe_key));
  const fresh = candidates.filter((c) => !seen.has(c.dedupeKey || c.id));
  if (fresh.length) {
    await sb.from("notifications").insert(fresh.map((c) => ({
      user_id: opts.userId, title: c.title, body: c.body,
      kind: "tracked_organization", dedupe_key: c.dedupeKey, href: c.href || null,
    })));
  }
  return fresh;
}

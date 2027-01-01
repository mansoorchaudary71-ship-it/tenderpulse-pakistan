"use client";
import { getSupabase } from "@/lib/supabase/client";
import { tenders, type Tender } from "@/lib/data";
import { loadTracked } from "@/lib/tracking";
import { loadAllSavedSearchScopes, storeSavedSearches, matchesSavedSearch } from "@/lib/saved-searches";
import { loadProfile, matchScore } from "@/lib/match";
import { loadAlertPrefs, alertGate, markAlertBatch, pktMinutes } from "@/lib/alert-prefs";
import { takedownSlaBreaches, TAKEDOWN_KEY, type TakedownRequest } from "@/lib/takedown";

/* In-app alert generation (SRS §8): tracked-organization alerts +
   saved-search alerts, generated from the current tender set only and
   deduped by stable keys. Quiet hours / frequency (lib/alert-prefs)
   hold non-urgent batches — held alerts are NOT generated and baselines
   do not advance, so nothing is lost; urgent closing ≤48h bypasses
   quiet hours. Email/WhatsApp delivery still waits for Resend/WhatsApp
   — nothing is claimed sent. */
export type AppNotification = {
  id: string; title: string; body: string; read: boolean;
  created_at?: string; dedupeKey?: string; href?: string; kind?: string;
  urgent?: boolean;
};
export type AlertSyncResult = { created: AppNotification[]; held: number; heldReason: string };

const KEY = "tp-notifications";
const isUrgent = (t: Tender) => {
  const ms = new Date(t.closing).getTime() - Date.now();
  return ms > 0 && ms <= 48 * 36e5;
};
const cleanTitle = (t: Tender) => t.title.replace(/ \(preview listing\)$/, "");
const closingNote = (t: Tender) => {
  const days = Math.ceil((new Date(t.closing).getTime() - Date.now()) / 864e5);
  return `closing ${t.closing.slice(0, 10)}${days >= 0 ? ` (${days} day${days === 1 ? "" : "s"} left)` : " (closed)"}`;
};

export function trackedAlertCandidates(rows: Tender[] = tenders): AppNotification[] {
  const tracked = loadTracked().filter((t) => t.alerts);
  if (!tracked.length) return [];
  const out: AppNotification[] = [];
  for (const t of rows) {
    const org = tracked.find((x) => x.name.toLowerCase() === t.department.toLowerCase());
    if (!org) continue;
    out.push({
      id: `trk-${t.id}`, kind: "tracked_organization", urgent: isUrgent(t),
      dedupeKey: `tracked:${org.name.toLowerCase()}:${t.id}`,
      title: `New tender from ${org.name}`,
      body: `${cleanTitle(t)} · ${t.district}, ${t.province} · ${closingNote(t)} · ${t.status}`,
      read: false, href: "/#all-tenders", created_at: new Date().toISOString(),
    });
    if (t.corrigendums.length) out.push({
      id: `trk-cor-${t.id}`, kind: "tracked_organization", urgent: isUrgent(t),
      dedupeKey: `tracked-corrigendum:${org.name.toLowerCase()}:${t.id}:${t.corrigendums.length}`,
      title: `Corrigendum — ${org.name}`,
      body: `${cleanTitle(t)}: ${t.corrigendums[t.corrigendums.length - 1].note}`,
      read: false, href: "/#all-tenders", created_at: new Date().toISOString(),
    });
  }
  return out;
}

/** New matches for alert-enabled saved searches (not in their baseline).
    Also returns the advanced baselines to persist after generation. */
export function savedSearchAlertCandidates(rows: Tender[] = tenders) {
  const profile = loadProfile();
  const hasProfile = !!(profile.pecCodes?.length || profile.pecCategory || profile.districts?.length || profile.maxValue);
  const scoreOf = (t: Tender) => hasProfile ? matchScore(t, profile).score : t.matchScore;
  const candidates: AppNotification[] = [];
  const advances: { scope: string; searchId: string; baselineIds: string[] }[] = [];
  for (const { scope, rows: searches } of loadAllSavedSearchScopes()) {
    for (const s of searches) {
      if (!s.alertsEnabled) continue;
      const matching = rows.filter((t) => matchesSavedSearch(t, s.filters, scoreOf(t)));
      const baseline = new Set(s.baselineIds || []);
      for (const t of matching) {
        if (baseline.has(t.id)) continue;
        candidates.push({
          id: `ss-${s.id}-${t.id}`, kind: "saved_search", urgent: isUrgent(t),
          dedupeKey: `saved:${scope}:${s.id}:${t.id}`,
          title: `Saved search “${s.name}” — new match`,
          body: `${cleanTitle(t)} · ${t.department} · ${t.district}, ${t.province} · ${closingNote(t)} · AI match ${scoreOf(t)}%`,
          read: false, href: "/#all-tenders", created_at: new Date().toISOString(),
        });
      }
      advances.push({ scope, searchId: s.id, baselineIds: matching.map((t) => t.id) });
    }
  }
  return { candidates, advances };
}

function applyGate(candidates: AppNotification[]): { allowed: AppNotification[]; held: number; heldReason: string } {
  const prefs = loadAlertPrefs();
  const allowed: AppNotification[] = [];
  let held = 0, heldReason = "";
  for (const c of candidates) {
    const gate = alertGate(prefs, !!c.urgent);
    if (gate.allowed) allowed.push(c);
    else { held++; heldReason = gate.reason; }
  }
  return { allowed, held, heldReason };
}

async function persist(opts: { demo: boolean; userId?: string | null }, candidates: AppNotification[]): Promise<AlertSyncResult> {
  const { allowed, held, heldReason } = applyGate(candidates);
  if (!allowed.length) return { created: [], held, heldReason };
  if (opts.demo) {
    let existing: AppNotification[] = [];
    try { existing = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { existing = []; }
    if (!Array.isArray(existing)) existing = [];
    const seen = new Set(existing.map((n) => n.dedupeKey || n.id));
    const fresh = allowed.filter((c) => !seen.has(c.dedupeKey || c.id));
    if (fresh.length) {
      try { localStorage.setItem(KEY, JSON.stringify([...fresh, ...existing])); } catch { /* ignore */ }
      markAlertBatch();
    }
    return { created: fresh, held, heldReason };
  }
  const sb = getSupabase();
  if (!sb || !opts.userId) return { created: [], held, heldReason };
  const { data: existing } = await sb.from("notifications")
    .select("dedupe_key").eq("user_id", opts.userId).not("dedupe_key", "is", null);
  const seen = new Set((existing || []).map((r: any) => r.dedupe_key));
  const fresh = allowed.filter((c) => !seen.has(c.dedupeKey || c.id));
  if (fresh.length) {
    const { error } = await sb.from("notifications").insert(fresh.map((c) => ({
      user_id: opts.userId, title: c.title, body: c.body,
      kind: c.kind || "alert", dedupe_key: c.dedupeKey, href: c.href || null,
    })));
    if (!error) markAlertBatch();
  }
  return { created: fresh, held, heldReason };
}

export async function syncTrackedAlerts(opts: { demo: boolean; userId?: string | null }): Promise<AppNotification[]> {
  return (await persist(opts, trackedAlertCandidates())).created;
}

/** Saved-search alerts; baselines advance only for searches whose new
    matches were actually generated (held batches retry later). */
export async function syncSavedSearchAlerts(opts: { demo: boolean; userId?: string | null }): Promise<AlertSyncResult> {
  const { candidates, advances } = savedSearchAlertCandidates();
  const result = await persist(opts, candidates);
  if (!result.held) {
    for (const adv of advances) {
      const scopes = loadAllSavedSearchScopes();
      const found = scopes.find((x) => x.scope === adv.scope);
      if (!found) continue;
      storeSavedSearches(found.rows.map((s) => s.id === adv.searchId
        ? { ...s, baselineIds: adv.baselineIds, lastCheckedAt: new Date().toISOString() } : s), adv.scope);
    }
    if (!opts.demo && opts.userId) {
      const sb = getSupabase();
      if (sb) for (const adv of advances) {
        const search = loadAllSavedSearchScopes()
          .find((x) => x.scope === adv.scope)?.rows.find((s) => s.id === adv.searchId);
        if (search) await sb.from("saved_searches")
          .update({ baseline_tender_ids: adv.baselineIds, last_checked_at: new Date().toISOString() })
          .eq("user_id", opts.userId).eq("name", search.name);
      }
    }
  }
  return result;
}

export async function syncAllAlerts(opts: { demo: boolean; userId?: string | null }): Promise<AlertSyncResult> {
  const tracked = await persist(opts, trackedAlertCandidates());
  const saved = await syncSavedSearchAlerts(opts);
  const reminder = await syncDigestReminderAlert(opts).catch(() => []);
  return {
    created: [...tracked.created, ...saved.created, ...reminder],
    held: tracked.held + saved.held,
    heldReason: saved.heldReason || tracked.heldReason,
  };
}

/** Admin in-app notification for takedown SLA breaches. Deduped per
    reference + breach kind, so reopening Admin never duplicates it;
    closing the request stops new breaches. Admin ops alert — it is
    not held by the user's quiet hours/frequency. Live mode writes to
    the signed-in admin's notifications (dedupe_key unique). */
export async function syncTakedownSlaAlerts(
  opts: { demo: boolean; userId?: string | null }, rows?: TakedownRequest[],
): Promise<AppNotification[]> {
  let list = rows;
  if (!list) { try { list = JSON.parse(localStorage.getItem(TAKEDOWN_KEY) || "[]"); } catch { list = []; } }
  const candidates: AppNotification[] = takedownSlaBreaches(list || []).map((b) => ({
    id: b.dedupeKey, kind: "takedown_sla", urgent: true, dedupeKey: b.dedupeKey,
    title: b.title, body: b.body, read: false, href: "/admin",
    created_at: new Date().toISOString(),
  }));
  if (!candidates.length) return [];
  if (opts.demo) {
    let existing: AppNotification[] = [];
    try { existing = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { existing = []; }
    if (!Array.isArray(existing)) existing = [];
    const seen = new Set(existing.map((n) => n.dedupeKey || n.id));
    const fresh = candidates.filter((c) => !seen.has(c.dedupeKey || c.id));
    if (fresh.length) { try { localStorage.setItem(KEY, JSON.stringify([...fresh, ...existing])); } catch { /* ignore */ } }
    return fresh;
  }
  const sb = getSupabase(); if (!sb || !opts.userId) return [];
  const { data: existing } = await sb.from("notifications")
    .select("dedupe_key").eq("user_id", opts.userId).not("dedupe_key", "is", null);
  const seen = new Set((existing || []).map((r: any) => r.dedupe_key));
  const fresh = candidates.filter((c) => !seen.has(c.dedupeKey || c.id));
  if (fresh.length) await sb.from("notifications").insert(fresh.map((c) => ({
    user_id: opts.userId, title: c.title, body: c.body,
    kind: c.kind, dedupe_key: c.dedupeKey, href: c.href,
  })));
  return fresh;
}

/** Digest-copy reminder as an in-app notification: once today's digest
    time (PKT) passes and today's digest is not copied/shared/snoozed,
    one deduped notification per PKT date points to Alerts. In-app
    only — email/WhatsApp delivery still waits for Resend/WhatsApp.
    (Reads the reminder store directly; lib/digest imports this file,
    so importing it back would cycle.) */
export function digestReminderCandidate(now = new Date()): AppNotification | null {
  let r = { enabled: true, lastDonePktDate: "", snoozedPktDate: "" };
  try { r = { ...r, ...JSON.parse(localStorage.getItem("tp-digest-reminder") || "{}") }; } catch { /* defaults */ }
  if (!r.enabled) return null;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  if (r.lastDonePktDate === today || r.snoozedPktDate === today) return null;
  const prefs = loadAlertPrefs();
  const [h, m] = String(prefs.digestTime || "12:00").split(":").map(Number);
  const dueAt = (Number.isFinite(h) ? h : 12) * 60 + (Number.isFinite(m) ? m : 0);
  if (pktMinutes(now) < dueAt) return null;
  return {
    id: `digest-reminder-${today}`, kind: "digest_reminder", urgent: false,
    dedupeKey: `digest-reminder:${today}`,
    title: "Daily digest copy reminder",
    body: `Today's digest (scheduled ${prefs.digestTime || "12:00"} PKT) has not been copied or shared yet. Open Alerts to copy/share it — delivery by email/WhatsApp starts once Resend/WhatsApp keys connect.`,
    read: false, href: "/dashboard/alerts", created_at: new Date().toISOString(),
  };
}
export async function syncDigestReminderAlert(
  opts: { demo: boolean; userId?: string | null },
): Promise<AppNotification[]> {
  const candidate = digestReminderCandidate();
  if (!candidate) return [];
  /* Not held by quiet hours/frequency: it fires at the user's own
     scheduled digest time, once per day, deduped. */
  if (opts.demo) {
    let existing: AppNotification[] = [];
    try { existing = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { existing = []; }
    if (!Array.isArray(existing)) existing = [];
    if (existing.some((n) => (n.dedupeKey || n.id) === candidate.dedupeKey)) return [];
    try { localStorage.setItem(KEY, JSON.stringify([candidate, ...existing])); } catch { /* ignore */ }
    return [candidate];
  }
  const sb = getSupabase(); if (!sb || !opts.userId) return [];
  const { data: existing } = await sb.from("notifications")
    .select("dedupe_key").eq("user_id", opts.userId).eq("dedupe_key", candidate.dedupeKey);
  if (existing?.length) return [];
  const { error } = await sb.from("notifications").insert({
    user_id: opts.userId, title: candidate.title, body: candidate.body,
    kind: candidate.kind, dedupe_key: candidate.dedupeKey, href: candidate.href,
  });
  return error ? [] : [candidate];
}

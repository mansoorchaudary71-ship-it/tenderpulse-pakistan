"use client";
import { tenders, fmtPKR, type Tender } from "@/lib/data";
import { trackedAlertCandidates, savedSearchAlertCandidates } from "@/lib/notifications";
import { loadAlertPrefs, inQuietHours } from "@/lib/alert-prefs";

/* Daily digest preview (SRS §8): exactly what the 12:00 PM PKT email /
   WhatsApp digest would contain, built from the current tender set +
   the user's tracked organizations and alert-enabled saved searches.
   Preview only — delivery waits for Resend/WhatsApp keys; nothing is
   claimed sent. Quiet-hours / frequency state is shown honestly. */
export type DigestPreview = {
  subject: string; generatedFor: string; deliveryNote: string;
  closingSoon: Tender[]; topMatches: Tender[];
  trackedAlerts: { title: string; body: string }[];
  savedAlerts: { title: string; body: string }[];
  corrigendums: Tender[]; totalOpen: number; totalValue: number;
};

export function buildDigestPreview(rows: Tender[] = tenders, now = new Date()): DigestPreview {
  const prefs = loadAlertPrefs();
  const open = rows.filter((t) => new Date(t.closing).getTime() > now.getTime());
  const closingSoon = open
    .filter((t) => new Date(t.closing).getTime() - now.getTime() <= 7 * 864e5)
    .sort((a, b) => +new Date(a.closing) - +new Date(b.closing));
  const topMatches = [...open].sort((a, b) => b.matchScore - a.matchScore).slice(0, 5);
  const trackedAlerts = trackedAlertCandidates(rows).map(({ title, body }) => ({ title, body }));
  const savedAlerts = savedSearchAlertCandidates(rows).candidates.map(({ title, body }) => ({ title, body }));
  const dateLabel = now.toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi" });
  const quiet = prefs.quietEnabled && inQuietHours(prefs, now);
  return {
    subject: `TenderPulse daily digest — ${closingSoon.length} closing within 7 days · ${dateLabel}`,
    generatedFor: `Daily digest at ${prefs.digestTime} PKT · frequency: ${prefs.frequency}${prefs.quietEnabled ? ` · quiet hours ${prefs.quietStart}–${prefs.quietEnd} PKT` : ""}`,
    deliveryNote: quiet
      ? "Quiet hours are active right now — non-urgent items would be held until quiet hours end (closing ≤48h always goes through). Preview only: email/WhatsApp delivery starts once Resend/WhatsApp keys connect; nothing has been sent."
      : "Preview only: email/WhatsApp delivery starts once Resend/WhatsApp keys connect; nothing has been sent.",
    closingSoon, topMatches, trackedAlerts, savedAlerts,
    corrigendums: open.filter((t) => t.corrigendums.length),
    totalOpen: open.length,
    totalValue: open.reduce((a, t) => a + t.estimatedCost, 0),
  };
}
export const digestTenderLine = (t: Tender) =>
  `${t.title} · ${t.department} · ${t.district}, ${t.province} · ${fmtPKR(t.estimatedCost)} · closing ${t.closing.slice(0, 10)} · match ${t.matchScore}%`;

/** Plain-text digest for copy / WhatsApp share / .txt download. Same
    content as the preview; sharing is user-initiated, nothing is sent
    by the site and delivery still waits for Resend/WhatsApp keys. */
export function digestShareText(d: DigestPreview): string {
  const section = (title: string, lines: string[], empty: string) =>
    [`${title}:`, ...(lines.length ? lines.slice(0, 8).map((l) => `- ${l}`) : [`- ${empty}`])].join("\n");
  return [
    d.subject, d.generatedFor,
    `${d.totalOpen} open tenders · ${fmtPKR(d.totalValue)} estimated value in the current set.`,
    section(`Closing within 7 days (${d.closingSoon.length})`, d.closingSoon.map(digestTenderLine), "Nothing closes within 7 days in the current set."),
    section("Top AI matches for your profile", d.topMatches.map(digestTenderLine), "No open tenders to match yet."),
    section(`Tracked organizations (${d.trackedAlerts.length})`, d.trackedAlerts.map((a) => `${a.title} — ${a.body}`), "No tracked-organization alerts."),
    section(`Saved-search alerts (${d.savedAlerts.length})`, d.savedAlerts.map((a) => `${a.title} — ${a.body}`), "No new saved-search matches."),
    section(`Corrigendums (${d.corrigendums.length})`, d.corrigendums.map((t) => `${t.title} — ${t.corrigendums[t.corrigendums.length - 1].note}`), "No corrigendums in the current set."),
    "Verify every tender from its official notice before bidding. — TenderPulse Pakistan",
  ].join("\n\n");
}

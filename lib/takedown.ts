/* Takedown / correction workflow (SRS §6 trust): anyone can report an
   incorrect, duplicate, expired or rights-affecting listing. Requests
   are reviewed by an admin — a listing is never auto-removed, and the
   requester gets a reference code. Demo = browser queue (stated in UI);
   live = `takedown_requests` table. */
export type TakedownStatus = "received" | "under_review" | "actioned" | "rejected";
export type TakedownRequest = {
  id: string; reference: string; requesterName: string; requesterEmail: string;
  organization: string; tenderRef: string; tenderTitle: string; tenderUrl: string;
  reason: string; details: string; evidenceUrl: string;
  status: TakedownStatus; adminNote: string; createdAt: string;
};
export const takedownReasons = [
  "Incorrect information", "Duplicate listing", "Expired / already closed",
  "Copyright or publisher rights", "Personal data", "Fraudulent or misleading notice", "Other",
];
export const TAKEDOWN_KEY = "tp-takedown-requests";
export const newTakedownReference = () =>
  `TP-TD-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

/* Review targets (our own service targets, not a guarantee): acknowledge
   within 2 business days, decision target 7 business days. */
export const TAKEDOWN_SLA = { acknowledgeBusinessDays: 2, decisionBusinessDays: 7 };
export const takedownStatusLabel: Record<TakedownStatus, string> = {
  received: "Received — waiting for review",
  under_review: "Under review by an admin",
  actioned: "Actioned — listing corrected/removed",
  rejected: "Reviewed — no change made",
};
export function takedownSlaNote(createdAt: string, status: TakedownStatus, now = new Date()): string {
  const ageDays = Math.max(0, Math.floor((now.getTime() - new Date(createdAt).getTime()) / 864e5));
  if (status === "actioned" || status === "rejected") return "This request is closed.";
  return `Submitted ${ageDays} day${ageDays === 1 ? "" : "s"} ago · target: acknowledgement within ${TAKEDOWN_SLA.acknowledgeBusinessDays} business days, decision within ${TAKEDOWN_SLA.decisionBusinessDays} business days.`;
}

/** Business days (Mon–Fri) between two instants, Asia/Karachi calendar.
    Public holidays are not modelled — ageing is an operational guide,
    targets stay labelled as targets, never guarantees. */
export function businessDaysBetween(fromIso: string, now = new Date()): number {
  const start = new Date(fromIso); if (isNaN(+start) || now <= start) return 0;
  let days = 0; const cur = new Date(start);
  while (cur < now) { cur.setDate(cur.getDate() + 1); if (cur <= now && ![0, 6].includes(cur.getDay())) days++; }
  return days;
}
export type TakedownAgeing = {
  reference: string; status: TakedownStatus; ageBusinessDays: number;
  bucket: string; ackOverdue: boolean; decisionOverdue: boolean;
};
export function takedownAgeingRow(r: TakedownRequest, now = new Date()): TakedownAgeing {
  const age = businessDaysBetween(r.createdAt, now);
  const open = r.status === "received" || r.status === "under_review";
  return {
    reference: r.reference, status: r.status, ageBusinessDays: age,
    bucket: !open ? "Closed" : age <= 2 ? "0–2 business days" : age <= 7 ? "3–7 business days" : "Over 7 business days",
    ackOverdue: r.status === "received" && age > TAKEDOWN_SLA.acknowledgeBusinessDays,
    decisionOverdue: open && age > TAKEDOWN_SLA.decisionBusinessDays,
  };
}
export function takedownAgeingReport(rows: TakedownRequest[], now = new Date()) {
  const aged = rows.map((r) => takedownAgeingRow(r, now));
  const open = aged.filter((a) => a.bucket !== "Closed");
  return {
    rows: aged, open: open.length,
    buckets: ["0–2 business days", "3–7 business days", "Over 7 business days", "Closed"]
      .map((bucket) => ({ bucket, count: aged.filter((a) => a.bucket === bucket).length })),
    ackOverdue: aged.filter((a) => a.ackOverdue).length,
    decisionOverdue: aged.filter((a) => a.decisionOverdue).length,
    oldestOpenBusinessDays: open.length ? Math.max(...open.map((a) => a.ageBusinessDays)) : 0,
  };
}

/** SLA breach list for the admin in-app notification: ack overdue
    (still received past target) and decision overdue (open past
    target). Targets, not guarantees — wording stays that way. */
export function takedownSlaBreaches(rows: TakedownRequest[], now = new Date()) {
  return rows.flatMap((r) => {
    const a = takedownAgeingRow(r, now); const out = [];
    if (a.ackOverdue) out.push({ request: r, kind: "ack" as const, ageBusinessDays: a.ageBusinessDays,
      dedupeKey: `takedown-sla-ack:${r.reference}`,
      title: `Takedown acknowledgement overdue — ${r.reference}`,
      body: `${r.tenderTitle} · received ${a.ageBusinessDays} business days ago · target ${TAKEDOWN_SLA.acknowledgeBusinessDays} business days. Review it in Admin.` });
    if (a.decisionOverdue) out.push({ request: r, kind: "decision" as const, ageBusinessDays: a.ageBusinessDays,
      dedupeKey: `takedown-sla-decision:${r.reference}`,
      title: `Takedown decision overdue — ${r.reference}`,
      body: `${r.tenderTitle} · open ${a.ageBusinessDays} business days · target ${TAKEDOWN_SLA.decisionBusinessDays} business days. Decide it in Admin.` });
    return out;
  });
}

/** SLA breach digest for the admin freshness panel: one plain-text
    summary of current breaches (copyable). Targets, not guarantees;
    measured from the requests on record only. */
export function takedownSlaDigest(rows: TakedownRequest[], now = new Date()) {
  const breaches = takedownSlaBreaches(rows, now);
  const ageing = takedownAgeingReport(rows, now);
  const ack = breaches.filter((b) => b.kind === "ack");
  const decision = breaches.filter((b) => b.kind === "decision");
  const lines = breaches.map((b) =>
    `- ${b.request.reference} · ${b.kind === "ack" ? "acknowledgement" : "decision"} overdue · ${b.ageBusinessDays} business days · ${b.request.tenderTitle}`);
  const text = [
    `Takedown SLA digest — ${breaches.length} breach(es) (${ack.length} acknowledgement, ${decision.length} decision), ${ageing.open} open request(s), oldest open ${ageing.oldestOpenBusinessDays} business days.`,
    `Targets (not guarantees): acknowledgement ${TAKEDOWN_SLA.acknowledgeBusinessDays} business days, decision ${TAKEDOWN_SLA.decisionBusinessDays} business days.`,
    ...(lines.length ? lines : ["- No SLA breaches on record."]),
  ].join("\n");
  return { breaches, ackOverdue: ack.length, decisionOverdue: decision.length,
    open: ageing.open, oldestOpenBusinessDays: ageing.oldestOpenBusinessDays, text };
}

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

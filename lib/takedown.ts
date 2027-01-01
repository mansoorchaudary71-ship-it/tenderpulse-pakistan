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

/* Organization / department tracking (SRS §4): follow buyer organizations
   and departments; new tenders from them surface here and (once Resend /
   WhatsApp are connected) in alerts. Browser store in demo; Supabase
   `tracked_organizations` sync when signed in. */
export type TrackedOrg = {
  id: string; name: string; kind: "department" | "organization";
  province: string; alerts: boolean; createdAt: string;
};
const KEY = "tp-tracked-organizations";
export function loadTracked(): TrackedOrg[] {
  try {
    const rows = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(rows) ? rows.filter((r) => r && r.id && r.name) : [];
  } catch { return []; }
}
export function storeTracked(rows: TrackedOrg[]) {
  try { localStorage.setItem(KEY, JSON.stringify(rows)); } catch { /* ignore */ }
}

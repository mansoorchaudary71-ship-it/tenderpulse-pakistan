/* Alert delivery preferences (SRS §8): quiet hours + frequency.
   In-app alerts are held during quiet hours (urgent closing ≤48h still
   comes through) and batched by frequency. Email/WhatsApp delivery still
   waits for Resend/WhatsApp — these controls govern generation now and
   delivery once those channels connect. Times are Asia/Karachi. */
export type AlertFrequency = "instant" | "daily" | "weekly";
export type AlertPrefs = {
  quietEnabled: boolean; quietStart: string; quietEnd: string;
  frequency: AlertFrequency; digestTime: string; timezone: string;
};
export const defaultAlertPrefs: AlertPrefs = {
  quietEnabled: false, quietStart: "22:00", quietEnd: "07:00",
  frequency: "instant", digestTime: "12:00", timezone: "Asia/Karachi",
};
const KEY = "tp-alert-delivery-prefs";
const BATCH_KEY = "tp-alert-last-batch";
export function loadAlertPrefs(): AlertPrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!raw) return defaultAlertPrefs;
    return {
      ...defaultAlertPrefs, ...raw,
      frequency: ["instant", "daily", "weekly"].includes(raw.frequency) ? raw.frequency : "instant",
    };
  } catch { return defaultAlertPrefs; }
}
export function storeAlertPrefs(p: AlertPrefs) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* ignore */ }
}
const mins = (hhmm: string) => {
  const [h, m] = String(hhmm || "").split(":").map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
};
/** Minutes since midnight in Asia/Karachi for the given instant. */
export function pktMinutes(now = new Date()): number {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Karachi", hour: "2-digit", minute: "2-digit", hour12: false,
    }).formatToParts(now);
    const h = Number(parts.find((p) => p.type === "hour")?.value || 0) % 24;
    const m = Number(parts.find((p) => p.type === "minute")?.value || 0);
    return h * 60 + m;
  } catch { return now.getHours() * 60 + now.getMinutes(); }
}
export function inQuietHours(p: AlertPrefs, now = new Date()): boolean {
  if (!p.quietEnabled) return false;
  const start = mins(p.quietStart), end = mins(p.quietEnd);
  if (start === null || end === null || start === end) return false;
  const cur = pktMinutes(now);
  return start < end ? cur >= start && cur < end : cur >= start || cur < end;
}
export function lastAlertBatch(): number {
  try { return Number(localStorage.getItem(BATCH_KEY) || 0) || 0; } catch { return 0; }
}
export function markAlertBatch(at = Date.now()) {
  try { localStorage.setItem(BATCH_KEY, String(at)); } catch { /* ignore */ }
}
/** Gate for a non-urgent alert batch. Urgent (closing ≤48h) bypasses
    quiet hours but still respects nothing else — a deadline must not wait. */
export function alertGate(p: AlertPrefs, urgent: boolean, now = new Date()): { allowed: boolean; reason: string } {
  if (urgent) return { allowed: true, reason: "urgent closing within 48 hours" };
  if (inQuietHours(p, now))
    return { allowed: false, reason: `quiet hours ${p.quietStart}–${p.quietEnd} PKT` };
  if (p.frequency !== "instant") {
    const windowMs = p.frequency === "daily" ? 864e5 : 7 * 864e5;
    const last = lastAlertBatch();
    if (last && now.getTime() - last < windowMs)
      return { allowed: false, reason: `${p.frequency} frequency — next batch after ${new Date(last + windowMs).toLocaleString("en-PK")}` };
  }
  return { allowed: true, reason: "allowed" };
}

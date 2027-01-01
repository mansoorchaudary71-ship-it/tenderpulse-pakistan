/* Organizations / multi-seat (SRS §5). Demo = browser store; live =
   organizations + organization_members + organization_invites tables.
   Invites are pending records only — no email is claimed sent until
   Resend is connected. */
import { seatLimitForPlan } from "@/lib/entitlements";

export type OrgRole = "owner" | "admin" | "member" | "billing" | "content_reviewer";
export type OrgMember = { email: string; role: OrgRole; status: "active" | "invited"; joinedAt: string; inviteToken?: string; inviteExpiresAt?: string };
export type Organization = {
  id: string; name: string; plan: string; seatLimit: number;
  members: OrgMember[]; createdAt: string;
};

const KEY = "tp-organization";

export function loadOrganization(ownerEmail: string, plan = "pro"): Organization {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null") as Organization | null;
    if (raw?.members?.length) return { ...raw, seatLimit: seatLimitForPlan(raw.plan || plan) };
  } catch { /* storage unavailable */ }
  return {
    id: "org-demo", name: "My Firm", plan, seatLimit: seatLimitForPlan(plan),
    members: [{ email: ownerEmail || "owner@firm.pk", role: "owner", status: "active", joinedAt: new Date().toISOString() }],
    createdAt: new Date().toISOString(),
  };
}

export function storeOrganization(org: Organization) {
  try { localStorage.setItem(KEY, JSON.stringify(org)); } catch { /* ignore */ }
}

export const seatsUsed = (org: Organization) => org.members.length;
export const seatsLeft = (org: Organization) => Math.max(0, org.seatLimit - org.members.length);
export const canInvite = (org: Organization) => seatsLeft(org) > 0;
const ACTIVE_KEY = "tp-active-organization";
export function loadActiveOrganizationId(): string {
  try { return localStorage.getItem(ACTIVE_KEY) || "personal"; } catch { return "personal"; }
}
export function storeActiveOrganizationId(id: string) {
  try { localStorage.setItem(ACTIVE_KEY, id); } catch { /* ignore */ }
}
/** 32-byte random invite token (hex). Only its SHA-256 hash is stored live. */
export function newInviteToken(): string {
  const bytes = new Uint8Array(32); crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
export async function hashInviteToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}
export const INVITE_TTL_DAYS = 7;
export function inviteLink(token: string): string {
  const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return `${window.location.origin}${base}/invite?token=${token}`;
}
export const isValidEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());

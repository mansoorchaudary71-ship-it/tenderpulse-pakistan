"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { getSupabase } from "@/lib/supabase/client";
import {
  loadOrganization, storeOrganization, seatsUsed, seatsLeft, canInvite,
  isValidEmail, newInviteToken, hashInviteToken, inviteLink, INVITE_TTL_DAYS,
  type Organization, type OrgRole,
} from "@/lib/organizations";
import { seatLimitForPlan } from "@/lib/entitlements";

const ROLES: OrgRole[] = ["admin", "member", "billing", "content_reviewer"];

/** Organizations / multi-seat team (SRS §5). */
export default function TeamClient() {
  const { user, demo, subscription, accessToken } = useAuth();
  const [org, setOrg] = useState<Organization | null>(null);
  const [name, setName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<OrgRole>("member");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const plan = subscription?.plan || "pro";
    const loaded = loadOrganization(user?.email || "", plan);
    setOrg(loaded); setName(loaded.name);
  }, [user?.email, subscription?.plan]);

  if (!org) return <p className="text-sm text-muted">Loading team…</p>;

  const save = (next: Organization, note: string) => { setOrg(next); storeOrganization(next); setMsg(note); };

  async function rename() {
    const clean = name.trim().slice(0, 80);
    if (!clean) { setMsg("Organization name cannot be empty."); return; }
    const next = { ...org!, name: clean };
    save(next, demo ? "Saved in this browser." : "Saved. Syncing…");
    if (!demo && user) {
      const sb = getSupabase()!;
      const { data: existing } = await sb.from("organizations").select("id").eq("owner_id", user.id).maybeSingle();
      const q = existing
        ? sb.from("organizations").update({ name: clean }).eq("id", existing.id)
        : sb.from("organizations").insert({ name: clean, owner_id: user.id, plan: next.plan, seat_limit: next.seatLimit });
      const { error } = await q;
      setMsg(error ? `Saved in this browser; database sync failed: ${error.message}` : "Organization saved to your account.");
    }
  }

  async function invite() {
    const email = inviteEmail.trim().toLowerCase();
    if (!isValidEmail(email)) { setMsg("Enter a valid email address to invite."); return; }
    if (org!.members.some((m) => m.email === email)) { setMsg("That email is already on the team."); return; }
    if (!canInvite(org!)) { setMsg(`All ${org!.seatLimit} seats on the ${org!.plan} plan are used. Upgrade for more seats.`); return; }
    const token = newInviteToken();
    const expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * 864e5).toISOString();
    const next = { ...org!, members: [...org!.members, { email, role: inviteRole, status: "invited" as const, joinedAt: new Date().toISOString(), inviteToken: token, inviteExpiresAt: expiresAt }] };
    save(next, demo
      ? `Invite recorded for ${email} in this browser. No email has been sent in this browser preview; use Copy invite link.`
      : `Invite recorded for ${email}. Syncing…`);
    setInviteEmail("");
    if (!demo && user) {
      const sb = getSupabase()!;
      const { data: existing } = await sb.from("organizations").select("id").eq("owner_id", user.id).maybeSingle();
      if (!existing) { setMsg("Save the organization name first, then invite."); return; }
      const { error } = await sb.from("organization_invites")
        .upsert({ organization_id: existing.id, email, role: inviteRole, invited_by: user.id,
          token_hash: await hashInviteToken(token), expires_at: expiresAt, status: "pending" },
          { onConflict: "organization_id,email" });
      if (error) {
        setMsg(`Invite kept in this browser; database sync failed: ${error.message}`);
        return;
      }
      const jwt = await accessToken().catch(() => null);
      const sent = jwt ? await fetch("/api/invites/send", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${jwt}` },
        body: JSON.stringify({ organizationId: existing.id, email, token }),
      }).then((r) => r.json()).catch(() => null) : null;
      setMsg(sent?.sent
        ? `Invite email sent to ${email}.`
        : `Invite recorded for ${email}. ${sent?.note || "Share the invite link directly; email delivery is not configured yet."}`);
    }
  }

  function changeRole(email: string, role: OrgRole) {
    save({ ...org!, members: org!.members.map((m) => (m.email === email ? { ...m, role } : m)) },
      `Role updated for ${email}.`);
  }
  function remove(email: string) {
    save({ ...org!, members: org!.members.filter((m) => m.email !== email) }, `Removed ${email}; the seat is free again.`);
  }

  const pct = Math.min(100, Math.round((seatsUsed(org) / Math.max(1, org.seatLimit)) * 100));
  return (
    <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
      <section className="card p-5">
        <h2 className="text-lg font-bold">Organization &amp; team seats</h2>
        <p className="mt-1 text-sm text-muted">
          One subscription covers the whole firm. Members share the Bid Room, Compliance Vault and saved searches.
        </p>
        <div className="mt-4 flex flex-wrap items-end gap-2">
          <label className="min-w-56 flex-1">Organization name
            <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="e.g. Haidar Construction (Pvt) Ltd" />
          </label>
          <button type="button" className="btn" onClick={rename}>Save organization</button>
        </div>

        <div className="mt-5 rounded-2xl border border-line bg-slate-50 p-4">
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <b className="capitalize">{org.plan} plan</b>
            <span className="mono">{seatsUsed(org)} / {org.seatLimit} seats used · {seatsLeft(org)} left</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Seats used">
            <div className="h-full rounded-full bg-[#46516B] transition-all" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-xs text-muted">
            Starter {seatLimitForPlan("starter")} seat · Pro {seatLimitForPlan("pro")} seats · Enterprise {seatLimitForPlan("enterprise")} seats.{" "}
            <Link className="font-semibold text-[#46516B] underline" href="/pricing">Compare plans</Link>
          </p>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs uppercase tracking-wide text-muted">
              <th className="py-2 pr-3">Member</th><th className="py-2 pr-3">Role</th><th className="py-2 pr-3">Status</th><th className="py-2" /></tr></thead>
            <tbody>
              {org.members.map((m) => (
                <tr key={m.email} className="border-t border-line">
                  <td className="py-2.5 pr-3 font-medium">{m.email}</td>
                  <td className="py-2.5 pr-3">
                    {m.role === "owner" ? <span className="badge bg-emerald-50 text-emerald2">owner</span> : (
                      <select aria-label={`Role for ${m.email}`} value={m.role} onChange={(e) => changeRole(m.email, e.target.value as OrgRole)} className="!w-auto !py-1 text-xs">
                        {ROLES.map((r) => <option key={r} value={r}>{r.replace("_", " ")}</option>)}
                      </select>)}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className={`badge ${m.status === "active" ? "bg-emerald-50 text-emerald2" : "bg-amber-50 text-amber2"}`}>{m.status}</span>
                  </td>
                  <td className="py-2.5 text-right">
                    <span className="flex justify-end gap-1.5">
                      {m.status === "invited" && m.inviteToken && (
                        <button type="button" className="btn-ghost !py-1 text-xs"
                          onClick={async () => { try { await navigator.clipboard.writeText(inviteLink(m.inviteToken!)); setMsg(`Invite link copied for ${m.email} — share it directly; it expires in ${INVITE_TTL_DAYS} days.`); } catch { setMsg(inviteLink(m.inviteToken!)); } }}>
                          Copy invite link</button>)}
                      {m.role !== "owner" && <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => remove(m.email)}>Remove</button>}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card h-fit p-5">
        <h3 className="font-bold">Invite a teammate</h3>
        <label className="mt-3 block">Email
          <input type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="estimator@yourfirm.pk" />
        </label>
        <label className="mt-3 block">Role
          <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value as OrgRole)}>
            {ROLES.map((r) => <option key={r} value={r}>{r.replace("_", " ")}</option>)}
          </select>
        </label>
        <button type="button" className="btn mt-4 w-full" disabled={!canInvite(org)} onClick={invite}>
          {canInvite(org) ? "Record invite" : "No seats left"}
        </button>
        <ul className="mt-4 space-y-1.5 text-xs leading-relaxed text-muted">
          <li><b className="text-ink">Admin</b> — manages members and settings.</li>
          <li><b className="text-ink">Member</b> — Bid Room, Vault, alerts.</li>
          <li><b className="text-ink">Billing</b> — subscription and invoices only.</li>
          <li><b className="text-ink">Content reviewer</b> — moderation queue (staff).</li>
        </ul>
        {msg && <p className="mt-4 rounded-xl bg-[#F0FAF6] p-3 text-sm" role="status">{msg}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <Link className="btn-ghost text-xs" href="/dashboard/bid-room">Shared Bid Room</Link>
          <Link className="btn-ghost text-xs" href="/dashboard/vault">Compliance Vault</Link>
        </div>
      </section>
    </div>
  );
}

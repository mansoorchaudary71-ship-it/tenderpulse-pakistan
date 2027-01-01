"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { apiPath } from "@/lib/match";
import { loadOrganization, storeOrganization } from "@/lib/organizations";
import { LanguageToggle } from "@/lib/i18n";

/** Invite acceptance (SRS §5): token link from the team admin.
 *  Preview: token matched against the browser organization.
 *  Live: POST /api/invites/accept verifies the hashed token server-side. */
function Invite() {
  const token = useSearchParams().get("token") || "";
  const { user, demo, loading, accessToken } = useAuth();
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ org: string; email: string; role: string } | null>(null);
  useEffect(() => {
    if (!demo || !token) return;
    const org = loadOrganization("");
    const m = org.members.find((x) => x.inviteToken === token && x.status === "invited");
    if (m) setPreview({ org: org.name, email: m.email, role: m.role });
  }, [demo, token]);
  async function accept() {
    setBusy(true); setMsg("");
    if (demo) {
      const org = loadOrganization("");
      const m = org.members.find((x) => x.inviteToken === token && x.status === "invited");
      if (!m) { setMsg("This invite link is not valid in this browser, or it was already used."); setBusy(false); return; }
      if (m.inviteExpiresAt && new Date(m.inviteExpiresAt) < new Date()) { setMsg("This invite link has expired — ask your team admin for a new one."); setBusy(false); return; }
      storeOrganization({ ...org, members: org.members.map((x) => x === m
        ? { ...x, status: "active" as const, inviteToken: undefined, inviteExpiresAt: undefined } : x) });
      setMsg(`Welcome to ${org.name}. Opening the shared Bid Room…`);
      setTimeout(() => router.push("/dashboard/bid-room"), 700);
      return;
    }
    const jwt = await accessToken();
    if (!jwt) { setMsg("Log in with the invited email first, then open this link again."); setBusy(false); return; }
    const res = await fetch(apiPath("/api/invites/accept"), {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${jwt}` },
      body: JSON.stringify({ token }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setMsg(data.error || "Invite could not be accepted."); return; }
    setMsg(`Welcome to ${data.organization || "the team"}. Opening the shared Bid Room…`);
    setTimeout(() => router.push("/dashboard/bid-room"), 700);
  }
  return (
    <main className="mx-auto max-w-md px-4 py-20">
      <div className="card p-6 text-center">
        <div className="mb-3 flex justify-end"><LanguageToggle /></div>
        <h1 className="text-xl font-bold">Team invitation</h1>
        {!token
          ? <p className="mt-2 text-sm text-muted">This page needs an invite link from your team admin.</p>
          : <>
            <p className="mt-2 text-sm text-muted">
              {preview
                ? <>You are invited to join <b>{preview.org}</b> as <b>{preview.role.replace("_", " ")}</b> ({preview.email}).</>
                : "Accept the invitation to join your firm workspace — shared Bid Room, Compliance Vault and saved searches."}
            </p>
            {!loading && !user && !demo && (
              <p className="mt-3 text-sm">First <Link className="font-bold text-[#087F65] underline"
                href={`/login?next=${encodeURIComponent(`/invite?token=${token}`)}`}>log in with the invited email</Link>, then return to this link.</p>)}
            <button type="button" className="btn mt-5 w-full" disabled={busy} onClick={accept}>
              {busy ? "Accepting…" : "Accept invitation"}
            </button>
          </>}
        {msg && <p className="mt-4 rounded-xl bg-[#F0FAF6] p-3 text-sm" role="status">{msg}</p>}
        <p className="mt-4 text-sm text-muted"><Link className="underline" href="/">TenderPulse Pakistan — homepage</Link></p>
      </div>
    </main>
  );
}
export default function Page() { return <Suspense><Invite /></Suspense>; }

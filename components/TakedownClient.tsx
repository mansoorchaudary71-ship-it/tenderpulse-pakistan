"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { getSupabase } from "@/lib/supabase/client";
import { demoGet, demoSet } from "@/lib/demo-store";
import { apiPath } from "@/lib/match";
import { takedownReasons, TAKEDOWN_KEY, newTakedownReference, takedownStatusLabel, takedownSlaNote, TAKEDOWN_SLA, type TakedownRequest } from "@/lib/takedown";

/* Takedown / correction request (SRS trust workflow): reviewed by an
   admin, never auto-removed. Signed-in requests go to
   `takedown_requests`; anonymous requests try the API and otherwise stay
   in this browser — the result message says exactly where it landed. */
export default function TakedownClient() {
  const { user, demo } = useAuth();
  const [form, setForm] = useState({
    requesterName: "", requesterEmail: "", organization: "", tenderRef: "",
    tenderTitle: "", tenderUrl: "", reason: takedownReasons[0], details: "", evidenceUrl: "",
  });
  const [declared, setDeclared] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [lookup, setLookup] = useState({ reference: "", email: "" });
  const [lookupResult, setLookupResult] = useState<TakedownRequest | null>(null);
  const [lookupMsg, setLookupMsg] = useState("");

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const tender = q.get("tender") || "", title = q.get("title") || "";
    if (tender || title) setForm((f) => ({ ...f, tenderRef: tender, tenderTitle: title }));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (honeypot) { setMsg("Thank you — your request is in the review queue."); return; }
    if (!declared) { setMsg("Please confirm the declaration so the team can act on your request."); return; }
    for (const [label, v] of [["Listing link", form.tenderUrl], ["Evidence link", form.evidenceUrl]] as const) {
      if (v && !/^https?:\/\//i.test(v.trim())) { setMsg(`${label} must start with http:// or https:// — or leave it blank.`); return; }
    }
    setBusy(true);
    const reference = newTakedownReference();
    const row: TakedownRequest = {
      id: `td-${Date.now()}`, reference, ...form, status: "received",
      adminNote: "", createdAt: new Date().toISOString(),
    };
    const queue = demoGet<TakedownRequest[]>(TAKEDOWN_KEY, []);
    demoSet(TAKEDOWN_KEY, [row, ...queue]);
    let text = `Saved in this browser with reference ${reference}. Sign in so the request reaches the review team database.`;
    if (!demo && user) {
      const { error } = await getSupabase()!.from("takedown_requests").insert({
        reference, requester_name: form.requesterName, requester_email: form.requesterEmail,
        organization: form.organization || null, tender_ref: form.tenderRef || null,
        tender_title: form.tenderTitle, tender_url: form.tenderUrl || null,
        reason: form.reason, details: form.details, evidence_url: form.evidenceUrl || null,
        submitted_by: user.id,
      });
      text = error
        ? `Saved in this browser (reference ${reference}); database submission failed: ${error.message}`
        : `Request received — reference ${reference}. An admin will review it against the official notice; the listing is not auto-removed.`;
    } else if (!demo) {
      const r = await fetch(apiPath("/api/takedown"), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, reference }),
      }).catch(() => null);
      if (r?.ok) {
        const data = await r.json().catch(() => null);
        if (data?.stored) text = `Request received — reference ${reference}. An admin will review it against the official notice; the listing is not auto-removed.`;
      }
    }
    setForm({ requesterName: "", requesterEmail: "", organization: "", tenderRef: "", tenderTitle: "", tenderUrl: "", reason: takedownReasons[0], details: "", evidenceUrl: "" });
    setDeclared(false); setMsg(text); setBusy(false);
  }

  async function checkStatus(e: React.FormEvent) {
    e.preventDefault();
    const reference = lookup.reference.trim().toUpperCase();
    const email = lookup.email.trim().toLowerCase();
    setLookupResult(null); setLookupMsg("");
    // Browser queue first (requests submitted from this browser).
    const local = demoGet<TakedownRequest[]>(TAKEDOWN_KEY, [])
      .find((r) => r.reference.toUpperCase() === reference && r.requesterEmail.toLowerCase() === email);
    if (local) { setLookupResult(local); return; }
    if (!demo && user) {
      const { data } = await getSupabase()!.from("takedown_requests")
        .select("reference,requester_email,tender_title,reason,status,admin_note,created_at")
        .eq("reference", reference).ilike("requester_email", email).maybeSingle();
      if (data) {
        setLookupResult({ id: reference, reference: data.reference, requesterName: "", requesterEmail: data.requester_email,
          organization: "", tenderRef: "", tenderTitle: data.tender_title, tenderUrl: "", reason: data.reason,
          details: "", evidenceUrl: "", status: data.status, adminNote: data.admin_note || "", createdAt: data.created_at });
        return;
      }
    }
    if (!demo) {
      const r = await fetch(apiPath(`/api/takedown?reference=${encodeURIComponent(reference)}&email=${encodeURIComponent(email)}`)).catch(() => null);
      const data = r?.ok ? await r.json().catch(() => null) : null;
      if (data?.found && data.request) {
        setLookupResult({ id: reference, reference: data.request.reference, requesterName: "", requesterEmail: email,
          organization: "", tenderRef: "", tenderTitle: data.request.tenderTitle, tenderUrl: "", reason: data.request.reason,
          details: "", evidenceUrl: "", status: data.request.status, adminNote: data.request.adminNote || "", createdAt: data.request.createdAt });
        return;
      }
    }
    setLookupMsg("No request matched that reference + email. Check both exactly as submitted — the reference looks like TP-TD-20270101-ABC12.");
  }

  const field = (label: string, key: keyof typeof form, props: Record<string, unknown> = {}) => (
    <div><label htmlFor={`td-${key}`}>{label}</label>
      <input id={`td-${key}`} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...props} /></div>
  );

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-extrabold tracking-tight">Report incorrect information / request takedown</h1>
      <p className="mt-2 text-muted">
        If a listing is incorrect, duplicated, expired, or affects your rights, tell us here.
        Every request is reviewed by an admin against the official notice — listings are never
        auto-removed, and you receive a reference code for follow-up. Our review targets:
        acknowledgement within <span className="mono">{TAKEDOWN_SLA.acknowledgeBusinessDays}</span> business days,
        decision within <span className="mono">{TAKEDOWN_SLA.decisionBusinessDays}</span> business days.
      </p>
      <form onSubmit={submit} className="card mt-5 space-y-3 p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          {field("Your name *", "requesterName", { required: true, autoComplete: "name" })}
          {field("Your email *", "requesterEmail", { required: true, type: "email", autoComplete: "email" })}
          {field("Organization / department", "organization")}
          {field("Tender ID / NIT number", "tenderRef", { placeholder: "e.g. TP-001" })}
        </div>
        {field("Tender title *", "tenderTitle", { required: true })}
        {field("Listing link", "tenderUrl", { inputMode: "url", placeholder: "https://…" })}
        <div><label htmlFor="td-reason">Reason *</label>
          <select id="td-reason" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })}>
            {takedownReasons.map((r) => <option key={r}>{r}</option>)}
          </select></div>
        <div><label htmlFor="td-details">What is wrong, and what should happen? *</label>
          <textarea id="td-details" rows={4} required minLength={10} value={form.details}
            onChange={(e) => setForm({ ...form, details: e.target.value })}
            placeholder="Describe the error or rights issue, with dates and the correct information if known." /></div>
        {field("Evidence link (official notice, corrigendum, rights proof)", "evidenceUrl", { inputMode: "url", placeholder: "https://…" })}
        <label className="flex items-start gap-2 text-sm font-semibold">
          <input type="checkbox" className="!w-auto mt-1" checked={declared} onChange={(e) => setDeclared(e.target.checked)} />
          I confirm this request is accurate to the best of my knowledge and I can be contacted about it.
        </label>
        <input aria-hidden="true" tabIndex={-1} autoComplete="off" className="hidden" value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)} placeholder="Leave this field empty" />
        {msg && <p className="text-sm font-semibold text-emerald2" role="status">{msg}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn" disabled={busy}>{busy ? "Submitting…" : "Submit for review"}</button>
          {!user && <Link className="text-sm font-semibold text-[#46516B] underline" href="/login">Sign in first so it reaches the team</Link>}
        </div>
        <p className="text-xs text-muted">Never send a bank PIN, password or one-time code — we will never ask for them.</p>
      </form>
      <form onSubmit={checkStatus} className="card mt-5 space-y-3 p-5" aria-label="Check takedown request status">
        <h2 className="font-bold text-lg">Check your request status</h2>
        <p className="text-sm text-muted">Enter the reference code and the same email you submitted with. Both must match — status is never shown on reference alone.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label htmlFor="td-lookup-ref">Reference code *</label>
            <input id="td-lookup-ref" required placeholder="TP-TD-20270101-ABC12" value={lookup.reference}
              onChange={(e) => setLookup({ ...lookup, reference: e.target.value })} /></div>
          <div><label htmlFor="td-lookup-email">Your email *</label>
            <input id="td-lookup-email" required type="email" value={lookup.email}
              onChange={(e) => setLookup({ ...lookup, email: e.target.value })} /></div>
        </div>
        <button className="btn-ghost">Check status</button>
        {lookupMsg && <p className="text-sm font-semibold text-crimson" role="status">{lookupMsg}</p>}
        {lookupResult && (
          <div className="rounded-card border border-line bg-slate-50 p-4 text-sm space-y-1" role="status">
            <p><span className="mono font-bold">{lookupResult.reference}</span> · <b>{takedownStatusLabel[lookupResult.status]}</b></p>
            <p>{lookupResult.tenderTitle} · {lookupResult.reason}</p>
            <p className="text-muted">{takedownSlaNote(lookupResult.createdAt, lookupResult.status)}</p>
            {lookupResult.adminNote && <p>Reviewer note: {lookupResult.adminNote}</p>}
          </div>
        )}
      </form>
    </div>
  );
}

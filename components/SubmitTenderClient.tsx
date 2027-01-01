"use client";
import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { getSupabase } from "@/lib/supabase/client";
import { demoGet, demoSet } from "@/lib/demo-store";

/* Public manual tender entry (SRS §9): anyone can submit a tender lead;
   it lands in the moderation queue and is published only after an admin
   verifies it against the official notice — never auto-published.
   Signed-in submissions go to `moderation_queue`; otherwise the lead is
   kept in this browser and the form says so plainly. */
export default function SubmitTenderClient() {
  const { user, demo } = useAuth();
  const [form, setForm] = useState({ title: "", department: "", province: "Punjab", district: "", closing: "", source: "", sourceUrl: "", note: "", contact: "" });
  const [honeypot, setHoneypot] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (honeypot) { setMsg("Thank you — your submission is in the review queue."); return; }
    if (form.sourceUrl && !/^https?:\/\//i.test(form.sourceUrl.trim())) {
      setMsg("Source link must start with http:// or https:// — or leave it blank and describe the notice in the note.");
      return;
    }
    setBusy(true);
    const item = {
      id: `mq-${Date.now()}`, title: form.title.trim(), department: form.department.trim(),
      province: form.province, closing: form.closing,
      source: form.source.trim() || "Public submission",
      status: "pending",
      note: [form.district && `District: ${form.district}`, form.sourceUrl && `Link: ${form.sourceUrl.trim()}`,
        form.contact && `Contact: ${form.contact}`, form.note].filter(Boolean).join(" · "),
    };
    const queue = demoGet<any[]>("tp-admin-queue", []);
    demoSet("tp-admin-queue", [item, ...queue]);
    let text = "Saved in this browser's review queue. Sign in so the lead reaches the moderation team database.";
    if (!demo && user) {
      const { error } = await getSupabase()!.from("moderation_queue").insert({
        title: item.title, department: item.department, province: item.province,
        closing_at: item.closing || null, source: item.source, note: item.note || null,
        submitted_by: user.id,
      });
      text = error
        ? `Saved in this browser; database submission failed: ${error.message}`
        : "Thank you — your tender lead is in the moderation queue. It is published only after verification against the official notice.";
    }
    setForm({ title: "", department: "", province: "Punjab", district: "", closing: "", source: "", sourceUrl: "", note: "", contact: "" });
    setMsg(text); setBusy(false);
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-extrabold tracking-tight">Submit a tender</h1>
      <p className="mt-2 text-muted">
        Saw a government tender we have not listed yet? Send the details — every submission goes to the
        moderation queue and is published only after verification against the official notice. Nothing is
        auto-published, and submitting is free.
      </p>
      <form onSubmit={submit} className="card mt-5 space-y-3 p-5">
        <div><label htmlFor="st-title">Tender title *</label>
          <input id="st-title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. Rehabilitation of rural road, Okara" /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label htmlFor="st-dept">Department / authority *</label>
            <input id="st-dept" required value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}
              placeholder="e.g. C&W Department" /></div>
          <div><label htmlFor="st-prov">Province</label>
            <select id="st-prov" value={form.province} onChange={(e) => setForm({ ...form, province: e.target.value })}>
              {["Punjab", "Sindh", "KPK", "Balochistan", "Islamabad", "Federal"].map((p) => <option key={p}>{p}</option>)}
            </select></div>
          <div><label htmlFor="st-district">District</label>
            <input id="st-district" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} /></div>
          <div><label htmlFor="st-closing">Closing date</label>
            <input id="st-closing" type="date" value={form.closing} onChange={(e) => setForm({ ...form, closing: e.target.value })} /></div>
          <div><label htmlFor="st-source">Where did you see it?</label>
            <input id="st-source" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}
              placeholder="e.g. Punjab PPRA, Jang, EPADS" /></div>
          <div><label htmlFor="st-url">Official notice link</label>
            <input id="st-url" inputMode="url" value={form.sourceUrl} onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })}
              placeholder="https://…" /></div>
        </div>
        <div><label htmlFor="st-note">Anything else (NIT number, estimated cost, PEC category…)</label>
          <textarea id="st-note" rows={3} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
        <div><label htmlFor="st-contact">Your WhatsApp / email (optional, for verification questions)</label>
          <input id="st-contact" value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} /></div>
        <input aria-hidden="true" tabIndex={-1} autoComplete="off" className="hidden" value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)} placeholder="Leave this field empty" />
        {msg && <p className="text-sm font-semibold text-emerald2" role="status">{msg}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn" disabled={busy}>{busy ? "Submitting…" : "Submit for review"}</button>
          {!user && <Link className="text-sm font-semibold text-[#087F65] underline" href="/login">Sign in first so it reaches the team</Link>}
        </div>
        <p className="text-xs text-muted">Never send a bank PIN, password or one-time code — we will never ask for them.</p>
      </form>
    </div>
  );
}

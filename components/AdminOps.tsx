"use client";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { getSupabase } from "@/lib/supabase/client";
import { demoGet, demoSet } from "@/lib/demo-store";
import { exportCsv } from "@/lib/exports";

/* Admin operations (SRS §9): source registry, moderation queue with manual
   tender entry, coupons. Browser store in demo; Supabase tables
   source_registry / moderation_queue / coupons when signed in as admin.
   No source is enabled or scraped from here — registry is configuration only,
   verified URLs + publisher terms stay an owner decision. */
type Source = { id: string; name: string; kind: string; url: string; enabled: boolean; note: string };
type QueueItem = { id: string; title: string; department: string; province: string; closing: string; source: string; status: string; note: string };
type Coupon = { id: string; code: string; percentOff: number; active: boolean; note: string };

const seedSources: Source[] = [
  { id: "src-punjab-ppra", name: "Punjab PPRA", kind: "Portal", url: "", enabled: false, note: "Verify official URL + terms before enabling." },
  { id: "src-federal-ppra", name: "Federal PPRA", kind: "Portal", url: "", enabled: false, note: "Verify official URL + terms before enabling." },
  { id: "src-epads", name: "EPADS", kind: "Portal", url: "", enabled: false, note: "Verify official URL + terms before enabling." },
  { id: "src-newspapers", name: "Newspapers (Jang/Dawn/Nawaiwaqt/Express)", kind: "E-paper", url: "", enabled: false, note: "Publisher terms + attribution required." },
];

export default function AdminOps() {
  const { demo, user } = useAuth();
  const [sources, setSources] = useState<Source[]>(seedSources);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [msg, setMsg] = useState("");
  const [manual, setManual] = useState({ title: "", department: "", province: "Punjab", closing: "", source: "Manual entry", note: "" });
  const [coupon, setCoupon] = useState({ code: "", percentOff: 10 });

  useEffect(() => {
    setSources(demoGet<Source[]>("tp-admin-sources", seedSources));
    setQueue(demoGet<QueueItem[]>("tp-admin-queue", []));
    setCoupons(demoGet<Coupon[]>("tp-admin-coupons", []));
    if (!demo && user) {
      const sb = getSupabase(); if (!sb) return;
      sb.from("source_registry").select("id,name,kind,url,enabled,note").then(({ data }) => { if (data?.length) setSources(data as Source[]); });
      sb.from("moderation_queue").select("id,title,department,province,closing_at,source,status,note").order("created_at", { ascending: false })
        .then(({ data }) => { if (data?.length) setQueue(data.map((r: any) => ({ ...r, closing: r.closing_at || "" }))); });
      sb.from("coupons").select("id,code,percent_off,active,note").then(({ data }) => {
        if (data?.length) setCoupons(data.map((r: any) => ({ id: r.id, code: r.code, percentOff: r.percent_off, active: r.active, note: r.note || "" })));
      });
    }
  }, [demo, user]);

  const saveSources = (next: Source[]) => { setSources(next); demoSet("tp-admin-sources", next); };
  const saveQueue = (next: QueueItem[]) => { setQueue(next); demoSet("tp-admin-queue", next); };
  const saveCoupons = (next: Coupon[]) => { setCoupons(next); demoSet("tp-admin-coupons", next); };

  async function addManual(e: React.FormEvent) {
    e.preventDefault();
    const item: QueueItem = { id: `mq-${Date.now()}`, ...manual, status: "pending" };
    saveQueue([item, ...queue]);
    setManual({ title: "", department: "", province: "Punjab", closing: "", source: "Manual entry", note: "" });
    if (!demo && user) {
      const { error } = await getSupabase()!.from("moderation_queue").insert({
        title: item.title, department: item.department, province: item.province,
        closing_at: item.closing || null, source: item.source, note: item.note || null, submitted_by: user.id,
      });
      setMsg(error ? "Queued in this browser; database insert failed: " + error.message : "Manual tender queued for review.");
    } else setMsg("Manual tender queued for review (this browser). Publish stays an admin decision after verification.");
  }

  async function decide(item: QueueItem, status: "approved" | "rejected") {
    saveQueue(queue.map((q) => (q.id === item.id ? { ...q, status } : q)));
    if (!demo && user) await getSupabase()!.from("moderation_queue").update({ status, reviewed_by: user.id, reviewed_at: new Date().toISOString() }).eq("id", item.id);
    setMsg(status === "approved"
      ? "Approved in queue. Publishing to live tenders happens after source verification — nothing was auto-published."
      : "Rejected and kept in the queue record.");
  }

  async function addCoupon(e: React.FormEvent) {
    e.preventDefault();
    const code = coupon.code.trim().toUpperCase();
    if (!code || coupons.some((c) => c.code === code)) { setMsg("Coupon code is empty or already exists."); return; }
    const row: Coupon = { id: `cp-${Date.now()}`, code, percentOff: Math.min(90, Math.max(1, coupon.percentOff)), active: true, note: "" };
    saveCoupons([row, ...coupons]); setCoupon({ code: "", percentOff: 10 });
    if (!demo && user) {
      const { error } = await getSupabase()!.from("coupons").insert({ code: row.code, percent_off: row.percentOff, active: true });
      setMsg(error ? "Coupon saved in this browser; database insert failed: " + error.message : `Coupon ${code} created.`);
    } else setMsg(`Coupon ${code} saved in this browser. Checkout application activates with live payments.`);
  }

  return (
    <div className="space-y-4">
      {msg && <p className="text-sm font-semibold text-emerald2" role="status">{msg}</p>}

      <section className="card p-5">
        <h2 className="font-bold">Source registry</h2>
        <p className="mt-1 text-sm text-muted">Configuration only. A source is enabled after its official URL and terms are verified; nothing is scraped from this screen.</p>
        <div className="mt-3 space-y-2">
          {sources.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3">
              <div className="min-w-0 flex-1">
                <b className="text-sm">{s.name}</b> <span className="badge bg-slate-100 text-muted">{s.kind}</span>
                <span className={`badge ml-1 ${s.enabled ? "bg-emerald-50 text-emerald2" : "bg-amber-50 text-amber-700"}`}>{s.enabled ? "Enabled" : "Disabled"}</span>
                <p className="text-xs text-muted">{s.note}</p>
              </div>
              <input aria-label={`${s.name} verified URL`} className="max-w-64" placeholder="Verified official URL"
                value={s.url} onChange={(e) => saveSources(sources.map((x) => x.id === s.id ? { ...x, url: e.target.value } : x))} />
              <button type="button" className="btn-ghost !py-1 text-xs" disabled={!s.url.trim() && !s.enabled}
                onClick={() => saveSources(sources.map((x) => x.id === s.id ? { ...x, enabled: !x.enabled } : x))}>
                {s.enabled ? "Disable" : "Enable"}
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold">Moderation queue &amp; manual tender entry</h2>
          {queue.length > 0 && <button type="button" className="btn-ghost !py-1 text-xs"
            onClick={() => exportCsv("tenderpulse-moderation-queue", queue.map((q) => ({ Title: q.title, Department: q.department, Province: q.province, Closing: q.closing, Source: q.source, Status: q.status, Note: q.note })))}>Export CSV</button>}
        </div>
        <form onSubmit={addManual} className="mt-3 grid gap-2 sm:grid-cols-2">
          <input aria-label="Tender title" required placeholder="Tender title" value={manual.title} onChange={(e) => setManual({ ...manual, title: e.target.value })} />
          <input aria-label="Department" required placeholder="Department" value={manual.department} onChange={(e) => setManual({ ...manual, department: e.target.value })} />
          <select aria-label="Province" value={manual.province} onChange={(e) => setManual({ ...manual, province: e.target.value })}>
            {["Punjab", "Sindh", "KPK", "Balochistan", "Islamabad"].map((p) => <option key={p}>{p}</option>)}
          </select>
          <input aria-label="Closing date" type="date" value={manual.closing} onChange={(e) => setManual({ ...manual, closing: e.target.value })} />
          <input aria-label="Source" placeholder="Source" value={manual.source} onChange={(e) => setManual({ ...manual, source: e.target.value })} />
          <input aria-label="Review note" placeholder="Verification note" value={manual.note} onChange={(e) => setManual({ ...manual, note: e.target.value })} />
          <button className="btn sm:col-span-2">Add to review queue</button>
        </form>
        <div className="mt-3 space-y-2">
          {!queue.length && <p className="text-sm text-muted">Queue is empty. Manual entries and user-submitted leads will wait here for review.</p>}
          {queue.map((q) => (
            <article key={q.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3">
              <div className="min-w-0 flex-1">
                <b className="text-sm">{q.title}</b>
                <span className={`badge ml-2 ${q.status === "approved" ? "bg-emerald-50 text-emerald2" : q.status === "rejected" ? "bg-red-50 text-crimson" : "bg-amber-50 text-amber-700"}`}>{q.status}</span>
                <p className="text-xs text-muted">{q.department} · {q.province} · {q.source}{q.closing ? ` · closing ${q.closing}` : ""}{q.note ? ` · ${q.note}` : ""}</p>
              </div>
              {q.status === "pending" && <>
                <button type="button" className="btn !py-1 text-xs" onClick={() => decide(q, "approved")}>Approve</button>
                <button type="button" className="btn-ghost !py-1 text-xs !text-crimson" onClick={() => decide(q, "rejected")}>Reject</button>
              </>}
            </article>
          ))}
        </div>
      </section>

      <section className="card p-5">
        <h2 className="font-bold">Coupons</h2>
        <form onSubmit={addCoupon} className="mt-3 flex flex-wrap gap-2">
          <input aria-label="Coupon code" required placeholder="CODE e.g. LAUNCH20" className="max-w-52 uppercase"
            value={coupon.code} onChange={(e) => setCoupon({ ...coupon, code: e.target.value })} />
          <input aria-label="Percent off" type="number" min={1} max={90} className="max-w-28"
            value={coupon.percentOff} onChange={(e) => setCoupon({ ...coupon, percentOff: Number(e.target.value) })} />
          <button className="btn">Create coupon</button>
        </form>
        <div className="mt-3 space-y-2">
          {!coupons.length && <p className="text-sm text-muted">No coupons yet.</p>}
          {coupons.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3">
              <b className="mono text-sm">{c.code}</b>
              <span className="badge bg-emerald-50 text-emerald2">{c.percentOff}% off</span>
              <span className={`badge ${c.active ? "bg-emerald-50 text-emerald2" : "bg-slate-100 text-muted"}`}>{c.active ? "Active" : "Inactive"}</span>
              <button type="button" className="btn-ghost ml-auto !py-1 text-xs"
                onClick={() => saveCoupons(coupons.map((x) => x.id === c.id ? { ...x, active: !x.active } : x))}>
                {c.active ? "Deactivate" : "Activate"}
              </button>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">Coupon application at checkout activates with live payment verification; codes are never auto-applied to placeholder pricing.</p>
      </section>
    </div>
  );
}

"use client";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { getSupabase } from "@/lib/supabase/client";
import { demoGet, demoSet } from "@/lib/demo-store";
import { exportCsv } from "@/lib/exports";
import { tenders } from "@/lib/data";

/* Admin operations (SRS §9): source registry, moderation queue with manual
   tender entry, coupons. Browser store in demo; Supabase tables
   source_registry / moderation_queue / coupons when signed in as admin.
   No source is enabled or scraped from here — registry is configuration only,
   verified URLs + publisher terms stay an owner decision. */
type Source = { id: string; name: string; kind: string; url: string; enabled: boolean; note: string };
type QueueItem = { id: string; title: string; department: string; province: string; closing: string; source: string; status: string; note: string };
type Coupon = { id: string; code: string; percentOff: number; active: boolean; note: string };
type AgentControl = { agent: string; label: string; enabled: boolean; note: string };
type PlanConfig = { plan: string; name: string; monthly: number; annualMonthly: number; active: boolean };
type AgentLog = { agent: string; status: string; message: string; created_at: string };

const seedAgents: AgentControl[] = [
  { agent: "portal_scout", label: "Agent 1 · Portal Scout", enabled: true, note: "PPRA/EPADS listing fetch" },
  { agent: "epaper_cropper", label: "Agent 2 · E-Paper Cropper", enabled: true, note: "Newspaper page capture" },
  { agent: "civil_analyst", label: "Agent 3 · Civil Analyst", enabled: true, note: "Gemini extraction" },
  { agent: "client_concierge", label: "Agent 4 · Client Concierge", enabled: true, note: "Digest / alerts" },
];
/* Launch placeholder prices — owner confirms final pricing; admin edits here
   are configuration only until checkout reads plan_config on the Node deploy. */
const seedPlans: PlanConfig[] = [
  { plan: "starter", name: "Starter", monthly: 2999, annualMonthly: 2399, active: true },
  { plan: "pro", name: "Pro Contractor", monthly: 5999, annualMonthly: 4799, active: true },
  { plan: "enterprise", name: "Enterprise", monthly: 14999, annualMonthly: 11999, active: true },
];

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
  const [agents, setAgents] = useState<AgentControl[]>(seedAgents);
  const [plans, setPlans] = useState<PlanConfig[]>(seedPlans);
  const [agentLogs, setAgentLogs] = useState<AgentLog[]>([]);

  useEffect(() => {
    setSources(demoGet<Source[]>("tp-admin-sources", seedSources));
    setQueue(demoGet<QueueItem[]>("tp-admin-queue", []));
    setCoupons(demoGet<Coupon[]>("tp-admin-coupons", []));
    setAgents(demoGet<AgentControl[]>("tp-admin-agents", seedAgents));
    setPlans(demoGet<PlanConfig[]>("tp-admin-plans", seedPlans));
    if (!demo && user) {
      const sb = getSupabase(); if (!sb) return;
      sb.from("source_registry").select("id,name,kind,url,enabled,note").then(({ data }) => { if (data?.length) setSources(data as Source[]); });
      sb.from("moderation_queue").select("id,title,department,province,closing_at,source,status,note").order("created_at", { ascending: false })
        .then(({ data }) => { if (data?.length) setQueue(data.map((r: any) => ({ ...r, closing: r.closing_at || "" }))); });
      sb.from("coupons").select("id,code,percent_off,active,note").then(({ data }) => {
        if (data?.length) setCoupons(data.map((r: any) => ({ id: r.id, code: r.code, percentOff: r.percent_off, active: r.active, note: r.note || "" })));
      });
      sb.from("agent_controls").select("agent,enabled,note").then(({ data }) => {
        if (data?.length) setAgents(seedAgents.map((a) => {
          const row = data.find((r: any) => r.agent === a.agent);
          return row ? { ...a, enabled: !!row.enabled, note: row.note || a.note } : a;
        }));
      });
      sb.from("plan_config").select("plan,name,monthly,annual_monthly,active").then(({ data }) => {
        if (data?.length) setPlans(data.map((r: any) => ({ plan: r.plan, name: r.name, monthly: r.monthly, annualMonthly: r.annual_monthly, active: !!r.active })));
      });
      sb.from("agent_logs").select("agent,status,message,created_at").order("created_at", { ascending: false }).limit(8)
        .then(({ data }) => { if (data?.length) setAgentLogs(data as AgentLog[]); });
    }
  }, [demo, user]);

  const saveSources = (next: Source[]) => { setSources(next); demoSet("tp-admin-sources", next); };
  const saveQueue = (next: QueueItem[]) => { setQueue(next); demoSet("tp-admin-queue", next); };
  const saveCoupons = (next: Coupon[]) => { setCoupons(next); demoSet("tp-admin-coupons", next); };
  const saveAgents = (next: AgentControl[]) => { setAgents(next); demoSet("tp-admin-agents", next); };
  const savePlans = (next: PlanConfig[]) => { setPlans(next); demoSet("tp-admin-plans", next); };

  async function toggleAgent(a: AgentControl) {
    const next = agents.map((x) => x.agent === a.agent ? { ...x, enabled: !x.enabled } : x);
    saveAgents(next);
    const enabled = !a.enabled;
    if (!demo && user) {
      const { error } = await getSupabase()!.from("agent_controls")
        .upsert({ agent: a.agent, enabled, note: a.note, updated_by: user.id, updated_at: new Date().toISOString() }, { onConflict: "agent" });
      setMsg(error ? `Kill switch saved in this browser; database sync failed: ${error.message}`
        : `${a.label} ${enabled ? "enabled" : "STOPPED — next scheduled run will skip it"}.`);
    } else setMsg(`${a.label} ${enabled ? "enabled" : "stopped"} in this browser. Live runs read agent_controls once keys are connected.`);
  }

  async function savePlanConfig() {
    if (!demo && user) {
      const { error } = await getSupabase()!.from("plan_config").upsert(
        plans.map((pl) => ({ plan: pl.plan, name: pl.name, monthly: pl.monthly, annual_monthly: pl.annualMonthly, active: pl.active, updated_by: user.id, updated_at: new Date().toISOString() })),
        { onConflict: "plan" });
      setMsg(error ? `Plan config saved in this browser; database sync failed: ${error.message}` : "Plan / price configuration saved.");
    } else setMsg("Plan / price configuration saved in this browser. Checkout reads it on the Node deploy; prices stay launch placeholders until the owner confirms final pricing.");
  }

  /* Freshness & accuracy (SRS §9/§13): computed from the current tender set
     and queue — measured, never invented. Live agent runs appear from
     agent_logs once the workflow runs with keys. */
  const now = Date.now();
  const verified = tenders.filter((t) => t.verificationStatus === "verified").length;
  const withConfidence = tenders.filter((t) => typeof t.confidenceScore === "number");
  const avgConfidence = withConfidence.length
    ? Math.round(withConfidence.reduce((a, t) => a + (t.confidenceScore || 0), 0) / withConfidence.length) : null;
  const closing7 = tenders.filter((t) => { const d = (new Date(t.closing).getTime() - now) / 864e5; return d >= 0 && d <= 7; }).length;
  const stale = tenders.filter((t) => new Date(t.closing).getTime() < now).length;
  const queueBy = (st: string) => queue.filter((q) => q.status === st).length;
  const freshness: [string, string][] = [
    ["Tenders in set", String(tenders.length)],
    ["Verified", `${verified} (${tenders.length ? Math.round(verified / tenders.length * 100) : 0}%)`],
    ["Avg extraction confidence", avgConfidence === null ? "Not measured yet" : `${avgConfidence}%`],
    ["Closing within 7 days", String(closing7)],
    ["Past closing (stale)", String(stale)],
    ["Queue pending / approved / rejected", `${queueBy("pending")} / ${queueBy("approved")} / ${queueBy("rejected")}`],
    ["Sources enabled", `${sources.filter((x) => x.enabled).length} / ${sources.length}`],
    ["Agents enabled", `${agents.filter((x) => x.enabled).length} / ${agents.length}`],
    ["Last agent run", agentLogs[0] ? `${agentLogs[0].agent} · ${agentLogs[0].status} · ${agentLogs[0].created_at.slice(0, 16).replace("T", " ")}` : "No live runs recorded yet"],
  ];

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

      <section className="card p-5">
        <h2 className="font-bold">Freshness &amp; accuracy</h2>
        <p className="mt-1 text-sm text-muted">Measured from the current tender set, moderation queue and agent logs. Targets (§13) are judged only on live data — preview numbers are labelled by their source.</p>
        <dl className="mt-3 grid gap-2 sm:grid-cols-3">
          {freshness.map(([k, v]) => (
            <div key={k} className="rounded-xl border border-line p-3">
              <dt className="text-xs font-bold uppercase tracking-wide text-muted">{k}</dt>
              <dd className="mono mt-1 text-lg font-bold">{v}</dd>
            </div>
          ))}
        </dl>
        {agentLogs.length > 0 && (
          <ul className="mt-3 space-y-1 text-xs text-muted">
            {agentLogs.map((l, i) => <li key={i}><span className="mono">{l.created_at.slice(0, 16).replace("T", " ")}</span> · {l.agent} · {l.status} · {l.message}</li>)}
          </ul>
        )}
      </section>

      <section className="card p-5">
        <h2 className="font-bold">Agent kill switches</h2>
        <p className="mt-1 text-sm text-muted">Stopping an agent makes its next scheduled run skip cleanly and log the stop. Env override: <span className="mono">AGENT_KILL_&lt;NAME&gt;=1</span>.</p>
        <div className="mt-3 space-y-2">
          {agents.map((a) => (
            <div key={a.agent} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3">
              <div className="min-w-0 flex-1">
                <b className="text-sm">{a.label}</b>
                <span className={`badge ml-2 ${a.enabled ? "bg-emerald-50 text-emerald2" : "bg-red-50 text-crimson"}`}>{a.enabled ? "Running" : "Stopped"}</span>
                <p className="text-xs text-muted">{a.note}</p>
              </div>
              <button type="button" className={a.enabled ? "btn-ghost !py-1 text-xs !text-crimson" : "btn !py-1 text-xs"}
                onClick={() => toggleAgent(a)}>{a.enabled ? "Stop agent" : "Enable agent"}</button>
            </div>
          ))}
        </div>
      </section>

      <section className="card p-5">
        <h2 className="font-bold">Plan &amp; price configuration</h2>
        <p className="mt-1 text-sm text-muted">Launch placeholder prices until the owner confirms final pricing. Saved configuration is read by checkout on the Node deploy.</p>
        <div className="mt-3 space-y-2">
          {plans.map((pl) => (
            <div key={pl.plan} className="flex flex-wrap items-end gap-2 rounded-xl border border-line p-3">
              <b className="min-w-36 text-sm">{pl.name}</b>
              <label className="text-xs font-semibold">Monthly PKR
                <input aria-label={`${pl.name} monthly price`} type="number" min={0} className="mt-1 !w-32" value={pl.monthly}
                  onChange={(e) => savePlans(plans.map((x) => x.plan === pl.plan ? { ...x, monthly: Number(e.target.value) } : x))} /></label>
              <label className="text-xs font-semibold">Annual /mo PKR
                <input aria-label={`${pl.name} annual monthly price`} type="number" min={0} className="mt-1 !w-32" value={pl.annualMonthly}
                  onChange={(e) => savePlans(plans.map((x) => x.plan === pl.plan ? { ...x, annualMonthly: Number(e.target.value) } : x))} /></label>
              <label className="flex items-center gap-1.5 pb-2 text-xs font-semibold">
                <input type="checkbox" className="!w-auto" checked={pl.active}
                  onChange={() => savePlans(plans.map((x) => x.plan === pl.plan ? { ...x, active: !x.active } : x))} /> Active
              </label>
            </div>
          ))}
        </div>
        <button type="button" className="btn mt-3" onClick={savePlanConfig}>Save plan configuration</button>
      </section>
    </div>
  );
}

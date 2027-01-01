"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { getSupabase } from "@/lib/supabase/client";
import { tenders, departmentIntelligence } from "@/lib/data";
import { loadTracked, storeTracked, type TrackedOrg } from "@/lib/tracking";
import { DemoBanner, EmptyState } from "@/components/States";
import { syncTrackedAlerts } from "@/lib/notifications";

/* Organization tracking (SRS §4): follow departments / buyer organizations.
   Counts come from the current tender set — nothing invented. Alert delivery
   (email/WhatsApp) activates with Resend/WhatsApp; the preference is stored now. */
export default function TrackingClient() {
  const { user, demo } = useAuth();
  const [tracked, setTracked] = useState<TrackedOrg[]>([]);
  const [name, setName] = useState("");
  const [province, setProvince] = useState("Punjab");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    setTracked(loadTracked());
    syncTrackedAlerts({ demo, userId: user?.id }).catch(() => {});
    if (!demo && user) {
      getSupabase()?.from("tracked_organizations")
        .select("id,name,kind,province,alerts,created_at").order("created_at", { ascending: false })
        .then(({ data }) => {
          if (data?.length) setTracked(data.map((r: any) => ({
            id: r.id, name: r.name, kind: r.kind || "organization",
            province: r.province || "", alerts: !!r.alerts, createdAt: r.created_at,
          })));
        });
    }
  }, [demo, user]);

  const persist = (next: TrackedOrg[]) => { setTracked(next); storeTracked(next); };
  const isTracked = (n: string) => tracked.some((t) => t.name.toLowerCase() === n.toLowerCase());
  const tendersOf = (n: string) => tenders.filter((t) => t.department.toLowerCase() === n.toLowerCase());

  async function follow(n: string, kind: TrackedOrg["kind"], prov: string) {
    const clean = n.trim();
    if (!clean || isTracked(clean)) { setMsg("Already tracking that organization."); return; }
    const row: TrackedOrg = { id: `trk-${Date.now()}`, name: clean, kind, province: prov, alerts: true, createdAt: new Date().toISOString() };
    persist([row, ...tracked]); setName("");
    syncTrackedAlerts({ demo, userId: user?.id }).catch(() => {});
    if (!demo && user) {
      const { error } = await getSupabase()!.from("tracked_organizations")
        .insert({ user_id: user.id, name: clean, kind, province: prov || null, alerts: true });
      setMsg(error ? `Tracking in this browser; database sync failed: ${error.message}` : `Now tracking ${clean}.`);
    } else setMsg(`Now tracking ${clean} in this browser.`);
  }
  async function unfollow(t: TrackedOrg) {
    persist(tracked.filter((x) => x.id !== t.id));
    if (!demo && user) await getSupabase()!.from("tracked_organizations").delete().eq("user_id", user.id).eq("name", t.name);
    setMsg(`Stopped tracking ${t.name}.`);
  }
  async function toggleAlerts(t: TrackedOrg) {
    persist(tracked.map((x) => x.id === t.id ? { ...x, alerts: !x.alerts } : x));
    if (!demo && user) await getSupabase()!.from("tracked_organizations").update({ alerts: !t.alerts }).eq("user_id", user.id).eq("name", t.name);
  }

  const trackedTenders = useMemo(
    () => tenders.filter((t) => tracked.some((x) => x.name.toLowerCase() === t.department.toLowerCase()))
      .sort((a, b) => a.closing.localeCompare(b.closing)),
    [tracked],
  );

  return (
    <div className="space-y-4">
      {demo && <DemoBanner text="Tracked organizations are stored in this browser. They sync to your account once Supabase keys are connected; new tenders from tracked organizations appear in Notifications; email/WhatsApp delivery activates with Resend/WhatsApp setup." />}
      {msg && <p className="text-sm font-semibold text-emerald2" role="status">{msg}</p>}

      <section className="card p-5">
        <h2 className="font-bold">Departments in current tenders</h2>
        <p className="mt-1 text-sm text-muted">Follow a department and its tenders collect below. Counts are from the current tender set.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {departmentIntelligence.map((d) => (
            <div key={d.department} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3">
              <div className="min-w-0 flex-1">
                <b className="text-sm">{d.department}</b>
                <p className="text-xs text-muted"><span className="mono">{d.count}</span> tender{d.count === 1 ? "" : "s"} · {d.provinces.join(", ")}</p>
              </div>
              {isTracked(d.department)
                ? <span className="badge bg-emerald-50 text-emerald2">Tracking</span>
                : <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => follow(d.department, "department", d.provinces[0] || "")}>Follow</button>}
            </div>
          ))}
        </div>
        <form className="mt-4 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); follow(name, "organization", province); }}>
          <input aria-label="Organization name" required placeholder="Track another organization / authority" className="min-w-56 flex-1"
            value={name} onChange={(e) => setName(e.target.value)} />
          <select aria-label="Province" className="!w-auto" value={province} onChange={(e) => setProvince(e.target.value)}>
            {["Punjab", "Sindh", "KPK", "Balochistan", "Islamabad", "Federal"].map((p) => <option key={p}>{p}</option>)}
          </select>
          <button className="btn">Track organization</button>
        </form>
      </section>

      <section className="card p-5">
        <h2 className="font-bold">Tracking <span className="mono text-muted">({tracked.length})</span></h2>
        {!tracked.length
          ? <EmptyState title="Nothing tracked yet" text="Follow a department above — its new tenders, closing dates and corrigendums will collect here." />
          : <div className="mt-3 space-y-2">{tracked.map((t) => (
              <article key={t.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3">
                <div className="min-w-0 flex-1">
                  <b className="text-sm">{t.name}</b>
                  <span className="badge ml-2 bg-slate-100 text-muted">{t.kind}</span>
                  <p className="text-xs text-muted">{t.province} · <span className="mono">{tendersOf(t.name).length}</span> current tender{tendersOf(t.name).length === 1 ? "" : "s"}</p>
                </div>
                <label className="flex items-center gap-1.5 text-xs font-semibold">
                  <input type="checkbox" className="!w-auto" checked={t.alerts} onChange={() => toggleAlerts(t)} /> Alerts
                </label>
                <button type="button" className="btn-ghost !py-1 text-xs !text-crimson" onClick={() => unfollow(t)}>Unfollow</button>
              </article>
            ))}</div>}
      </section>

      <section className="card p-5">
        <h2 className="font-bold">Tenders from tracked organizations <span className="mono text-muted">({trackedTenders.length})</span></h2>
        {!trackedTenders.length
          ? <p className="mt-2 text-sm text-muted">No current tenders from tracked organizations. New verified listings will appear here first.</p>
          : <div className="mt-3 space-y-2">{trackedTenders.map((t) => (
              <article key={t.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3">
                <div className="min-w-0 flex-1">
                  <b className="text-sm">{t.title.replace(/ \(preview listing\)$/, "")}</b>
                  <p className="text-xs text-muted">{t.department} · {t.district}, {t.province} · closing <span className="mono">{t.closing.slice(0, 10)}</span> · {t.status}</p>
                </div>
                <Link className="btn-ghost !py-1 text-xs" href="/#all-tenders">View in All Tenders</Link>
              </article>
            ))}</div>}
      </section>
    </div>
  );
}

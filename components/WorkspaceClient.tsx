"use client";
import {statusClass} from "@/components/Intelligence";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { getSupabase } from "@/lib/supabase/client";
import { demoGet, demoSet } from "@/lib/demo-store";
import { DemoBanner, EmptyState, LoadingState } from "@/components/States";
import { track } from "@/lib/analytics";
import { brand } from "@/config/brand";
import { HoldToConfirm } from "@/components/Transitions";
import { syncAllAlerts } from "@/lib/notifications";
import { loadDigestReminder, storeDigestReminder, pktDate } from "@/lib/digest";

const PEC = ["C-A", "C-B", "C-1", "C-2", "C-3", "C-4", "C-5", "C-6"];
const CODES = ["CE01", "CE02", "CE09", "CE10", "EE04", "ME06"];
const DISTRICTS = ["Lahore", "Karachi", "Islamabad", "Rawalpindi", "Faisalabad", "Multan", "Peshawar", "Quetta", "Okara", "Gujranwala"];

function Chips({ options, value, set }: { options: string[]; value: string[]; set: (v: string[]) => void }) {
  return <div className="flex flex-wrap gap-2">{options.map(o => {
    const on = value.includes(o);
    return <button key={o} type="button" aria-pressed={on}
      className={`badge !py-1.5 !px-3 ${on ? "bg-emerald2 text-white" : "bg-white"}`}
      onClick={() => set(on ? value.filter(x => x !== o) : [...value, o])}>{o}</button>;
  })}</div>;
}

/* ---------------- Onboarding ---------------- */
export function OnboardingClient() {
  const { user, demo } = useAuth();
  const [step, setStep] = useState(0);
  const [company, setCompany] = useState(""); const [pec, setPec] = useState("C-4");
  const [codes, setCodes] = useState<string[]>([]); const [districts, setDistricts] = useState<string[]>([]);
  const [whatsapp, setWhatsapp] = useState(""); const [msg, setMsg] = useState("");
  useEffect(() => { const s = demoGet<any>("tp-profile", null); if (s) { setCompany(s.company || ""); setPec(s.pec || "C-4"); setCodes(s.codes || []); setDistricts(s.districts || []); setWhatsapp(s.whatsapp || ""); } }, []);
  async function finish() {
    const profile = { company, pec, codes, districts, whatsapp, onboarded: true };
    demoSet("tp-profile", profile);
    if (!demo && user) {
      const sb = getSupabase();
      await sb?.from("profiles").upsert({ id: user.id, email: user.email, company, pec_category: pec, phone: whatsapp, onboarded: true });
      await sb?.from("alert_preferences").upsert({ user_id: user.id, whatsapp, districts, pec_codes: codes });
    }
    track("onboarding_complete", { pec });
    setMsg(demo ? "Onboarding saved in this browser. Alerts will match your PEC codes and districts." : "Onboarding complete — alerts will match your profile.");
  }
  const steps = ["Firm", "PEC profile", "Districts & alerts"];
  return <div className="max-w-2xl">
    {demo && <DemoBanner text="Onboarding is saved in this browser only. Your profile will move to the database once Supabase keys are connected." />}
    <ol className="flex gap-2 mb-4" aria-label="Onboarding progress">{steps.map((s, i) =>
      <li key={s} aria-current={step === i ? "step" : undefined} className={`badge !py-1.5 !px-3 ${step >= i ? "bg-emerald2 text-white" : "bg-white"}`}>{i + 1}. {s}</li>)}</ol>
    <div className="card p-6 space-y-4">
      {step === 0 && <><h2 className="font-bold text-lg">Your firm</h2>
        <div><label htmlFor="co">Company / firm name</label><input id="co" value={company} onChange={e => setCompany(e.target.value)} placeholder="ABC Construction (Pvt) Ltd" /></div>
        <div><label htmlFor="wa">WhatsApp number (for alerts)</label><input id="wa" value={whatsapp} onChange={e => setWhatsapp(e.target.value)} placeholder="+923001234567" inputMode="tel" /></div></>}
      {step === 1 && <><h2 className="font-bold text-lg">PEC category and specialization</h2>
        <div><label htmlFor="pec">PEC category</label><select id="pec" value={pec} onChange={e => setPec(e.target.value)}>{PEC.map(p => <option key={p}>{p}</option>)}</select></div>
        <div><label>Specialization codes</label><Chips options={CODES} value={codes} set={setCodes} /></div>
        <p className="text-xs text-muted">Verify financial limits against current PEC rules — no limit has been invented here.</p></>}
      {step === 2 && <><h2 className="font-bold text-lg">Target districts</h2>
        <Chips options={DISTRICTS} value={districts} set={setDistricts} />
        <p className="text-sm text-muted">Daily digest at 12:00 PM PKT. Closing-soon and corrigendum alerts will cover these districts.</p></>}
      {msg && <p className="text-sm font-semibold text-emerald2" role="status">{msg} <Link className="underline" href="/dashboard">Open dashboard</Link></p>}
      <div className="flex gap-2">
        {step > 0 && <button className="btn-ghost" onClick={() => setStep(step - 1)}>Back</button>}
        {step < 2 ? <button className="btn" onClick={() => setStep(step + 1)}>Next</button>
          : <button className="btn" onClick={finish}>Finish onboarding</button>}
        <Link className="btn-ghost" href="/dashboard">Skip</Link>
      </div>
    </div>
  </div>;
}

/* ---------------- Settings / profile ---------------- */
export function SettingsClient() {
  const { user, demo, signOut } = useAuth();
  const [company, setCompany] = useState(""); const [phone, setPhone] = useState("");
  const [pec, setPec] = useState("C-4"); const [msg, setMsg] = useState("");
  const [emailDigest, setEmailDigest] = useState(true); const [waAlerts, setWaAlerts] = useState(true);
  useEffect(() => {
    const s = demoGet<any>("tp-profile", {}); setCompany(s.company || ""); setPhone(s.whatsapp || ""); setPec(s.pec || "C-4");
    const n = demoGet<any>("tp-notif-prefs", {}); setEmailDigest(n.emailDigest !== false); setWaAlerts(n.waAlerts !== false);
    if (!demo && user) getSupabase()?.from("profiles").select("company,phone,pec_category").eq("id", user.id).maybeSingle()
      .then(({ data }) => { if (data) { setCompany(data.company || ""); setPhone(data.phone || ""); setPec(data.pec_category || "C-4"); } });
  }, [demo, user]);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    demoSet("tp-profile", { ...demoGet<any>("tp-profile", {}), company, whatsapp: phone, pec });
    demoSet("tp-notif-prefs", { emailDigest, waAlerts });
    if (!demo && user) {
      const { error } = await getSupabase()!.from("profiles").upsert({ id: user.id, email: user.email, company, phone, pec_category: pec });
      setMsg(error ? error.message : "Profile saved.");
    } else setMsg("Settings saved in this browser.");
    track("settings_save");
  }
  async function changePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (demo) { setMsg("Password changes will take effect once Supabase keys are connected."); return; }
    const pw = String(new FormData(e.currentTarget).get("password") || "");
    const { error } = await getSupabase()!.auth.updateUser({ password: pw });
    setMsg(error ? error.message : "Password changed.");
  }
  return <div className="max-w-2xl space-y-4">
    {demo && <DemoBanner text="Settings are saved in this browser only." />}
    <form onSubmit={save} className="card p-6 space-y-4">
      <h2 className="font-bold text-lg">Profile</h2>
      <div><label>Email</label><input value={user?.email || ""} disabled aria-readonly="true" /></div>
      <div><label htmlFor="co2">Company</label><input id="co2" value={company} onChange={e => setCompany(e.target.value)} /></div>
      <div><label htmlFor="ph">Phone / WhatsApp</label><input id="ph" value={phone} onChange={e => setPhone(e.target.value)} inputMode="tel" /></div>
      <div><label htmlFor="pec2">PEC category</label><select id="pec2" value={pec} onChange={e => setPec(e.target.value)}>{PEC.map(p => <option key={p}>{p}</option>)}</select></div>
      <fieldset className="tp-group-list tp-settings-list !p-1.5"><legend className="font-semibold text-sm px-2 pt-1">Notifications</legend>
        <label className="tp-group-row !flex gap-2 items-center"><input type="checkbox" className="!w-auto" checked={emailDigest} onChange={e => setEmailDigest(e.target.checked)} /> Daily email digest (12:00 PM PKT)</label>
        <label className="tp-group-row !flex gap-2 items-center"><input type="checkbox" className="!w-auto" checked={waAlerts} onChange={e => setWaAlerts(e.target.checked)} /> WhatsApp closing-soon alerts</label>
      </fieldset>
      {msg && <p className="text-sm font-semibold text-emerald2" role="status">{msg}</p>}
      <button className="btn">Save settings</button>
    </form>
    <form onSubmit={changePassword} className="card p-6 space-y-3">
      <h2 className="font-bold">Password change</h2>
      <div><label htmlFor="pw">New password (min 8)</label><input id="pw" name="password" type="password" required minLength={8} autoComplete="new-password" /></div>
      <button className="btn-ghost">Change password</button>
    </form>
    <div className="card p-6">
      <h2 className="font-bold text-crimson">Account</h2>
      <p className="text-sm text-muted mt-1">To delete your account, create a support ticket or message us on WhatsApp — data is deleted after owner verification.</p>
      <div className="flex gap-2 mt-3"><button className="btn-ghost" onClick={signOut}>Logout</button>
        <Link className="btn-ghost" href="/dashboard/support">Support ticket</Link></div>
    </div>
  </div>;
}

/* ---------------- Subscription ---------------- */
export function SubscriptionClient() {
  const { subscription, demo, refreshSubscription } = useAuth();
  const [msg, setMsg] = useState("");
  const end = subscription?.trial_ends_at || subscription?.current_period_end;
  const days = end ? Math.max(0, Math.ceil((new Date(end).getTime() - Date.now()) / 864e5)) : null;
  async function cancel() {
    if (demo) { demoSet("tp-demo-subscription", { ...subscription, status: "cancelled" }); await refreshSubscription(); setMsg("Subscription marked cancelled (browser only)."); return; }
    const sb = getSupabase(); const { data } = await sb!.auth.getUser();
    if (data.user) await sb!.from("subscriptions").update({ status: "cancelled" }).eq("user_id", data.user.id).eq("status", "active");
    await refreshSubscription(); setMsg("Subscription cancelled. Access continues until the period ends.");
  }
  if (!subscription) return <EmptyState title="No subscription yet" text="Start your 7-day free trial or choose a plan." href="/pricing" cta="View plans" />;
  return <div className="max-w-2xl space-y-4">
    {demo && <DemoBanner text="This subscription record is stored in this browser." />}
    <div className="card p-6">
      <p className="text-sm text-muted">Current plan</p>
      <h2 className="text-2xl font-bold capitalize">{subscription.plan} <span className="badge bg-emerald-50 text-emerald2">{subscription.status}</span></h2>
      {end && <p className="text-sm mt-2">{subscription.status === "trialing" ? "Trial ends" : "Period ends"}: <b className="mono">{new Date(end).toLocaleDateString("en-PK")}</b> (<span className="tabular-data">{days}</span> days left)</p>}
      <div className="flex flex-wrap gap-2 mt-5">
        <Link className="btn" href="/pricing">Upgrade / renew</Link>
        <Link className="btn-ghost" href="/dashboard/invoices">Invoices &amp; receipts</Link>
        {subscription.status !== "cancelled" && <HoldToConfirm label="Hold to cancel subscription" holdLabel="Keep holding to cancel…" className="btn-ghost !text-crimson" onConfirm={cancel} />}
      </div>
      {msg && <p className="text-sm font-semibold text-emerald2 mt-3" role="status">{msg}</p>}
    </div>
    <p className="text-xs text-muted">Payment is manual via Raast/JazzCash/EasyPaisa/bank; an admin verifies the receipt and activates 30 days. Prices are launch placeholders.</p>
  </div>;
}

/* ---------------- Invoices / receipts ---------------- */
type Proof = { id: string; plan: string; method: string; reference?: string; amount?: number; status: string; created_at?: string };
export function InvoicesClient() {
  const { demo } = useAuth();
  const [rows, setRows] = useState<Proof[] | null>(null);
  useEffect(() => {
    if (demo) { setRows(demoGet<Proof[]>("tp-demo-proofs", [])); return; }
    getSupabase()?.from("payment_proofs").select("id,plan,method,reference,amount,status,created_at")
      .order("created_at", { ascending: false }).then(({ data }) => setRows(data || []));
  }, [demo]);
  function download(r: Proof) {
    const text = `${brand.name} — Payment Receipt\nID: ${r.id}\nPlan: ${r.plan}\nMethod: ${r.method}\nReference: ${r.reference || "-"}\nAmount: PKR ${r.amount || "-"}\nStatus: ${r.status}\n${demo ? "Browser record — not a live invoice\n" : ""}`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" })); a.download = `tenderpulse-receipt-${r.id}.txt`; a.click();
  }
  if (!rows) return <LoadingState />;
  if (!rows.length) return <EmptyState title="No invoices yet" text="Your invoice/receipt will appear here after you submit a payment receipt." href="/pricing" cta="Choose a plan" />;
  return <div>{demo && <DemoBanner text="These receipts are records stored in this browser." />}
    <div className="card p-5 overflow-x-auto"><table>
      <thead><tr><th>ID</th><th>Plan</th><th>Method</th><th>Reference</th><th>Amount</th><th>Status</th><th></th></tr></thead>
      <tbody>{rows.map(r => <tr key={r.id}><td className="mono">{r.id}</td><td>{r.plan}</td><td>{r.method}</td>
        <td className="mono">{r.reference || "—"}</td><td className="mono">{r.amount ? "PKR " + Number(r.amount).toLocaleString("en-PK") : "—"}</td>
        <td><span className={`badge ${statusClass(r.status)}`}>{r.status}</span></td>
        <td><button className="btn-ghost !py-1" onClick={() => download(r)}>Download</button></td></tr>)}</tbody>
    </table></div></div>;
}

/* ---------------- Notifications ---------------- */
type Notif = { id: string; title: string; body: string; read: boolean; created_at?: string; href?: string; kind?: string };
/* Prompt 07 unified notification centre: classify existing rows only */
function notifMeta(r: Notif) {
  const t = `${r.kind || ""} ${r.title} ${r.body}`.toLowerCase();
  const cat = /corrigendum|amend/.test(t) ? "Corrigendum"
    : /clos|deadline|due/.test(t) ? "Deadlines"
    : /match|saved.search|tracked|organization/.test(t) ? "Matched"
    : /payment|subscription|account|trial|invoice|digest/.test(t) ? "Account"
    : /new tender|announc/.test(t) ? "New tenders" : "Procurement";
  const sev = /critical|rejected|failed|expired/.test(t) ? "Critical"
    : /closing soon|urgent|48|today|tomorrow/.test(t) ? "Urgent"
    : /corrigendum|deadline|clos|payment|due/.test(t) ? "Warning" : "Info";
  return { cat, sev };
}
export function NotificationsClient() {
  const { demo, user } = useAuth();
  const [rows, setRows] = useState<Notif[] | null>(null);
  const [heldNote, setHeldNote] = useState("");
  const [snoozedDigest, setSnoozedDigest] = useState(false);
  const [filter, setFilter] = useState("All");
  useEffect(() => {
    syncAllAlerts({ demo, userId: user?.id })
      .then((r) => { if (r.held) setHeldNote(`${r.held} alert(s) held by your delivery settings (${r.heldReason}). They will appear after that window; urgent closing \u226448h alerts always come through.`); })
      .catch(() => {}).finally(() => {
    if (demo) {
      setRows(demoGet<Notif[]>("tp-notifications", [
        { id: "demo-1", title: "Closing soon", body: "Deadline is near \u2014 see details on the dashboard.", read: false },
        { id: "demo-2", title: "Corrigendum updated", body: "Closing date has been updated \u2014 check the details.", read: false },
      ])); return;
    }
    getSupabase()?.from("notifications").select("id,title,body,read,created_at,href,kind").order("created_at", { ascending: false }).limit(50)
      .then(({ data }) => setRows(data || []));
    });
  }, [demo, user]);
  const persist = (next: Notif[]) => { setRows(next); if (demo) demoSet("tp-notifications", next); };
  function markAll() {
    persist((rows || []).map(r => ({ ...r, read: true })));
    if (!demo) getSupabase()?.from("notifications").update({ read: true }).eq("read", false);
  }
  function markOne(id: string) {
    persist((rows || []).map(r => r.id === id ? { ...r, read: true } : r));
    if (!demo) getSupabase()?.from("notifications").update({ read: true }).eq("id", id);
  }
  if (!rows) return <LoadingState />;
  const seen = new Set<string>();
  const deduped = rows.filter(r => { const k = r.title + "|" + r.body; if (seen.has(k)) return false; seen.add(k); return true; });
  const unread = deduped.filter(r => !r.read).length;
  const filters = ["All", "Unread", "Deadlines", "Corrigendum", "New tenders", "Matched", "Account"];
  const shown = deduped.filter(r => filter === "All" ? true : filter === "Unread" ? !r.read : notifMeta(r).cat === filter);
  if (!deduped.length) return <div>{heldNote && <p className="card mb-3 p-4 text-sm font-semibold text-amber-700" role="status">{heldNote}</p>}
    <EmptyState title="No notifications yet" text="Saved-search matches, tracked-organization, corrigendum and payment alerts will appear here." href="/dashboard/alerts" cta="Alert preferences" /></div>;
  return <div>{demo && <DemoBanner text="Tracked-organization alerts appear here from the current tender set. Live ingestion alerts join once sources are connected." />}
    {heldNote && <p className="card mb-3 p-4 text-sm font-semibold text-amber-700" role="status">{heldNote}</p>}
    <div className="tp-notif-summary">
      <div><span>Total history</span><strong>{deduped.length}</strong></div>
      <div><span>Unread</span><strong>{unread}</strong></div>
      <div><span>Urgent / Critical</span><strong>{deduped.filter(r => ["Urgent","Critical"].includes(notifMeta(r).sev)).length}</strong></div>
      <div><span>Corrigendum</span><strong>{deduped.filter(r => notifMeta(r).cat === "Corrigendum").length}</strong></div>
    </div>
    <div className="tp-notif-filters" role="group" aria-label="Notification filters">
      {filters.map(f => <button key={f} type="button" aria-pressed={filter === f}
        className={filter === f ? "tp-notif-f on" : "tp-notif-f"} onClick={() => setFilter(f)}>{f}</button>)}
      <button className="btn-ghost ml-auto !py-1.5 text-xs" onClick={markAll}>Mark all as read</button>
      <Link className="btn-ghost !py-1.5 text-xs" href="/dashboard/alerts">Alert preferences</Link>
    </div>
    {!shown.length && <p className="card p-4 text-sm text-muted">No {filter.toLowerCase()} notifications in your history.</p>}
    <div className="space-y-2">{shown.map(r => { const m = notifMeta(r); return (
      <article key={r.id} className={`card tp-notif p-4 ${r.read ? "opacity-70" : ""}`}>
        <span className={`tp-sev tp-sev-${m.sev.toLowerCase()}`}>{m.sev}</span>
        <div className="min-w-0 flex-1">
          <h2 className="font-bold text-sm">{r.title} {!r.read && <span className="badge bg-emerald-50 text-emerald2">New</span>}
            <span className="tp-notif-cat">{m.cat}</span></h2>
          <p className="text-sm text-muted mt-1">{r.body}</p>
          {r.created_at && <p className="mono text-xs text-muted mt-1">{new Date(r.created_at).toLocaleString("en-PK")}</p>}
          <span className="flex flex-wrap items-center gap-3">
            {r.href && <a className="mt-1 inline-block py-1 text-xs font-bold text-[#46516B] underline" href={r.href}>Open \u2192</a>}
            {!r.read && <button type="button" className="btn-ghost mt-1 !py-1 text-xs" onClick={() => markOne(r.id)}>Mark read</button>}
            {r.kind === "digest_reminder" && (snoozedDigest
              ? <span className="mt-1 text-xs text-muted" role="status">Snoozed for today \u2014 reminder returns tomorrow.</span>
              : <button type="button" className="btn-ghost mt-1 !py-1 text-xs" onClick={() => {
                  storeDigestReminder({ ...loadDigestReminder(), snoozedPktDate: pktDate() });
                  setSnoozedDigest(true); markOne(r.id);
                }}>Snooze today</button>)}
          </span>
        </div>
      </article>); })}</div></div>;
}

/* ---------------- Support tickets ---------------- */
type Ticket = { id: string; subject: string; message: string; status: string; created_at?: string };
export function SupportClient() {
  const { user, demo } = useAuth();
  const [rows, setRows] = useState<Ticket[]>([]); const [msg, setMsg] = useState("");
  useEffect(() => {
    if (demo) { setRows(demoGet<Ticket[]>("tp-tickets", [])); return; }
    getSupabase()?.from("support_tickets").select("id,subject,message,status,created_at").order("created_at", { ascending: false })
      .then(({ data }) => setRows(data || []));
  }, [demo]);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const ticket = { subject: String(f.get("subject")), message: String(f.get("message")) };
    track("support_ticket");
    if (demo) {
      const next = [{ id: "T-" + Date.now(), ...ticket, status: "open" }, ...rows];
      setRows(next); demoSet("tp-tickets", next);
      setMsg("Ticket saved in this browser. For urgent help, message us on WhatsApp.");
    } else {
      const { error } = await getSupabase()!.from("support_tickets").insert({ user_id: user?.id, ...ticket });
      setMsg(error ? error.message : "Ticket submitted. You will receive a reply by email.");
      if (!error) setRows([{ id: "new", ...ticket, status: "open" }, ...rows]);
    }
    e.currentTarget.reset();
  }
  return <div className="grid lg:grid-cols-2 gap-4 items-start">
    <form onSubmit={submit} className="card p-6 space-y-3">
      <h2 className="font-bold text-lg">Support ticket</h2>
      {demo && <p className="text-sm bg-amber-50 border border-amber-200 rounded-md p-3">Urgent support is available on WhatsApp: <a className="font-bold text-emerald2" href={brand.whatsapp} target="_blank" rel="noopener noreferrer">{brand.phone}</a></p>}
      <div><label htmlFor="subj">Subject</label><input id="subj" name="subject" required minLength={3} /></div>
      <div><label htmlFor="tmsg">Message</label><textarea id="tmsg" name="message" required minLength={10} rows={5} /></div>
      {msg && <p className="text-sm font-semibold text-emerald2" role="status">{msg}</p>}
      <button className="btn">Submit ticket</button>
    </form>
    <div className="space-y-2">
      <h2 className="font-bold">My tickets</h2>
      {!rows.length && <EmptyState title="No tickets yet" text="If you have an issue, create a ticket or message us on WhatsApp." />}
      {rows.map(r => <article key={r.id} className="card p-4">
        <h3 className="font-bold text-sm">{r.subject} <span className={`badge ${statusClass(r.status)}`}>{r.status}</span></h3>
        <p className="text-sm text-muted mt-1">{r.message}</p></article>)}
    </div>
  </div>;
}

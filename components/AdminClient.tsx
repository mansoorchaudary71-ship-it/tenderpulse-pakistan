"use client";
import {statusClass} from "@/components/Intelligence";
import { useCallback, useEffect, useState } from "react";
import { apiPath } from "@/lib/match";
import { useAuth } from "@/components/AuthProvider";
import { getSupabase } from "@/lib/supabase/client";
import { tenders as sampleTenders } from "@/lib/data";
import AdminOps from "@/components/AdminOps";

type Row = { id: string; plan: string; method: string; reference?: string; amount?: number; status: string; email?: string; receipt_url?: string | null };

export default function AdminClient() {
  const { demo, accessToken } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [msg, setMsg] = useState("");
  const [logs, setLogs] = useState<any[]>([]);
  const [logMsg, setLogMsg] = useState("");
  async function loadLogs() {
    if (demo) { setLogMsg("Agent logs will appear here once Supabase keys are connected. On local runs, agents print their skip reason."); return; }
    const sb = getSupabase(); if (!sb) return;
    const { data, error } = await sb.from("agent_logs").select("agent,status,message,created_at").order("created_at", { ascending: false }).limit(30);
    if (error) setLogMsg("Could not load logs: " + error.message); else { setLogs(data || []); setLogMsg(data?.length ? "" : "No agent logs yet."); }
  }

  const load = useCallback(async () => {
    if (demo) {
      const demoRows: Row[] = JSON.parse(localStorage.getItem("tp-demo-proofs") || "[]");
      setRows([...demoRows, { id: "PAY-1", plan: "pro", method: "jazzcash", status: "pending" }]);
      return;
    }
    const sb = getSupabase(); if (!sb) return;
    const { data, error } = await sb.from("payment_proofs")
      .select("id,plan,method,reference,amount,status,receipt_url,created_at")
      .order("created_at", { ascending: false }).limit(50);
    if (error) setMsg("Could not load payment proofs: " + error.message + " (check the admin role)");
    else setRows(data || []);
  }, [demo]);
  useEffect(() => { load(); }, [load]);

  async function act(row: Row, action: "approve" | "reject") {
    if (demo) { // static preview: browser-only demo approval
      const status = action === "approve" ? "approved" : "rejected";
      setRows(rows.map(x => x.id === row.id ? { ...x, status } : x));
      const demoRows: Row[] = JSON.parse(localStorage.getItem("tp-demo-proofs") || "[]");
      localStorage.setItem("tp-demo-proofs", JSON.stringify(demoRows.map(x => x.id === row.id ? { ...x, status } : x)));
      if (status === "approved") localStorage.setItem("tp-demo-subscription", JSON.stringify({ plan: row.plan, status: "active", current_period_end: new Date(Date.now() + 30 * 864e5).toISOString() }));
      setMsg(`${row.id} marked ${status} (in this browser only).`);
      return;
    }
    const token = await accessToken();
    const r = await fetch(apiPath("/api/admin/approve"), {
      method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ id: row.id, action }),
    }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    if (!r?.ok) { setMsg(j.error || "Action failed."); return; }
    const status = action === "approve" ? "approved" : "rejected";
    setRows(rows.map(x => x.id === row.id ? { ...x, status } : x));
    if (demo) {
      const demoRows: Row[] = JSON.parse(localStorage.getItem("tp-demo-proofs") || "[]");
      localStorage.setItem("tp-demo-proofs", JSON.stringify(demoRows.map(x => x.id === row.id ? { ...x, status } : x)));
      if (status === "approved") {
        localStorage.setItem("tp-demo-subscription", JSON.stringify({ plan: row.plan, status: "active", current_period_end: new Date(Date.now() + 30 * 864e5).toISOString() }));
      }
      setMsg(`${row.id} marked ${status} (in this browser only).`);
    } else setMsg(`${row.id} ${status}.` + (status === "approved" ? " The user's subscription has been activated for 30 days." : ""));
  }

  async function viewReceipt(row: Row) {
    const sb = getSupabase();
    if (!sb || !row.receipt_url) return;
    const { data } = await sb.storage.from("payment-receipts").createSignedUrl(row.receipt_url, 300);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
  }

  return (
    <div className="grid xl:grid-cols-[1fr_300px] gap-4">
      <div className="space-y-4">
        <section className="card p-5">
          <h2 className="font-bold">Payment receipts {demo ? "(browser records)" : ""}</h2>
          {msg && <p className="text-sm mt-2 font-semibold text-emerald2">{msg}</p>}
          <div className="overflow-x-auto"><table>
            <thead><tr><th>ID</th><th>Plan</th><th>Method</th><th className="hidden sm:table-cell">Reference</th><th className="hidden sm:table-cell">Amount</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>{rows.map(r => (
              <tr key={r.id}>
                <td className="mono">{r.id}</td><td>{r.plan}</td><td>{r.method}</td>
                <td className="mono hidden sm:table-cell">{r.reference || "—"}</td>
                <td className="mono hidden sm:table-cell">{r.amount ? "PKR " + Number(r.amount).toLocaleString("en-PK") : "—"}</td>
                <td><span className={`badge ${statusClass(r.status)}`}>{r.status}</span></td>
                <td className="whitespace-nowrap">
                  {r.receipt_url && <button className="btn-ghost !py-1" onClick={() => viewReceipt(r)}>Receipt</button>}{" "}
                  <button className="btn !py-1" disabled={r.status !== "pending"} onClick={() => act(r, "approve")}>Approve</button>{" "}
                  <button className="btn-ghost !py-1" disabled={r.status !== "pending"} onClick={() => act(r, "reject")}>Reject</button>
                </td>
              </tr>
            ))}</tbody>
          </table></div>
          {!rows.length && <p className="text-sm text-muted mt-3">No payment proofs yet.</p>}
        </section>
        <section className="card p-5">
          <h2 className="font-bold">AI-parsed tenders &amp; agent runs</h2>
          <p className="text-muted text-sm mt-2">Agents: portal_scout, epaper_cropper, civil_analyst, client_concierge — daily 11:15 AM PKT + every 4 hours. Without keys, each agent logs a clean skip and no fake data is created.</p>
          <div className="flex flex-col gap-2 mt-3 sm:flex-row sm:flex-wrap">
            <a className="btn text-center" target="_blank" rel="noopener noreferrer" href="https://github.com/mansoorchaudary71-ship-it/tenderpulse-pakistan/actions/workflows/daily-tender-agents.yml">Run agents (GitHub Actions)</a>
            <button className="btn-ghost" onClick={loadLogs}>View agent logs</button>
          </div>
          {logs.length > 0 && <div className="overflow-x-auto mt-3"><table>
            <thead><tr><th>Agent</th><th>Status</th><th>Message</th><th>Time</th></tr></thead>
            <tbody>{logs.map((l: any, i: number) => <tr key={i}><td className="mono">{l.agent}</td><td>{l.status}</td><td className="text-muted">{l.message}</td><td className="mono">{l.created_at}</td></tr>)}</tbody>
          </table></div>}
          {logMsg && <p className="text-sm text-muted mt-2">{logMsg}</p>}
          <h3 className="font-bold mt-5">Tender inspect</h3>
          <div className="overflow-x-auto mt-2"><table>
            <thead><tr><th>ID</th><th>Title</th><th>Source</th><th>Closing</th></tr></thead>
            <tbody>{sampleTenders.map(t => <tr key={t.id}><td className="mono">{t.id}</td><td>{t.title}</td><td>{t.source}</td><td className="mono">{new Date(t.closing).toLocaleDateString("en-PK")}</td></tr>)}</tbody>
          </table></div>
          <p className="text-xs text-muted mt-2">Tenders are edited in the Supabase tenders table (admin RLS policy applies).</p>
        </section>
      </div>
      <div className="xl:col-span-2"><AdminOps /></div>
      <aside className="card p-4 h-fit">
        <h2 className="font-bold">System health</h2>
        <ul className="text-sm text-muted space-y-2 mt-3">
          <li>● App: {demo ? "Preview" : "live mode"}</li>
          <li>● Supabase Auth/DB: {demo ? "keys required (owner)" : "connected"}</li>
          <li>● Payment accounts: set via environment variables</li>
          <li>● Gemini: key required</li>
          <li>● Resend: key required</li>
        </ul>
      </aside>
    </div>
  );
}

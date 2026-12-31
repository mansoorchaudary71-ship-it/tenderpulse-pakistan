"use client";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { getSupabase } from "@/lib/supabase/client";

type Row = { id: string; plan: string; method: string; reference?: string; amount?: number; status: string; email?: string; receipt_url?: string | null };

export default function AdminClient() {
  const { demo, accessToken } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    if (demo) {
      const demoRows: Row[] = JSON.parse(localStorage.getItem("tp-demo-proofs") || "[]");
      setRows([...demoRows, { id: "SAMPLE-PAY-1", plan: "pro", method: "jazzcash", status: "pending" }]);
      return;
    }
    const sb = getSupabase(); if (!sb) return;
    const { data, error } = await sb.from("payment_proofs")
      .select("id,plan,method,reference,amount,status,receipt_url,created_at")
      .order("created_at", { ascending: false }).limit(50);
    if (error) setMsg("Payment proofs load nahi huay: " + error.message + " (admin role check karein)");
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
      setMsg(`DEMO: ${row.id} ${status} ho gaya (sirf is browser mein).`);
      return;
    }
    const token = await accessToken();
    const r = await fetch("/api/admin/approve", {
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
      setMsg(`DEMO: ${row.id} ${status} ho gaya (sirf is browser mein).`);
    } else setMsg(`${row.id} ${status}.` + (status === "approved" ? " User ki subscription 30 din active kar di gayi hai." : ""));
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
          <h2 className="font-bold">Payment receipts {demo ? "(DEMO — browser records + 1 sample)" : ""}</h2>
          {msg && <p className="text-sm mt-2 font-semibold text-emerald2">{msg}</p>}
          <div className="overflow-x-auto"><table>
            <thead><tr><th>ID</th><th>Plan</th><th>Method</th><th>Reference</th><th>Amount</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>{rows.map(r => (
              <tr key={r.id}>
                <td className="mono">{r.id}</td><td>{r.plan}</td><td>{r.method}</td>
                <td className="mono">{r.reference || "—"}</td>
                <td className="mono">{r.amount ? "PKR " + Number(r.amount).toLocaleString("en-PK") : "—"}</td>
                <td><span className="badge bg-amber-50 text-amber2">{r.status}</span></td>
                <td className="whitespace-nowrap">
                  {r.receipt_url && <button className="btn-ghost !py-1" onClick={() => viewReceipt(r)}>Receipt</button>}{" "}
                  <button className="btn !py-1" disabled={r.status !== "pending"} onClick={() => act(r, "approve")}>Approve</button>{" "}
                  <button className="btn-ghost !py-1" disabled={r.status !== "pending"} onClick={() => act(r, "reject")}>Reject</button>
                </td>
              </tr>
            ))}</tbody>
          </table></div>
          {!rows.length && <p className="text-sm text-muted mt-3">Abhi koi payment proof nahi hai.</p>}
        </section>
        <section className="card p-5">
          <h2 className="font-bold">AI-parsed tenders &amp; scraping</h2>
          <p className="text-muted text-sm mt-2">Trigger runs from GitHub Actions workflow <span className="mono">daily-tender-agents.yml</span>. Inspect agent_logs in Supabase.</p>
        </section>
      </div>
      <aside className="card p-4 h-fit">
        <h2 className="font-bold">System health</h2>
        <ul className="text-sm text-muted space-y-2 mt-3">
          <li>● App: {demo ? "DEMO preview" : "live mode"}</li>
          <li>● Supabase Auth/DB: {demo ? "keys required (owner)" : "connected"}</li>
          <li>● Payment accounts: env se set karein</li>
          <li>● Gemini: key required</li>
          <li>● Resend: key required</li>
        </ul>
      </aside>
    </div>
  );
}

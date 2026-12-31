"use client";import {useState} from "react";
export default function AdminClient(){const [rows,setRows]=useState([{id:"SAMPLE-PAY-1",plan:"Pro",method:"JazzCash",status:"Pending"},{id:"SAMPLE-PAY-2",plan:"Starter",method:"Raast",status:"Pending"}]);
return <div className="grid xl:grid-cols-[1fr_300px] gap-4"><div className="space-y-4">
<section className="card p-5"><h2 className="font-bold">Payment receipts (sample)</h2><table><thead><tr><th>ID</th><th>Plan</th><th>Method</th><th>Status</th><th>Action</th></tr></thead>
<tbody>{rows.map(r=><tr key={r.id}><td className="mono">{r.id}</td><td>{r.plan}</td><td>{r.method}</td><td><span className="badge bg-amber-50 text-amber2">{r.status}</span></td>
<td><button className="btn !py-1" onClick={()=>setRows(rows.map(x=>x.id===r.id?{...x,status:"Approved"}:x))}>Approve</button> <button className="btn-ghost !py-1" onClick={()=>setRows(rows.map(x=>x.id===r.id?{...x,status:"Rejected"}:x))}>Reject</button></td></tr>)}</tbody></table></section>
<section className="card p-5"><h2 className="font-bold">AI-parsed tenders & scraping</h2><p className="text-muted text-sm mt-2">Trigger runs from GitHub Actions workflow <span className="mono">daily-tender-agents.yml</span>. Inspect agent_logs in Supabase.</p>
<button className="btn mt-3" onClick={()=>alert("Manual run is triggered in GitHub Actions after repo setup.")}>Trigger manual scrape</button></section></div>
<aside className="card p-4 h-fit"><h2 className="font-bold">System health</h2><ul className="text-sm text-muted space-y-2 mt-3"><li>● App: preview</li><li>● Supabase: not connected</li><li>● Gemini: key required</li><li>● Resend: key required</li></ul></aside></div>}

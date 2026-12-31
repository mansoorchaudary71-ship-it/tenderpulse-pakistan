"use client";import {useMemo,useState} from "react";import {pecCodes,pecLimits,fmtPKR} from "@/lib/data";
export default function ToolsClient(){const [cost,setCost]=useState(50000000);const [l,setL]=useState(10);const [b,setB]=useState(5);const [d,setD]=useState(.15);const [q,setQ]=useState("");
const vol=l*b*d;const codes=useMemo(()=>pecCodes.filter(c=>(c.code+c.name).toLowerCase().includes(q.toLowerCase())),[q]);
return <div className="grid lg:grid-cols-2 gap-4">
<section className="card p-5"><h2 className="font-bold text-lg">CDR / Earnest Money Calculator</h2><label className="mt-3">Estimated cost (PKR)</label>
<input type="number" value={cost} onChange={e=>setCost(+e.target.value)}/>
<div className="grid grid-cols-3 gap-2 mt-4">{[2,3,5].map(p=><div key={p} className="bg-slate-50 border border-line rounded-md p-3"><div className="text-xs text-muted">{p}% CDR</div><div className="mono font-bold">{fmtPKR(Math.round(cost*p/100))}</div></div>)}</div>
<p className="text-xs text-muted mt-3">Verify CDR % and PEC eligibility from official notice / current PEC rules.</p></section>
<section className="card p-5"><h2 className="font-bold text-lg">Quick BOQ Estimator — PCC/RCC slab</h2>
<div className="grid grid-cols-3 gap-2 mt-3"><div><label>Length m</label><input type="number" value={l} onChange={e=>setL(+e.target.value)}/></div><div><label>Width m</label><input type="number" value={b} onChange={e=>setB(+e.target.value)}/></div><div><label>Thickness m</label><input type="number" value={d} step="0.01" onChange={e=>setD(+e.target.value)}/></div></div>
<ul className="mono text-sm mt-4 space-y-1"><li>Wet concrete: {vol.toFixed(2)} m³</li><li>Dry volume ×1.54: {(vol*1.54).toFixed(2)} m³</li><li>Steel @80 kg/m³ (assumption): {(vol*80).toFixed(0)} kg</li><li>Brickwork guide: 500 bricks/m³ (verify)</li></ul>
<p className="text-xs text-muted mt-2">Preliminary only — not a substitute for detailed BOQ / MRS rates.</p></section>
<section className="card p-5 lg:col-span-2"><h2 className="font-bold text-lg">PEC Category & Specialization Lookup</h2>
<input className="mt-3" placeholder="Search CE01, EE04…" value={q} onChange={e=>setQ(e.target.value)}/>
<div className="grid md:grid-cols-2 gap-4 mt-4"><table><thead><tr><th>Category</th><th>Financial limit</th></tr></thead><tbody>{pecLimits.map(p=><tr key={p.cat}><td className="mono font-bold">{p.cat}</td><td>{p.limit}</td></tr>)}</tbody></table>
<table><thead><tr><th>Code</th><th>Work</th></tr></thead><tbody>{codes.map(c=><tr key={c.code}><td className="mono font-bold text-indigo2">{c.code}</td><td>{c.name}</td></tr>)}</tbody></table></div></section></div>}

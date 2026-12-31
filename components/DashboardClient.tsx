"use client";import {useMemo,useState} from "react";import {tenders,fmtPKR,type Tender} from "@/lib/data";
export default function DashboardClient(){const [source,setSource]=useState("All");const [province,setProvince]=useState("All");const [pec,setPec]=useState("All");const [status,setStatus]=useState("All");const [sel,setSel]=useState<Tender|null>(null);const [zoom,setZoom]=useState(1);
const list=useMemo(()=>tenders.filter(t=>(source==="All"||t.source===source)&&(province==="All"||t.province===province)&&(pec==="All"||t.pecCategory===pec)&&(status==="All"||t.status===status)),[source,province,pec,status]);
const kpis=[["Active Tenders Today",tenders.length,"bg-emerald2"],["Closing Within 48 Hours",tenders.filter(t=>t.status==="Closing Soon").length,"bg-crimson"],["Matching My PEC Profile",3,"bg-indigo2"],["Shortlisted in Bid Room",2,"bg-amber2"]];
return <div className="grid xl:grid-cols-[1fr_300px] gap-4"><div>
<div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">{kpis.map(([l,v,c]:any)=><div key={l} className="card p-4"><div className={`h-1.5 rounded ${c} mb-3`}/><div className="mono text-3xl font-bold">{v}</div><div className="text-sm text-muted">{l}</div></div>)}</div>
<div className="card p-3 mt-4 grid sm:grid-cols-4 gap-2">
<select value={source} onChange={e=>setSource(e.target.value)}>{["All","Federal PPRA","Punjab PPRA","Sindh PPRA","KP PPRA","EPADS","Jang","Dawn","Nawaiwaqt","Express"].map(x=><option key={x}>{x}</option>)}</select>
<select value={province} onChange={e=>setProvince(e.target.value)}>{["All","Punjab","Sindh","KPK","Balochistan","Islamabad"].map(x=><option key={x}>{x}</option>)}</select>
<select value={pec} onChange={e=>setPec(e.target.value)}>{["All","C-A","C-B","C-1","C-2","C-3","C-4","C-5","C-6"].map(x=><option key={x}>{x}</option>)}</select>
<select value={status} onChange={e=>setStatus(e.target.value)}>{["All","New","Corrigendum Updated","Closing Soon"].map(x=><option key={x}>{x}</option>)}</select></div>
<div className="grid gap-3 mt-4">{list.map(t=><article key={t.id} className="card p-4 cursor-pointer hover:border-emerald2" onClick={()=>setSel(t)}>
<div className="flex flex-wrap gap-2"><span className="badge bg-emerald-50 text-emerald2">{t.source}</span><span className="badge bg-indigo-50 text-indigo2">{t.pecCategory} · {t.pecCodes.join(" ")}</span>
<span className={`badge ${t.status==="Closing Soon"?"bg-red-50 text-crimson":t.status==="New"?"bg-emerald-50 text-emerald2":"bg-amber-50 text-amber2"}`}>{t.status}</span></div>
<h2 className="font-bold mt-2">{t.title}</h2><p className="font-urdu text-muted" dir="rtl">{t.titleUrdu}</p>
<p className="text-sm text-muted">{t.department} · {t.district}, {t.province} · Closing <span className="mono text-crimson font-bold">{new Date(t.closing).toLocaleString("en-PK")}</span></p>
<p className="mono text-sm mt-1">Est. {fmtPKR(t.estimatedCost)} · CDR {t.cdrPercent}% = {fmtPKR(Math.round(t.estimatedCost*t.cdrPercent/100))}</p></article>)}
{!list.length&&<p className="card p-5 text-muted">No sample tenders match these filters.</p>}</div></div>
<aside className="space-y-4"><div className="card p-4"><h2 className="font-bold">Activity</h2><ul className="text-sm text-muted space-y-3 mt-3"><li>● Sample corrigendum linked</li><li>● Digest scheduled 12:00 PM PKT</li><li>● Bid Room: 2 shortlisted (sample)</li></ul></div>
<div className="card p-4"><h2 className="font-bold">Deadline risk</h2>{[["Closing soon",70,"bg-crimson"],["CDR ready",45,"bg-amber2"],["Matched",85,"bg-emerald2"]].map(([l,v,c]:any)=><div key={l} className="mt-3"><div className="flex justify-between text-xs"><span>{l}</span><span className="mono">{v}%</span></div><div className="h-2 bg-slate-100 rounded"><div className={`h-2 rounded ${c}`} style={{width:v+"%"}}/></div></div>)}</div>
<div className="card p-4"><h2 className="font-bold">Sources</h2><p className="text-sm text-muted mt-2">PPRA · EPADS · Dawn · Jang · Nawaiwaqt · Express</p></div></aside>
{sel&&<div className="fixed inset-0 bg-black/40 z-50 flex justify-end" onClick={()=>setSel(null)}><div className="bg-white w-full max-w-3xl h-full overflow-auto p-5" onClick={e=>e.stopPropagation()}>
<button className="btn-ghost float-right" onClick={()=>setSel(null)}>Close</button><h2 className="text-xl font-extrabold pr-20">{sel.title}</h2>
<div className="grid md:grid-cols-2 gap-4 mt-4"><div className="card p-4"><h3 className="font-bold">Structured data (sample)</h3>
<dl className="text-sm space-y-2 mt-3"><div>Department: {sel.department}</div><div>District: {sel.district}, {sel.province}</div><div className="font-urdu" dir="rtl">{sel.titleUrdu}</div><div>{sel.scope}</div>
<div className="mono">Estimated: {fmtPKR(sel.estimatedCost)}</div><div className="mono">CDR 2%: {fmtPKR(Math.round(sel.estimatedCost*.02))} · 5%: {fmtPKR(Math.round(sel.estimatedCost*.05))}</div>
<div className="mono">Tender fee: {fmtPKR(sel.tenderFee)}</div><div>Closing: <span className="mono text-crimson font-bold">{new Date(sel.closing).toLocaleString("en-PK")}</span></div>
{sel.corrigendum&&<div className="text-amber2 font-semibold">{sel.corrigendum}</div>}</dl></div>
<div className="card p-4"><h3 className="font-bold">Original proof</h3><div className="border border-dashed border-line rounded-md p-6 text-center text-muted" style={{transform:`scale(${zoom})`}}>Newspaper / official notice cutout preview<br/><span className="text-xs">Appears after e-paper ingestion. Sample placeholder.</span></div>
<div className="flex gap-2 mt-4"><button className="btn-ghost" onClick={()=>setZoom(z=>Math.min(1.4,z+.1))}>Zoom +</button><button className="btn-ghost" onClick={()=>setZoom(1)}>Reset</button></div>
<div className="flex flex-col gap-2 mt-4"><LinkBtn href="/dashboard/bid-room" label="Add to Bid Room"/><a className="btn-ghost text-center" target="_blank" href={`https://wa.me/?text=${encodeURIComponent(sel.title+" — closing "+sel.closing)}`}>Share via WhatsApp</a></div></div></div></div></div>}
</div>}
function LinkBtn({href,label}:{href:string;label:string}){return <a href={href} className="btn text-center">{label}</a>}

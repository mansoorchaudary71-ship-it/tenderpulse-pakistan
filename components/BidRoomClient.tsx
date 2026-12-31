"use client";import {useState} from "react";import {tenders} from "@/lib/data";
const stages=["Interested","Preparing Docs","CDR Ready","Submitted","Awarded/Closed"];
export default function BidRoomClient(){const [items,setItems]=useState(tenders.slice(0,4).map((t,i)=>({id:t.id,title:t.title,stage:stages[i%3],note:""})));
return <div><p className="text-sm text-muted mb-3">Sample pipeline. Drag is replaced with stage buttons for reliability; persist to Supabase bid_pipeline after setup.</p>
<div className="grid md:grid-cols-5 gap-3">{stages.map(s=><section key={s} className="bg-slate-100 border border-line rounded-card p-2 min-h-40"><h2 className="font-bold text-sm px-1">{s}</h2>
{items.filter(i=>i.stage===s).map(i=><article key={i.id} className="card p-3 mt-2"><b className="text-sm">{i.title}</b>
<textarea className="mt-2 text-sm" placeholder="Internal note" value={i.note} onChange={e=>setItems(items.map(x=>x.id===i.id?{...x,note:e.target.value}:x))}/>
<select className="mt-2 text-sm" value={i.stage} onChange={e=>setItems(items.map(x=>x.id===i.id?{...x,stage:e.target.value}:x))}>{stages.map(x=><option key={x}>{x}</option>)}</select></article>)}</section>)}</div></div>}

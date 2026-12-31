"use client";import {useState} from "react";
const plans=[{id:"starter",name:"Starter",price:2999,features:["1 province","Daily email digest","CDR calculator"]},{id:"pro",name:"Pro Contractor",price:5999,pop:true,features:["All provinces + newspapers","WhatsApp alerts","Bid Room + BOQ tools","Corrigendum tracking"]},{id:"enterprise",name:"Enterprise",price:14999,features:["Whole firm team included","Priority alerts","Admin support"]}];
export default function PricingClient(){const [plan,setPlan]=useState<any>(null);const [msg,setMsg]=useState("");
async function submit(e:any){e.preventDefault();const f=new FormData(e.target);
const r=await fetch("/api/payment-proof",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({plan:plan.id,method:f.get("method"),reference:f.get("reference"),amount:plan.price})});
setMsg(r.ok?"Receipt reference submitted for admin verification. Trial/subscription activates after approval.":"Submission failed — check reference and retry.");}
return <div><div className="grid md:grid-cols-3 gap-4">{plans.map(p=><div key={p.id} className={`card p-6 ${p.pop?"border-2 border-emerald2":""}`}>
{p.pop&&<span className="badge bg-emerald2 text-white">Most Popular</span>}<h2 className="text-xl font-bold mt-2">{p.name}</h2>
<p className="mono text-3xl font-bold mt-3">PKR {p.price.toLocaleString("en-PK")}<span className="text-sm text-muted">/month</span></p>
<ul className="mt-4 space-y-2 text-sm">{p.features.map(f=><li key={f}>✓ {f}</li>)}</ul>
<button className="btn w-full mt-6" onClick={()=>setPlan(p)}>7-Day Free Trial / Pay</button></div>)}</div>
<p className="card p-4 text-sm mt-4"><b>Flat-rate team pricing — no per-seat lock-in.</b> One firm price covers your whole bidding team on Pro and Enterprise; adding estimators or partners does not raise the monthly bill.</p>
<p className="text-xs text-muted mt-4">Prices are launch placeholders — confirm final pricing before charging. No payment is taken on this page; receipt verification is manual.</p>
{plan&&<div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50"><form onSubmit={submit} className="card p-6 max-w-md w-full">
<h3 className="font-bold text-lg">Pay for {plan.name}</h3><p className="text-sm text-muted">Raast, JazzCash, EasyPaisa or bank transfer, then submit reference + receipt.</p>
<div className="space-y-3 mt-4"><div><label>Method</label><select name="method"><option value="raast">Raast</option><option value="jazzcash">JazzCash</option><option value="easypaisa">EasyPaisa</option><option value="bank">Bank Transfer</option></select></div>
<div><label>Transaction reference</label><input name="reference" required minLength={4}/></div>
<div><label>Receipt upload (stored after Supabase setup)</label><input type="file" accept="image/*,.pdf"/></div></div>
{msg&&<p className="text-sm mt-3 text-emerald2 font-semibold">{msg}</p>}
<div className="flex gap-2 mt-5"><button className="btn flex-1">Submit for verification</button><button type="button" className="btn-ghost" onClick={()=>setPlan(null)}>Close</button></div>
</form></div>}</div>}

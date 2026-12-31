"use client";import {useState} from "react";
export default function AlertsClient(){const [msg,setMsg]=useState("");
async function submit(e:any){e.preventDefault();const f=new FormData(e.target);
const body={whatsapp:f.get("whatsapp"),digestTime:f.get("digestTime")||"12:00",districts:String(f.get("districts")||"").split(",").map(s=>s.trim()).filter(Boolean),minValue:+String(f.get("minValue")||0),maxValue:+String(f.get("maxValue")||0),pecCodes:String(f.get("pecCodes")||"").split(",").map(s=>s.trim()).filter(Boolean)};
const r=await fetch("/api/alerts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
setMsg(r.ok?"Preferences validated. They persist after Supabase auth setup.":"Check WhatsApp format (+92…) and values.");}
return <form onSubmit={submit} className="card p-5 max-w-2xl space-y-3"><h2 className="font-bold text-lg">AI Agent & Alert Preferences</h2>
<div><label>WhatsApp number</label><input name="whatsapp" placeholder="+923001234567" required/></div>
<div><label>Daily digest time (PKT)</label><input name="digestTime" type="time" defaultValue="12:00"/></div>
<div><label>Preferred districts (comma separated)</label><input name="districts" placeholder="Okara, Lahore, Karachi"/></div>
<div className="grid grid-cols-2 gap-3"><div><label>Min project PKR</label><input name="minValue" type="number" defaultValue={0}/></div><div><label>Max project PKR</label><input name="maxValue" type="number" defaultValue={100000000}/></div></div>
<div><label>PEC codes</label><input name="pecCodes" placeholder="CE01, CE02, EE04"/></div>
{msg&&<p className="text-emerald2 font-semibold text-sm">{msg}</p>}<button className="btn">Save preferences</button></form>}

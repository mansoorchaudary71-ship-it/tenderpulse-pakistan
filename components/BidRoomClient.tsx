"use client";import {useEffect,useState} from "react";
import {useAuth} from "@/components/AuthProvider";
import {getSupabase} from "@/lib/supabase/client";
import {loadProfile,matchScore} from "@/lib/match";import {fmtPKR,tenders} from "@/lib/data";import {useLanguage,type DictKey} from "@/lib/i18n";
import {CorrigendumBadge,MatchBadge,statusClass} from "@/components/Intelligence";
import {GlideTabs,HoldToConfirm} from "@/components/Transitions";
import {exportCsv,exportExcel,exportPrintPdf} from "@/lib/exports";
import OrgPicker,{loadActiveOrganizationId} from "@/components/OrgPicker";

// BuildingConnected / PlanHub pattern: kanban + list bid pipeline with document
// readiness checklists, team task assignments and vendor/subcontractor quote tracking.
// State is local sample state until Supabase bid_pipeline is connected.
const stages=["Interested","Preparing Docs","CDR Ready","Submitted","Awarded/Closed"];
const docNames=["Valid PEC License","NTN / FBR Active Status","PRA / SRB Registration","CDR Bank Draft","Affidavit","Financial Statement"];
type Quote={vendor:string;amount:string;status:string};
type Task={label:string;owner:string;done:boolean};
type Item={id:string;stage:string;note:string;docs:boolean[];tasks:Task[];quotes:Quote[]};
const seed:Item[]=tenders.slice(0,4).map((t,i)=>({
  id:t.id,stage:stages[i%3],note:"",
  docs:docNames.map((_,d)=>d<i),
  tasks:[{label:"Verify official notice & corrigendums",owner:"Estimator",done:i>0},
         {label:"Arrange CDR from bank",owner:"Accounts",done:false}],
  quotes:i===0?[{vendor:"Vendor — aggregates",amount:"",status:"Requested"}]:[],
}));
export default function BidRoomClient(){const {t:tr}=useLanguage();const {demo,user}=useAuth();const [profile,setProfile]=useState<any>({});const stageLabel=(s:string)=>tr(({"Interested":"stageInterested","Preparing Docs":"stagePreparing","CDR Ready":"stageCdrReady","Submitted":"stageSubmitted","Awarded/Closed":"stageAwarded"} as Record<string,DictKey>)[s]);
  const [items,setItems]=useState<Item[]>(seed);
  const [loaded,setLoaded]=useState(false);
  const [orgScope,setOrgScope]=useState("personal");
  const scopeKey=(s:string)=>s==="personal"?"tp-bidroom":`tp-bidroom:${s}`;
  useEffect(()=>{setProfile(loadProfile());setOrgScope(loadActiveOrganizationId());},[]);
  useEffect(()=>{setLoaded(false);try{const saved=JSON.parse(localStorage.getItem(scopeKey(orgScope))||"null");
    setItems(Array.isArray(saved)&&saved.length?saved.filter((x:any)=>tenders.some(t=>t.id===x.id)).map((x:any)=>({id:x.id,stage:x.stage||"Interested",note:x.note||"",docs:Array.from({length:docNames.length},(_,i)=>Boolean(x.docs?.[i])),tasks:x.tasks||[],quotes:x.quotes||[]})):seed);}catch{setItems(seed);}
    setLoaded(true);},[orgScope]);
  useEffect(()=>{if(!loaded)return;try{localStorage.setItem(scopeKey(orgScope),JSON.stringify(items));}catch{}
    if(!demo&&user){const sb=getSupabase();items.forEach(i=>{sb?.from("bid_pipeline").upsert({user_id:user.id,tender_id:i.id,stage:i.stage,note:i.note,docs:i.docs,tasks:i.tasks,quotes:i.quotes,organization_id:/^[0-9a-f-]{36}$/.test(orgScope)?orgScope:null},{onConflict:"user_id,tender_id"}).then(()=>{});});}
  },[items,loaded,demo,user,orgScope]);
  const [view,setView]=useState<"kanban"|"list">("kanban");
  const [open,setOpen]=useState<string|null>(seed[0]?.id??null);
  const patch=(id:string,fn:(i:Item)=>Item)=>setItems(items.map(x=>x.id===id?fn(x):x));
  const tenderOf=(id:string)=>tenders.find(t=>t.id===id)!;
  const readiness=(i:Item)=>Math.round(i.docs.filter(Boolean).length/docNames.length*100);
  const daysLeft=(i:Item)=>Math.ceil((new Date(tenderOf(i.id).closing).getTime()-Date.now())/86400000);
  const missing=(i:Item)=>docNames.filter((_,d)=>!i.docs[d]);
  const nextAction=(i:Item)=>{const m=missing(i);const openTask=i.tasks.find(k=>!k.done);
    if(daysLeft(i)<0)return "Deadline passed — confirm submission status";
    if(m.length)return `Complete missing document: ${m[0]}`;
    if(openTask)return `Next task: ${openTask.label} (${openTask.owner})`;
    return i.stage==="Submitted"?"Await opening / award result":"Ready — move to next stage";};
  const detail=(i:Item)=>{
    const t=tenderOf(i.id);
    return <div className="mt-3 space-y-4 text-sm">
      <div className="flex flex-wrap gap-1"><MatchBadge tender={t} score={matchScore(t,profile).score} reasons={matchScore(t,profile).reasons}/><CorrigendumBadge tender={t}/></div>
      <p className="mono text-xs">{tr("estimated")} {fmtPKR(t.estimatedCost)} · CDR {t.cdrPercent}% = {fmtPKR(Math.round(t.estimatedCost*t.cdrPercent/100))} · {tr("closing")} {new Date(t.closing).toLocaleDateString("en-PK")}</p>
      <div className="tp-bid-next"><b>Next action:</b> {nextAction(i)}</div>
      {missing(i).length>0&&<div className="tp-bid-missing" role="alert"><b>⚠ {missing(i).length} missing requirement{missing(i).length>1?"s":""}:</b> {missing(i).join(", ")}</div>}
      <fieldset><legend className="font-bold">{tr("docReadiness")} — <span className="mono">{readiness(i)}%</span></legend>
        <div className="h-2 bg-slate-100 rounded mt-1"><div className="h-2 rounded bg-emerald2" style={{width:readiness(i)+"%"}}/></div>
        {docNames.map((d,dIdx)=><label key={d} className="flex items-center gap-2 mt-2 font-normal text-ink">
          <input type="checkbox" className="w-auto" checked={i.docs[dIdx]}
            onChange={()=>patch(i.id,x=>({...x,docs:x.docs.map((v,k)=>k===dIdx?!v:v)}))}/>{d}</label>)}
      </fieldset>
      <div><b>{tr("teamTasks")}</b>
        {i.tasks.map((task,k)=><div key={k} className="flex items-center gap-2 mt-2">
          <input type="checkbox" className="w-auto" checked={task.done} aria-label={task.label}
            onChange={()=>patch(i.id,x=>({...x,tasks:x.tasks.map((v,j)=>j===k?{...v,done:!v.done}:v)}))}/>
          <input aria-label="Task" className={task.done?"line-through text-muted":""} value={task.label}
            onChange={e=>patch(i.id,x=>({...x,tasks:x.tasks.map((v,j)=>j===k?{...v,label:e.target.value}:v)}))}/>
          <input aria-label="Owner" className="max-w-28" value={task.owner}
            onChange={e=>patch(i.id,x=>({...x,tasks:x.tasks.map((v,j)=>j===k?{...v,owner:e.target.value}:v)}))}/></div>)}
        <button className="btn-ghost mt-2 text-xs" onClick={()=>patch(i.id,x=>({...x,tasks:[...x.tasks,{label:"New task",owner:"Unassigned",done:false}]}))}>{tr("addTask")}</button>
      </div>
      <div><b>{tr("vendorQuotes")}</b>
        {i.quotes.length===0&&<p className="text-muted mt-1">{tr("noQuotes")}</p>}
        {i.quotes.map((q,k)=><div key={k} className="grid grid-cols-[1fr_110px] gap-2 mt-2">
          <span>{q.vendor}<span className={`badge ${statusClass(q.status)} ml-2`}>{q.status}</span></span>
          <input aria-label="Quoted amount PKR" placeholder="PKR amount" inputMode="numeric" value={q.amount}
            onChange={e=>patch(i.id,x=>({...x,quotes:x.quotes.map((v,j)=>j===k?{...v,amount:e.target.value,status:e.target.value?"Received":"Requested"}:v)}))}/>
        </div>)}
        <button className="btn-ghost mt-2 text-xs" onClick={()=>patch(i.id,x=>({...x,quotes:[...x.quotes,{vendor:"New vendor quote request",amount:"",status:"Requested"}]}))}>{tr("requestQuote")}</button>
      </div>
      <textarea placeholder={tr("internalNote")} value={i.note} onChange={e=>patch(i.id,x=>({...x,note:e.target.value}))}/>
      <HoldToConfirm label="Hold to remove from Bid Room" holdLabel="Keep holding to remove…" className="btn-ghost text-xs !text-crimson" onConfirm={()=>setItems(items.filter(x=>x.id!==i.id))} />
      <label>{tr("stage")}<select className="mt-1" value={i.stage}
        onChange={e=>patch(i.id,x=>({...x,stage:e.target.value}))}>{stages.map(x=><option key={x} value={x}>{stageLabel(x)}</option>)}</select></label>
    </div>;
  };
  const card=(i:Item)=>{const t=tenderOf(i.id);return <article key={i.id} className="card tp-bid-card p-3 mt-2" data-urgent={daysLeft(i)<=14&&missing(i).length>0}>
    <button className="text-left w-full" onClick={()=>setOpen(open===i.id?null:i.id)} aria-expanded={open===i.id}>
      <b className="text-sm">{t.title}</b>
      <div className="text-xs text-muted mt-1">{t.department} · {t.district} · {tr("docs")} <span className="mono">{readiness(i)}%</span></div>
      <div className="tp-bid-meta"><span className="tp-bid-deadline" data-urgent={daysLeft(i)<=14}>{daysLeft(i)<0?"Closed":daysLeft(i)+"d left"} · {new Date(t.closing).toLocaleDateString("en-GB",{day:"numeric",month:"short"})}</span><span>{missing(i).length?missing(i).length+" docs missing":"Docs complete"}</span></div>
      <div className="tp-bid-progress" role="progressbar" aria-valuenow={readiness(i)} aria-valuemin={0} aria-valuemax={100} aria-label="Document readiness"><span style={{width:readiness(i)+"%"}}/></div>
      <div className="tp-bid-cardnext">{nextAction(i)}</div>
    </button>
    {open===i.id&&detail(i)}
  </article>};
  return <div>
    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
      <span className="grid gap-2"><p className="text-sm text-muted">{tr("bidIntro")}</p><OrgPicker value={orgScope} onChange={setOrgScope}/></span>
      <span className="flex gap-1.5">
        <button type="button" className="btn-ghost !py-1.5 text-xs" disabled={!items.length} onClick={()=>exportCsv("tenderpulse-bid-room",items.map(i=>{const x=tenderOf(i.id);return{ID:x.id,Title:x.title,Department:x.department,Stage:i.stage,"Docs ready %":readiness(i),"Estimated (PKR)":x.estimatedCost,Closing:x.closing,Tasks:i.tasks.map(k=>`${k.done?"[x]":"[ ]"} ${k.label} (${k.owner})`).join("; "),Quotes:i.quotes.map(q=>`${q.vendor}: ${q.amount||q.status}`).join("; "),Note:i.note};}))}>CSV</button>
        <button type="button" className="btn-ghost !py-1.5 text-xs" disabled={!items.length} onClick={()=>exportExcel("tenderpulse-bid-room","Bid Room",items.map(i=>{const x=tenderOf(i.id);return{ID:x.id,Title:x.title,Department:x.department,Stage:i.stage,"Docs ready %":readiness(i),"Estimated (PKR)":x.estimatedCost,Closing:x.closing,Note:i.note};}))}>Excel</button>
        <button type="button" className="btn-ghost !py-1.5 text-xs" disabled={!items.length} onClick={()=>exportPrintPdf("Bid Room — TenderPulse Pakistan",items.map(i=>{const x=tenderOf(i.id);return{ID:x.id,Title:x.title,Stage:i.stage,"Docs ready %":readiness(i),Closing:x.closing};}))}>PDF</button>
      </span>
      <GlideTabs label="Bid Room view" value={view} onChange={setView} options={[{value:"kanban",label:tr("kanban")},{value:"list",label:tr("list")}]} />
    </div>
    <section className="tp-bid-summary" aria-label="Bid Room summary">
      <div><span>Selected tenders</span><b className="mono">{items.length}</b></div>
      <div data-alert={items.some(i=>daysLeft(i)<=14)}><span>Urgent deadlines</span><b className="mono">{items.filter(i=>daysLeft(i)>=0&&daysLeft(i)<=14).length}</b><small>closing in 14 days</small></div>
      <div data-alert={items.some(i=>missing(i).length>0)}><span>Missing documents</span><b className="mono">{items.reduce((a,i)=>a+missing(i).length,0)}</b><small>across tracked bids</small></div>
      <div><span>Avg. readiness</span><b className="mono">{items.length?Math.round(items.reduce((a,i)=>a+readiness(i),0)/items.length):0}%</b><small>document checklist</small></div>
      <div><span>Next deadline</span><b className="mono">{items.length?new Date(Math.min(...items.map(i=>+new Date(tenderOf(i.id).closing)))).toLocaleDateString("en-GB",{day:"numeric",month:"short"}):"—"}</b><small>{items.length?"earliest tracked closing":"no bids tracked"}</small></div>
    </section>
    {view==="kanban"
      ? <div className="grid md:grid-cols-5 gap-3">{stages.map(s=><section key={s} className="bg-slate-100 border border-line rounded-card p-2 min-h-40">
          <h2 className="font-bold text-sm px-1">{stageLabel(s)} <span className="mono text-muted">({items.filter(i=>i.stage===s).length})</span></h2>
          {items.filter(i=>i.stage===s).map(card)}</section>)}</div>
      : <div className="grid gap-2">{items.map(i=><div key={i.id} className="grid sm:grid-cols-[160px_1fr] gap-2 items-start">
          <span className={`badge ${statusClass(i.stage)} mt-4 justify-self-start`}>{stageLabel(i.stage)}</span>{card(i)}</div>)}</div>}
  </div>;
}

import {awardTracking,departmentIntelligence,fmtPKR,matchTier,regionalAnalytics,tenders,totalSampleVolume,type Tender} from "@/lib/data";

/** AI relevance badge (Jorpex/Stotles pattern). Score is a sample-profile score until live matching runs on alert_preferences. */
export function MatchBadge({tender,score,reasons}:{tender:Tender;score?:number;reasons?:string[]}){
  const s=score??tender.matchScore;
  const cls=s>=80?"bg-success text-white":s>=65?"bg-amber-50 text-amber2":"bg-slate-100 text-muted";
  return <span className={`badge ${cls}`} title={(reasons??tender.matchReasons).join(" · ")}>AI match <span className="mono">{s}%</span> · {matchTier(s)}</span>;
}

/** Tender/workflow status -> procurement status badge class (text always shown). */
export function statusClass(status:string){
  const s=status.toLowerCase();
  if(s.includes("award")||s.includes("approved")||s.includes("active")||s.includes("received"))return "status-awarded";
  if(s.includes("cancel")||s.includes("reject"))return "status-cancelled";
  if(s.includes("evaluation")||s.includes("preparing"))return "status-evaluation";
  if(s.includes("closing")||s.includes("corrigendum")||s.includes("pending")||s.includes("requested")||s.includes("cdr ready"))return "status-closing";
  if(s.includes("open")||s.includes("submitted"))return "status-open";
  if(s.includes("closed")||s.includes("draft")||s.includes("awaited")||s.includes("interested"))return "status-draft";
  return "status-published";
}
export function StatusBadge({status}:{status:string}){
  return <span className={`badge ${statusClass(status)}`}>{status}</span>;
}

/** Corrigendum guard badge (BidPrime/BidNet pattern): visible only when a corrigendum is linked. */
export function CorrigendumBadge({tender}:{tender:Tender}){
  if(!tender.corrigendums.length) return null;
  return <span className="badge bg-red-50 text-crimson">⚠ Corrigendum ×{tender.corrigendums.length}</span>;
}

/** Department & market intelligence strip. Figures are computed from the labelled sample set, never presented as live market totals. */
export function DepartmentStrip(){
  return <section aria-label="Department and market intelligence" className="card p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-bold text-lg">Department &amp; market intelligence</h2>
      
    </div>
    <p className="text-sm text-muted mt-1">Which departments are procuring, where, and at what value.</p>
    <div className="grid sm:grid-cols-3 gap-3 mt-4">
      <div className="border border-line rounded-card p-3"><div className="mono text-2xl font-bold">{tenders.length}</div><div className="text-xs text-muted">Active tenders</div></div>
      <div className="border border-line rounded-card p-3"><div className="mono text-2xl font-bold">{fmtPKR(totalSampleVolume)}</div><div className="text-xs text-muted">Bidding volume</div></div>
      <div className="border border-line rounded-card p-3"><div className="mono text-2xl font-bold">{tenders.filter(t=>t.matchScore>=80).length}</div><div className="text-xs text-muted">High AI matches (80%+)</div></div>
    </div>
    <div className="overflow-x-auto mt-4"><table>
      <thead><tr><th>Procuring department</th><th>Province</th><th>Tenders</th><th>Volume</th></tr></thead>
      <tbody>{departmentIntelligence.map(d=><tr key={d.department}>
        <td><b>{d.department}</b></td><td>{d.provinces.join(", ")}</td>
        <td className="mono">{d.count}</td><td className="mono">{fmtPKR(d.volume)}</td></tr>)}</tbody>
    </table></div>
    <p className="text-xs text-muted mt-3">Live view will rank NHA, C&amp;W, Local Government, WAPDA, Irrigation and other agencies by verified award volume.</p>
  </section>;
}


/** Compact PKR for ranked rows: PKR 92.0M / PKR 1.2B / PKR 500K. Exact figure stays in the tooltip. */
export function fmtCompactPKR(n:number){
  if(Math.abs(n)>=1e9) return "PKR "+(n/1e9).toFixed(1)+"B";
  if(Math.abs(n)>=1e6) return "PKR "+(n/1e6).toFixed(1)+"M";
  if(Math.abs(n)>=1e3) return "PKR "+Math.round(n/1e3)+"K";
  return fmtPKR(n);
}

export type RankedItem={key:string;label:string;meta?:string;count:number;barValue:number;display:string;tip:string};

/**
 * Plausible-style inside-text horizontal bar list: no separate progress track —
 * a soft translucent fill sits behind the row text, proportional to the top item.
 * Exact figures live in a hover/focus/tap tooltip so rows stay single-line on mobile.
 */
export function RankedBarList({title,subtitle,ariaLabel,leftHeader,items,footer,tone="emerald"}:{
  title:string;subtitle?:string;ariaLabel:string;leftHeader:string;items:RankedItem[];footer?:string;tone?:"emerald"|"indigo";
}){
  const max=Math.max(1,...items.map(i=>i.barValue));
  return <section aria-label={ariaLabel} className={`card tp-ranked-card tp-rank-${tone} p-4`}>
    <div className="flex items-center justify-between gap-2"><h2 className="font-bold">{title}</h2></div>
    {subtitle?<p className="text-xs text-muted mt-0.5">{subtitle}</p>:null}
    <div className="tp-rank-head" aria-hidden="true"><span>{leftHeader}</span><span className="tp-rank-head-right"><span>Tenders</span><span>Demand</span></span></div>
    <ul className="tp-rank-list">{items.map(i=><li key={i.key}>
      <div className="tp-rank-row" tabIndex={0} role="note" aria-label={`${i.label}${i.meta?`, ${i.meta}`:""} — ${i.count} tender${i.count===1?"":"s"}, ${i.tip}`}>
        <span className="tp-rank-fill" style={{width:Math.max(4,Math.round(i.barValue/max*100))+"%"}} aria-hidden="true"/>
        <span className="tp-rank-label">{i.label}{i.meta?<span className="tp-rank-meta">{" \u2022 "}{i.meta}</span>:null}</span>
        <span className="tp-rank-count mono">{i.count} tender{i.count===1?"":"s"}</span>
        <span className="tp-rank-value mono">{i.display}</span>
        <span className="tp-rank-tip mono" aria-hidden="true">{i.tip}</span>
      </div>
    </li>)}</ul>
    {footer?<p className="tp-rank-footer">{footer}</p>:null}
  </section>;
}

/** Regional demand analytics by province — inside-text ranked bar list. */
export function RegionalAnalytics(){
  const items=[...regionalAnalytics].sort((a,b)=>b.volume-a.volume).map(r=>({
    key:r.province,label:r.province,
    meta:[r.topCategory!=="\u2014"?r.topCategory:null,r.closingSoon?`${r.closingSoon} closing soon`:null,r.corrigendums?`${r.corrigendums} corrigendum`:null].filter(Boolean).join(" \u00b7 ")||undefined,
    count:r.count,barValue:r.volume,display:fmtCompactPKR(r.volume),
    tip:`Total: ${fmtPKR(r.volume)} | Avg: ${fmtPKR(r.count?Math.round(r.volume/r.count):0)}`,
  }));
  return <RankedBarList title="Regional demand" ariaLabel="Regional demand analytics" leftHeader="Region" items={items}
    footer="Live ranking updates after verified PPRA / EPADS / newspaper ingestion."/>;
}

/** Historical award/result tracking (BidAssist pattern) — placeholder workflow, sample-labelled, no winner claimed. */
export function AwardTracking(){
  return <section aria-label="Award and result tracking" className="card p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-bold text-lg">Award &amp; result tracking</h2>
      
    </div>
    <p className="text-sm text-muted mt-1">Track evaluation, award and result notices against tenders you bid on. </p>
    <div className="overflow-x-auto mt-3"><table>
      <thead><tr><th>Tender</th><th>Department</th><th>Status</th><th>Note</th></tr></thead>
      <tbody>{awardTracking.map(a=><tr key={a.id}><td><b>{a.tender}</b></td><td>{a.department}</td>
        <td><StatusBadge status={a.status}/></td><td className="text-muted">{a.note}</td></tr>)}</tbody>
    </table></div>
  </section>;
}

/** Department demand — inside-text ranked bar list (indigo tint). */
export function DepartmentAnalytics(){
  const items=departmentIntelligence.map(d=>({
    key:d.department,label:d.department,meta:d.provinces.join(", "),
    count:d.count,barValue:d.volume,display:fmtCompactPKR(d.volume),
    tip:`Total: ${fmtPKR(d.volume)} | Avg: ${fmtPKR(Math.round(d.volume/d.count))}`,
  }));
  return <RankedBarList title="Department demand" ariaLabel="Department demand analytics" leftHeader="Department / Region" tone="indigo" items={items}
    footer="Live ranking: NHA, C&W, Local Govt, WAPDA, Irrigation, PHED after verified ingestion."/>;
}

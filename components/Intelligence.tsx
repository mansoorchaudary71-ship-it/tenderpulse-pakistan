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
  return <span className="badge bg-red-50 text-crimson">⚠ Corrigendum ×{tender.corrigendums.length} — deadline/scope changed</span>;
}

/** Department & market intelligence strip. Figures are computed from the labelled sample set, never presented as live market totals. */
export function DepartmentStrip(){
  return <section aria-label="Department and market intelligence" className="card p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-bold text-lg">Department &amp; market intelligence</h2>
      <span className="badge bg-amber-50 text-amber2">SAMPLE DATA</span>
    </div>
    <p className="text-sm text-muted mt-1">Which departments are procuring, where, and at what value — computed from the preview sample below. Live counters replace these after verified PPRA / EPADS / newspaper ingestion.</p>
    <div className="grid sm:grid-cols-3 gap-3 mt-4">
      <div className="border border-line rounded-card p-3"><div className="mono text-2xl font-bold">{tenders.length}</div><div className="text-xs text-muted">Active sample tenders</div></div>
      <div className="border border-line rounded-card p-3"><div className="mono text-2xl font-bold">{fmtPKR(totalSampleVolume)}</div><div className="text-xs text-muted">Sample bidding volume</div></div>
      <div className="border border-line rounded-card p-3"><div className="mono text-2xl font-bold">{tenders.filter(t=>t.matchScore>=80).length}</div><div className="text-xs text-muted">High AI matches (80%+)</div></div>
    </div>
    <div className="overflow-x-auto mt-4"><table>
      <thead><tr><th>Procuring department (sample)</th><th>Province</th><th>Tenders</th><th>Volume</th></tr></thead>
      <tbody>{departmentIntelligence.map(d=><tr key={d.department}>
        <td><b>{d.department}</b></td><td>{d.provinces.join(", ")}</td>
        <td className="mono">{d.count}</td><td className="mono">{fmtPKR(d.volume)}</td></tr>)}</tbody>
    </table></div>
    <p className="text-xs text-muted mt-3">Live view will rank NHA, C&amp;W, Local Government, WAPDA, Irrigation and other agencies by verified award volume.</p>
  </section>;
}

/** Regional demand analytics by province (ConstructConnect/Dodge pattern), sample-derived. */
export function RegionalAnalytics(){
  const max=Math.max(1,...regionalAnalytics.map(r=>r.volume));
  return <section aria-label="Regional demand analytics" className="card p-4">
    <div className="flex items-center justify-between gap-2"><h2 className="font-bold">Regional demand</h2><span className="badge bg-amber-50 text-amber2">SAMPLE</span></div>
    <div className="space-y-3 mt-3">{regionalAnalytics.map(r=><div key={r.province}>
      <div className="flex justify-between text-xs"><span className="font-semibold">{r.province}</span>
      <span className="mono">{r.count} tender{r.count===1?"":"s"} · {fmtPKR(r.volume)}</span></div>
      <div className="h-2 bg-slate-100 rounded mt-1"><div className="h-2 rounded bg-emerald2" style={{width:Math.round(r.volume/max*100)+"%"}}/></div>
      <div className="text-[11px] text-muted mt-0.5">{r.topCategory}{r.closingSoon?` · ${r.closingSoon} closing soon`:""}{r.corrigendums?` · ${r.corrigendums} corrigendum`:""}</div>
    </div>)}</div>
  </section>;
}

/** Historical award/result tracking (BidAssist pattern) — placeholder workflow, sample-labelled, no winner claimed. */
export function AwardTracking(){
  return <section aria-label="Award and result tracking" className="card p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-bold text-lg">Award &amp; result tracking</h2>
      <span className="badge bg-amber-50 text-amber2">SAMPLE PLACEHOLDER</span>
    </div>
    <p className="text-sm text-muted mt-1">Track evaluation, award and result notices against tenders you bid on. Records below are workflow samples only.</p>
    <div className="overflow-x-auto mt-3"><table>
      <thead><tr><th>Tender</th><th>Department</th><th>Status</th><th>Note</th></tr></thead>
      <tbody>{awardTracking.map(a=><tr key={a.id}><td><b>{a.tender}</b></td><td>{a.department}</td>
        <td><StatusBadge status={a.status}/></td><td className="text-muted">{a.note}</td></tr>)}</tbody>
    </table></div>
  </section>;
}

/** Department demand bars (ConstructConnect/Dodge pattern), sample-derived. */
export function DepartmentAnalytics(){
  const max=Math.max(1,...departmentIntelligence.map(d=>d.volume));
  return <section aria-label="Department demand analytics" className="card p-4">
    <div className="flex items-center justify-between gap-2"><h2 className="font-bold">Department demand</h2><span className="badge bg-amber-50 text-amber2">SAMPLE</span></div>
    <div className="space-y-3 mt-3">{departmentIntelligence.map(d=><div key={d.department}>
      <div className="flex justify-between text-xs gap-2"><span className="font-semibold">{d.department}</span>
      <span className="mono">{d.count} · {fmtPKR(d.volume)}</span></div>
      <div className="h-2 bg-slate-100 rounded mt-1"><div className="h-2 rounded bg-indigo2" style={{width:Math.round(d.volume/max*100)+"%"}}/></div>
      <div className="text-[11px] text-muted mt-0.5">Avg {fmtPKR(Math.round(d.volume/d.count))} · {d.provinces.join(", ")}</div>
    </div>)}</div>
    <p className="text-[11px] text-muted mt-2">Live ranking: NHA, C&amp;W, Local Govt, WAPDA, Irrigation, PHED after verified ingestion.</p>
  </section>;
}

import {tenders,sampleNote} from "@/lib/data";import Link from "next/link";import {CorrigendumBadge,MatchBadge,StatusBadge} from "@/components/Intelligence";
export default function TenderPreview(){return <div className="card specimen overflow-hidden"><div className="px-4 py-3 border-b border-line flex justify-between"><b>Live tender preview</b><span className="badge bg-amber-50 text-amber2">SAMPLE DATA</span></div>
<p className="px-4 py-2 text-xs text-muted bg-slate-50">{sampleNote}</p>
<div className="overflow-x-auto"><table><thead><tr><th>Source</th><th>Tender</th><th>District</th><th>PEC</th><th>Closing</th><th>Estimated cost / CDR</th></tr></thead>
<tbody>{tenders.map(t=><tr key={t.id}><td><span className="badge bg-emerald-50 text-emerald2">{t.source}</span></td>
<td><b>{t.title}</b><div className="font-urdu text-muted" dir="rtl" lang="ur">{t.titleUrdu}</div><span className="badge bg-indigo-50 text-indigo2 tabular-data">{t.pecCodes.join(" · ")}</span> <StatusBadge status={t.status}/> <MatchBadge tender={t}/> <CorrigendumBadge tender={t}/></td>
<td>{t.district}, {t.province}</td><td className="mono">{t.pecCategory}</td>
<td className="mono text-crimson font-bold">{new Date(t.closing).toLocaleDateString("en-PK")}</td>
<td className="relative"><span className="blur-sm select-none mono">PKR 00,000,000 · CDR 0</span>
<Link href="/pricing" className="absolute inset-0 flex items-center justify-center text-xs font-bold text-emerald2 bg-white/60">🔒 Unlock with 7-day trial</Link></td></tr>)}</tbody></table></div></div>}

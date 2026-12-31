import PublicShell from "@/components/PublicShell";import TenderPreview from "@/components/TenderPreview";import Link from "next/link";import {AwardTracking,DepartmentStrip,RegionalAnalytics} from "@/components/Intelligence";
export default function Home(){const faq={"@context":"https://schema.org","@type":"FAQPage",mainEntity:[{"@type":"Question",name:"Which sources are covered?",acceptedAnswer:{"@type":"Answer",text:"Federal and provincial PPRA, EPADS and major newspaper tender notices, after ingestion is connected and verified."}},{"@type":"Question",name:"Is this a government website?",acceptedAnswer:{"@type":"Answer",text:"No. It is an independent intelligence service. Always verify from the official notice."}}]};
return <PublicShell><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(faq)}}/>
<section className="max-w-7xl mx-auto px-4 py-14 grid lg:grid-cols-2 gap-10 items-center">
<div><span className="badge bg-emerald-50 text-emerald2">🇵🇰 For PEC contractors C-A to C-6</span>
<h1 className="text-4xl md:text-5xl font-extrabold leading-tight mt-4">Never miss a Pakistan construction tender again.</h1>
<p className="text-muted text-lg mt-4">PPRA, EPADS and newspaper tenders — Dawn, Jang, Nawaiwaqt, Express — structured with estimated cost, CDR, PEC codes and closing countdowns, matched to your firm.</p>
<div className="flex gap-3 mt-6"><Link className="btn" href="/pricing">Start 7-Day Free Trial</Link><Link className="btn-ghost" href="/dashboard">View Dashboard</Link></div>
<ul className="mt-6 space-y-2 text-sm"><li>✓ Emerald = matched & active · <span className="text-amber2 font-bold">Amber = closing soon</span> · <span className="text-crimson font-bold">Crimson = deadline risk</span></li>
<li>✓ Auto 2% / 5% CDR calculation in JetBrains Mono tabular figures</li><li>✓ Urdu newspaper headline + original cutout proof</li></ul></div>
<TenderPreview/></section>
<section className="max-w-7xl mx-auto px-4 pb-14 grid md:grid-cols-3 gap-4">
{[["Portal Scout","Federal/provincial PPRA + EPADS listings, deduplicated by tender ID."],["E-Paper Vision","Newspaper tender ads detected, cropped and stored as proof."],["Bid Room","Kanban from Interested to Submitted, with CDR-ready tracking."]].map(([t,d])=><div key={t} className="card p-5 border-t-4 border-t-emerald2"><h2 className="font-bold text-lg">{t}</h2><p className="text-muted mt-2">{d}</p></div>)}
</section>
<section className="max-w-7xl mx-auto px-4 pb-14 grid lg:grid-cols-[1fr_340px] gap-4"><DepartmentStrip/><RegionalAnalytics/></section>
<section className="max-w-7xl mx-auto px-4 pb-14"><AwardTracking/></section></PublicShell>}

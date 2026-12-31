import PublicShell from "@/components/PublicShell";import HomeHero from "@/components/HomeHero";import {AwardTracking,DepartmentStrip,RegionalAnalytics} from "@/components/Intelligence";
export default function Home(){const faq={"@context":"https://schema.org","@type":"FAQPage",mainEntity:[{"@type":"Question",name:"Which sources are covered?",acceptedAnswer:{"@type":"Answer",text:"Federal and provincial PPRA, EPADS and major newspaper tender notices, after ingestion is connected and verified."}},{"@type":"Question",name:"Is this a government website?",acceptedAnswer:{"@type":"Answer",text:"No. It is an independent intelligence service. Always verify from the official notice."}}]};
return <PublicShell><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(faq)}}/>
<HomeHero/>
<section className="max-w-7xl mx-auto px-4 pb-14 grid lg:grid-cols-[1fr_340px] gap-4"><DepartmentStrip/><RegionalAnalytics/></section>
<section className="max-w-7xl mx-auto px-4 pb-14"><AwardTracking/></section></PublicShell>}

import Link from "next/link";
import PublicShell from "@/components/PublicShell";
import { pageMeta } from "@/components/CompanyPage";
import { provinces, categories } from "@/lib/data";
export const metadata = pageMeta("Sitemap", "Every public page on TenderPulse Pakistan: tenders by province and category, pricing, company pages, FAQ and help.", "/sitemap");
const groups: [string, [string, string][]][] = [
  ["Main", [["/", "Home"], ["/pricing", "Pricing"], ["/dashboard", "Dashboard"], ["/faq", "FAQ"], ["/help", "Help Center"]]],
  ["Provinces", provinces.map(p => [`/tenders/${p.toLowerCase()}`, `${p} tenders`] as [string, string])],
  ["Categories", categories.map(c => [`/tenders/category/${c.slug}`, c.name] as [string, string])],
  ["Company", [["/about", "About"], ["/contact", "Contact"], ["/methodology", "Methodology"], ["/sources", "Sources"], ["/submit-tender", "Submit a Tender"]]],
  ["Legal", [["/privacy-policy", "Privacy Policy"], ["/terms", "Terms"], ["/cookie-policy", "Cookie Policy"], ["/disclaimer", "Disclaimer"], ["/takedown", "Report / Takedown"]]],
];
export default function Page() {
  return <PublicShell><section className="max-w-4xl mx-auto px-4 py-12">
    <nav aria-label="Breadcrumb" className="text-sm text-muted mb-4"><Link href="/" className="inline-block py-1.5 hover:underline">Home</Link> / <span aria-current="page">Sitemap</span></nav>
    <h1 className="text-4xl font-bold">Sitemap</h1>
    <p className="text-muted mt-4 leading-7">Every public page in one place. Search engines use the XML version at <Link className="underline" href="/sitemap.xml">/sitemap.xml</Link>.</p>
    <div className="grid md:grid-cols-2 gap-6 mt-8">
      {groups.map(([g, links]) => <div key={g} className="card p-5"><h2 className="font-bold text-lg">{g}</h2>
        <ul className="mt-3 space-y-2">{links.map(([href, label]) => <li key={href}><Link className="inline-block py-1.5 text-emerald2 hover:underline" href={href}>{label}</Link></li>)}</ul></div>)}
    </div>
  </section></PublicShell>;
}

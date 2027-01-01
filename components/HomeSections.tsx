import Link from "next/link";
import { brand } from "@/config/brand";
import { FeatureCards } from "@/components/HomeHero";

/*
  Public homepage sections merged into the dashboard homepage ("/" is the
  Command Center). Order below the dashboard: how it works (numbered
  cards), estimation tools, browse by province/category, pricing CTA,
  FAQ. Every button/link routes to a real page or anchor.
*/
const provinces = ["Punjab", "Sindh", "KPK", "Balochistan", "Islamabad"];
const categories: [string, string][] = [
  ["/tenders/category/roads-bridges", "Roads & Bridges"],
  ["/tenders/category/buildings", "Buildings"],
  ["/tenders/category/water-supply-sewerage", "Water Supply & Sewerage"],
  ["/tenders/category/solar-electrical", "Solar & Electrical"],
  ["/tenders/category/consultancy", "Consultancy"],
];
const tools: [string, string, string][] = [
  ["/dashboard/tools#cdr", "CDR Calculator", "2% / 3% / 5% earnest money on any estimated cost, with PEC category check."],
  ["/dashboard/tools#pec", "PEC Code Lookup", "Specialization codes CE01, CE09, EE04 and category limits — verify with PEC."],
  ["/dashboard/tools#boq", "BOQ Estimator", "Concrete mix, brickwork, road earthwork and asphalt quantities."],
];
const faqs: [string, string][] = [
  ["Which sources are covered?", "Federal and provincial PPRA, EPADS and major newspaper tender notices, after ingestion is connected and verified."],
  ["Is this a government website?", "No. It is an independent intelligence service. Always verify from the official notice."],
  ["How does the 7-day free trial work?", "Create an account, set your PEC category, codes and districts, and matched tenders with closing-soon and corrigendum alerts appear in this Command Center."],
];

export default function HomeSections() {
  return (
    <div className="mt-8 space-y-8">
      <section aria-label="How TenderPulse Pakistan works">
        <h2 className="text-[20px] font-bold tracking-tight text-[#102B3F]">How TenderPulse works</h2>
        <p className="mt-1 text-sm text-[#64748B]">Portal listings and newspaper notices, matched to your PEC profile, tracked to submission.</p>
        <div className="mt-4"><FeatureCards /></div>
      </section>

      <section aria-label="Civil estimation tools" className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[17px] font-bold text-[#102B3F]">Civil Estimation Tools</h2>
          <Link className="inline-block py-2 text-[12.5px] font-bold text-[#2563EB] hover:underline" href="/dashboard/tools">Open all tools →</Link>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {tools.map(([href, title, desc]) => (
            <Link key={href} href={href} className="group rounded-[14px] border border-[#E2E8F0] bg-[#F8FAFC] p-4 transition hover:-translate-y-0.5 hover:border-[#2563EB] hover:bg-white">
              <b className="text-[14.5px] text-[#102B3F] group-hover:text-[#2563EB]">{title}</b>
              <span className="mt-1 block text-[12.5px] leading-relaxed text-[#64748B]">{desc}</span>
              <span className="mt-2.5 inline-block text-[12.5px] font-bold text-[#2563EB]">Open tool →</span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-label="Browse tenders" className="card p-5">
        <h2 className="text-[17px] font-bold text-[#102B3F]">Browse tenders</h2>
        <p className="mt-3 text-[11px] font-bold uppercase tracking-[.12em] text-[#94A3B8]">By province</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {provinces.map((p) => (
            <Link key={p} href={`/tenders/${p.toLowerCase()}`} className="inline-flex min-h-10 items-center rounded-full border border-[#DCE5EC] bg-white px-4 text-[13px] font-semibold text-[#102B3F] transition hover:border-[#2563EB] hover:text-[#2563EB]">{p} tenders</Link>
          ))}
        </div>
        <p className="mt-4 text-[11px] font-bold uppercase tracking-[.12em] text-[#94A3B8]">By category</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {categories.map(([href, label]) => (
            <Link key={href} href={href} className="inline-flex min-h-10 items-center rounded-full border border-[#DCE5EC] bg-white px-4 text-[13px] font-semibold text-[#102B3F] transition hover:border-[#2563EB] hover:text-[#2563EB]">{label}</Link>
          ))}
        </div>
      </section>

      <section aria-label="Pricing" className="overflow-hidden rounded-[18px] bg-[linear-gradient(120deg,#102B3F,#0B3B34)] p-6 text-white sm:p-8">
        <div className="flex flex-wrap items-center gap-5">
          <div className="min-w-[240px] flex-1">
            <h2 className="text-[22px] font-bold leading-tight !text-white">Win-Win Pricing for PEC contractors</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-200">Starter, Pro Contractor and Enterprise — 7-day free trial, pay by Raast, JazzCash, EasyPaisa or bank transfer. Launch placeholder prices, final pricing confirmed before charging.</p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link className="inline-flex min-h-11 items-center rounded-full bg-[#2563EB] px-5 text-[13.5px] font-bold text-white shadow-[0_10px_24px_-10px_rgba(37,99,235,.9)] transition hover:-translate-y-0.5 hover:brightness-110" href="/signup">Start 7-Day Free Trial</Link>
            <Link className="inline-flex min-h-11 items-center rounded-full border border-white/35 bg-white/10 px-5 text-[13.5px] font-bold text-white transition hover:bg-white/20" href="/pricing">See pricing</Link>
            <a className="inline-flex min-h-11 items-center rounded-full border border-white/35 bg-white/10 px-5 text-[13.5px] font-bold text-white transition hover:bg-white/20" href={brand.whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp us</a>
          </div>
        </div>
      </section>

      <section aria-label="Frequently asked questions">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[20px] font-bold tracking-tight text-[#102B3F]">Frequently asked questions</h2>
          <Link className="inline-block py-2 text-[12.5px] font-bold text-[#2563EB] hover:underline" href="/faq">All FAQs →</Link>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {faqs.map(([q, a]) => (
            <article key={q} className="card p-5">
              <h3 className="text-[14.5px] font-bold text-[#102B3F]">{q}</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#64748B]">{a}</p>
            </article>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <Link className="btn-ghost" href="/about">About</Link>
          <Link className="btn-ghost" href="/methodology">Methodology</Link>
          <Link className="btn-ghost" href="/sources">Sources</Link>
          <Link className="btn-ghost" href="/help">Help Center</Link>
          <Link className="btn-ghost" href="/contact">Contact</Link>
        </div>
      </section>
    </div>
  );
}

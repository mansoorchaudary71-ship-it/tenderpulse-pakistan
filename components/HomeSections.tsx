import Link from "next/link";

/*
  Command Center cleanup (Phase 2): non-essential homepage blocks moved to
  their dedicated pages. This compact strip only routes to them — How it
  works (/methodology), Civil Tools (/dashboard/tools), Browse tenders
  (/tenders/…), Pricing (/pricing), FAQ (/faq). No functionality removed.
*/
const links: [string, string, string][] = [
  ["/methodology", "How TenderPulse works", "Sources, matching and verification"],
  ["/dashboard/tools", "Civil Estimation Tools", "CDR, PEC lookup and BOQ estimator"],
  ["/tenders/punjab", "Browse tenders", "By province and category"],
  ["/pricing", "Pricing & free trial", "Plans for PEC contractors"],
  ["/faq", "FAQs & help", "Sources, trial and support"],
];

export default function HomeSections() {
  return (
    <section aria-label="Explore TenderPulse" className="card mt-6 p-4 sm:p-5">
      <h2 className="text-[15px] font-bold text-[#1C2B43]">Explore</h2>
      <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        {links.map(([href, title, desc]) => (
          <Link key={href} href={href}
            className="group flex min-h-[76px] flex-col justify-center rounded-[14px] border border-[#E7ECF3] bg-white p-3.5 transition hover:-translate-y-0.5 hover:border-[#E7ECF3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9CFFB]/60">
            <b className="text-[13.5px] leading-snug text-[#1C2B43] group-hover:text-[#526176]">{title}</b>
            <span className="mt-1 text-[12px] leading-snug text-[#8995A7]">{desc}</span>
          </Link>
        ))}
      </div>
      <div className="mt-3.5 flex flex-wrap gap-2">
        {[["/about", "About"], ["/sources", "Sources"], ["/help", "Help Center"], ["/contact", "Contact"], ["/signup", "Start 7-Day Free Trial"]].map(([href, label]) => (
          <Link key={href} href={href} className="btn-ghost">{label}</Link>
        ))}
      </div>
    </section>
  );
}

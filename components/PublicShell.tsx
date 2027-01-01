"use client";
import Link from "next/link";
import { brand } from "@/config/brand";
import AuthStatus from "@/components/AuthStatus";
import { LanguageToggle, useLanguage } from "@/lib/i18n";
import { SkeletonHandoff } from "@/components/Transitions";
import HeaderSearch from "@/components/HeaderSearch";
import { ContactIconButtons, LogoMark } from "@/components/ContactIcons";

const provinces = ["Punjab", "Sindh", "KPK", "Balochistan", "Islamabad"];
const categories: [string, string][] = [
  ["/tenders/category/roads-bridges", "Roads & Bridges"],
  ["/tenders/category/buildings", "Buildings"],
  ["/tenders/category/water-supply-sewerage", "Water Supply & Sewerage"],
  ["/tenders/category/solar-electrical", "Solar & Electrical"],
  ["/tenders/category/consultancy", "Consultancy"],
];
const company: [string, string][] = [
  ["/about", "About"], ["/contact", "Contact"], ["/methodology", "Methodology"],
  ["/sources", "Sources"], ["/submit-tender", "Submit a Tender"], ["/faq", "FAQ"], ["/help", "Help Center"], ["/sitemap", "Sitemap"],
];
const legal: [string, string][] = [
  ["/privacy-policy", "Privacy Policy"], ["/terms", "Terms"],
  ["/cookie-policy", "Cookie Policy"], ["/disclaimer", "Disclaimer"],
  ["/takedown", "Report / Takedown"],
];

function Col({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <b className="text-white">{title}</b>
      {links.map(([href, label]) => (
        <p key={href} className="mt-1"><Link className="inline-block py-1.5 hover:text-white hover:underline" href={href}>{label}</Link></p>
      ))}
    </div>
  );
}

export default function PublicShell({ children }: { children: React.ReactNode }) {
  const { t } = useLanguage();
  return (
    <div className="pb-[76px] md:pb-0">
      <header className="bg-white border-b border-line sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-3 py-3 flex items-center justify-between gap-2 sm:px-4 sm:gap-4">
          <Link href="/" aria-label={`${brand.name} — homepage`} className="font-head flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-[12px] font-bold text-[15px] min-[430px]:text-lg outline-none transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-emerald-600/60"><LogoMark size={38} /><span className="inline-block align-middle leading-[1.05]"><span className="block sm:inline">TenderPulse</span> <span className="block sm:inline">Pakistan</span></span></Link>
          <nav className="hidden md:flex gap-5 text-sm font-semibold text-muted" aria-label="Main">
            <Link href="/tenders/punjab">{t("navTenders")}</Link>
            <span className="tools-menu"><Link href="/dashboard/tools">Tools ▾</Link><span className="tools-dropdown tp-origin-menu-left"><Link href="/dashboard/tools#cdr">CDR Calculator</Link><Link href="/dashboard/tools#pec">PEC Lookup</Link><Link href="/dashboard/tools#boq">BOQ Estimator</Link><Link href="/dashboard/bid-room">Bid Room</Link></span></span>
            <Link href="/pricing">{t("navPricing")}</Link>
            <Link href="/contact">{t("navContact")}</Link>
          </nav>
          <div className="flex shrink-0 gap-1.5 items-center sm:gap-2"><HeaderSearch /><LanguageToggle />
            <Link className="btn-ghost hidden sm:inline-block" href="/dashboard">{t("navDashboard")}</Link>
            <AuthStatus />
          </div>
        </div>
        <div className="h-1" style={{background:"linear-gradient(90deg,#102B3F,#087F65)"}} />
      </header>
      <main id="main"><SkeletonHandoff>{children}</SkeletonHandoff></main>
      <footer className="bg-navy text-slate-200 mt-16">
        <div className="max-w-7xl mx-auto px-4 py-10 grid sm:grid-cols-2 lg:grid-cols-5 gap-8 text-sm">
          <div>
            <Link href="/" aria-label={`${brand.name} — homepage`} className="flex items-center gap-2.5 rounded-[12px] font-bold text-white outline-none transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-white/70"><LogoMark size={40} /><span>{brand.name}</span></Link>
            <p className="mt-2 text-slate-300 leading-6">Independent tender intelligence by {brand.owner}. Not a government department. Always verify from the official notice.</p>
            <div className="mt-4">
              <ContactIconButtons variant="dark" />
              <p className="mt-3 text-[13px] leading-6 text-slate-300">
                <a className="inline-block py-1.5 font-semibold text-white hover:underline" href={brand.whatsapp} target="_blank" rel="noopener noreferrer">{brand.phone}</a>
                <br />
                <a className="inline-block break-all py-1.5 hover:text-white hover:underline" href={`mailto:${brand.supportEmail}`}>{brand.supportEmail}</a>
              </p>
            </div>
          </div>
          <Col title="Provinces" links={provinces.map(p => [`/tenders/${p.toLowerCase()}`, `${p} tenders`] as [string, string])} />
          <Col title="Categories" links={categories} />
          <Col title="Company" links={company} />
          <Col title="Legal" links={legal} />
        </div>
        <div className="border-t border-white/10">
          <div className="max-w-7xl mx-auto px-4 py-4 text-xs text-slate-300 flex flex-wrap gap-2 justify-between">
            <span>© 2026 {brand.name}. </span>
            <span>PPRA · EPADS · Jang · Dawn · Nawaiwaqt · Express</span>
          </div>
        </div>
      </footer>
      <div className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-white border-t border-line p-3 flex gap-2"><Link className="btn flex-1 text-center" href="/pricing">7-Day Free Trial</Link><a className="btn-ghost flex-1 text-center" href={brand.whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp</a></div>
    </div>
  );
}

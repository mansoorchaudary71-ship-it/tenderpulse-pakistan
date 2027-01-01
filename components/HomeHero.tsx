"use client";
import Link from "next/link";
import TenderPreview from "@/components/TenderPreview";
import { useLanguage } from "@/lib/i18n";
import heroImg from "@/public/hero-pakistan.svg";
import robotImg from "@/public/ai-robot.svg";

export default function HomeHero() {
  const { t } = useLanguage();
  // Each card links to its own working page. Use next/link (never a raw
  // <a href="/...">) so the GitHub Pages basePath (/tenderpulse-pakistan)
  // is prepended — a raw absolute href 404s on the preview.
  // Small Text-style numbered alternating cards — black type, ONE emerald
  // colour family across all three, only the shade shifts slightly per card.
  const feats = [
    { title: t("feat1t"), desc: t("feat1d"), href: "/dashboard", cta: t("feat1b"), img: heroImg.src, glyph: "◎", chips: ["PPRA", "EPADS", "PEC codes"], card: "linear-gradient(135deg,#07151F 0%,#0A2531 58%,#07332A 100%)", grad: "linear-gradient(135deg,#04140F,#065F46)", accent: "#34D399", tint: "rgba(52,211,153,.14)", pos: "50% 42%" },
    { title: t("feat2t"), desc: t("feat2d"), href: "/sources", cta: t("feat2b"), img: robotImg.src, glyph: "▤", chips: ["Jang", "Dawn", "Nawaiwaqt", "Express"], card: "linear-gradient(135deg,#050D14 0%,#0B2233 58%,#064E3B 100%)", grad: "linear-gradient(135deg,#03110D,#047857)", accent: "#2DD4BF", tint: "rgba(45,212,191,.13)", pos: "50% 50%" },
    { title: t("feat3t"), desc: t("feat3d"), href: "/dashboard/bid-room", cta: t("feat3b"), img: heroImg.src, glyph: "▦", chips: ["Kanban", "CDR", "Deadlines"], card: "linear-gradient(135deg,#081A26 0%,#0A2E2A 58%,#052E22 100%)", grad: "linear-gradient(135deg,#051A12,#059669)", accent: "#6EE7B7", tint: "rgba(110,231,183,.13)", pos: "50% 68%" },
  ];
  return <>
    <section className="max-w-7xl mx-auto px-4 py-14 grid lg:grid-cols-2 gap-10 items-center">
      <div className="hero-rise min-w-0">
        <span className="badge bg-emerald-50 text-emerald2">{t("heroBadge")}</span>
        <h1 className="text-4xl md:text-5xl font-bold leading-tight mt-4">{t("heroTitle")}</h1>
        <p className="text-muted text-lg mt-4">{t("heroSub")}</p>
        <div className="flex gap-3 mt-6">
          <Link className="btn" href="/pricing">{t("heroTrial")}</Link>
          <Link className="btn-ghost" href="/dashboard">{t("heroViewDashboard")}</Link>
        </div>
        <ul className="mt-6 space-y-2 text-sm">
          <li>✓ {t("heroLegend")}</li>
          <li>✓ {t("heroCdr")}</li>
          <li>✓ {t("heroUrdu")}</li>
        </ul>
      </div>
      <div className="hero-slide min-w-0"><TenderPreview /></div>
    </section>
    <section className="mx-auto max-w-7xl space-y-4 px-3 pb-14 sm:px-4">
      {feats.map((f, i) => (
        <article key={f.title} className={`num-card overflow-hidden rounded-[14px] ${i % 2 ? "reveal-even" : "reveal-odd"}`} style={{ animationDelay: `${i * 0.12}s`, background: i % 2 ? "#FBFBEF" : "#C9E7A7" }}>
          <div className="grid grid-cols-[30px_33%_minmax(0,1fr)] items-stretch gap-2.5 p-3 sm:grid-cols-[52px_300px_minmax(0,1fr)] sm:gap-5 sm:p-5 lg:grid-cols-[58px_350px_minmax(0,1fr)]">
            <div className="pt-0.5 text-[19px] font-bold leading-none tracking-tight text-[#064E4B] sm:text-[27px]" style={{fontFamily:'"Arial Narrow","Plus Jakarta Sans",sans-serif'}} aria-hidden>0{i + 1}</div>
            <div className="relative min-h-[128px] overflow-hidden rounded-[7px] sm:min-h-[150px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f.img} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: f.pos }} />
              <span className="absolute bottom-2 left-2 rounded-full bg-[#064E4B]/95 px-2.5 py-1 text-[8px] font-bold uppercase tracking-wide text-white sm:bottom-3 sm:left-3 sm:px-3.5 sm:text-[10px]">{f.chips[0]}</span>
            </div>
            <div className="min-w-0 py-0.5 sm:py-1">
              <h2 className="text-[15px] font-bold uppercase leading-[1.15] tracking-[.01em] !text-[#064E4B] sm:text-[22px]" style={{fontFamily:'"Arial Narrow","Plus Jakarta Sans",sans-serif'}}>{f.title}</h2>
              <p className="mt-1.5 text-[11px] leading-[1.45] text-[#17352F] sm:mt-2 sm:max-w-[620px] sm:text-[14px]">{f.desc}</p>
              <div className="mt-2 flex flex-wrap gap-1.5 sm:mt-3 sm:gap-2">
                {f.chips.map((c) => <span key={c} className="rounded-full border border-[#4D7C63] px-2 py-[3px] text-[7px] font-bold uppercase tracking-wide text-[#064E4B] sm:px-3 sm:py-1 sm:text-[9px]">{c}</span>)}
              </div>
              <Link className="mt-2.5 inline-flex min-h-8 items-center rounded-full bg-[#064E4B] px-3.5 text-[11px] font-bold text-white transition hover:bg-[#087F65] sm:mt-3.5 sm:min-h-9 sm:px-5 sm:text-[13px]" href={f.href}>{f.cta}</Link>
            </div>
          </div>
        </article>
      ))}
    </section>
  </>;
}

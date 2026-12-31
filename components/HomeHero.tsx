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
  // Small Text-style numbered alternating image cards, TenderPulse colours.
  const feats = [
    { title: t("feat1t"), desc: t("feat1d"), href: "/dashboard", cta: t("feat1b"), img: heroImg.src, glyph: "◎", chips: ["PPRA", "EPADS", "PEC codes"], grad: "linear-gradient(135deg,#102B3F,#087F65)", accent: "#087F65", tint: "#ECFDF5" },
    { title: t("feat2t"), desc: t("feat2d"), href: "/sources", cta: t("feat2b"), img: robotImg.src, glyph: "▤", chips: ["Jang", "Dawn", "Nawaiwaqt", "Express"], grad: "linear-gradient(135deg,#102B3F,#B45309)", accent: "#D97706", tint: "#FFFBEB" },
    { title: t("feat3t"), desc: t("feat3d"), href: "/dashboard/bid-room", cta: t("feat3b"), img: heroImg.src, glyph: "▦", chips: ["Kanban", "CDR", "Deadlines"], grad: "linear-gradient(135deg,#102B3F,#6D28D9)", accent: "#7C3AED", tint: "#F5F3FF" },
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
    <section className="max-w-7xl mx-auto px-4 pb-14 space-y-5">
      {feats.map((f, i) => (
        <article key={f.title} className={`card num-card overflow-hidden !rounded-[22px] ${i % 2 ? "reveal-even" : "reveal-odd"}`} style={{ animationDelay: `${i * 0.12}s` }}>
          <div className={`flex flex-col ${i % 2 ? "md:flex-row-reverse" : "md:flex-row"}`}>
            <div className="relative min-h-[190px] shrink-0 overflow-hidden md:min-h-[240px] md:w-[42%]" style={{ background: f.grad }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f.img} alt="" className="absolute inset-0 h-full w-full object-cover opacity-80" />
              <span className="absolute inset-0" style={{ background: `linear-gradient(${i % 2 ? "270deg" : "90deg"},transparent 40%,rgba(16,43,63,.45))` }} />
              <span className="absolute start-4 top-4 grid h-11 w-11 place-items-center rounded-2xl bg-white/90 text-xl font-bold shadow-lg backdrop-blur" style={{ color: f.accent }} aria-hidden>{f.glyph}</span>
              <span className="mono absolute bottom-3 end-4 text-5xl font-bold text-white/35" aria-hidden>0{i + 1}</span>
            </div>
            <div className="relative flex flex-1 flex-col justify-center p-6 md:p-8">
              <span className="idx">0{i + 1} — TenderPulse</span>
              <h2 className="mt-1 text-2xl font-bold">{f.title}</h2>
              <p className="mt-2 max-w-xl text-muted">{f.desc}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {f.chips.map((c) => <span key={c} className="rounded-full px-3 py-1 text-xs font-bold" style={{ background: f.tint, color: f.accent }}>{c}</span>)}
              </div>
              <div className="mt-5">
                <Link className="btn" href={f.href}>{f.cta} <span aria-hidden>→</span></Link>
              </div>
            </div>
          </div>
        </article>
      ))}
    </section>
  </>;
}

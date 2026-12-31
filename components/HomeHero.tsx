"use client";
import Link from "next/link";
import TenderPreview from "@/components/TenderPreview";
import { useLanguage } from "@/lib/i18n";

export default function HomeHero() {
  const { t } = useLanguage();
  const feats: [string, string][] = [
    [t("feat1t"), t("feat1d")], [t("feat2t"), t("feat2d")], [t("feat3t"), t("feat3d")],
  ];
  return <>
    <section className="max-w-7xl mx-auto px-4 py-14 grid lg:grid-cols-2 gap-10 items-center">
      <div>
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
      <TenderPreview />
    </section>
    <section className="max-w-7xl mx-auto px-4 pb-14 grid md:grid-cols-3 gap-4">
      {feats.map(([title, desc]) => (
        <div key={title} className="card p-5 border-t-4 border-t-emerald2">
          <h2 className="font-bold text-lg">{title}</h2><p className="text-muted mt-2">{desc}</p>
        </div>
      ))}
    </section>
  </>;
}

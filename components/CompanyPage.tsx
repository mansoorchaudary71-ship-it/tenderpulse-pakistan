import Link from "next/link";
import PublicShell from "@/components/PublicShell";
import { brand } from "@/config/brand";

export type Section = { h: string; body: string[]; list?: string[] };
export type Faq = { q: string; a: string };

export function pageMeta(title: string, description: string, path: string) {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title: `${title} | ${brand.name}`, description, url: path, type: "website" as const },
    twitter: { card: "summary" as const, title: `${title} | ${brand.name}`, description },
  };
}

export default function CompanyPage({ title, intro, path, sections, faqs }: {
  title: string; intro: string; path: string; sections: Section[]; faqs: Faq[];
}) {
  const ld = [
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: brand.domain + "/" },
      { "@type": "ListItem", position: 2, name: title, item: brand.domain + path } ] },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map(f => ({
      "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
  ];
  return (
    <PublicShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <section className="max-w-3xl mx-auto px-4 py-12">
        <nav aria-label="Breadcrumb" className="text-sm text-muted mb-4">
          <Link href="/" className="inline-block py-1.5 hover:underline">Home</Link> <span aria-hidden="true">/</span> <span aria-current="page">{title}</span>
        </nav>
        <h1 className="text-4xl font-bold">{title}</h1>
        <p className="text-sm text-muted mt-2">Last updated: 31 December 2026</p>
        <p className="text-muted mt-5 leading-7">{intro}</p>
        {sections.map(s => (
          <div key={s.h} className="mt-9">
            <h2 className="text-2xl font-bold">{s.h}</h2>
            {s.body.map((para, i) => <p key={i} className="text-muted mt-3 leading-7">{para}</p>)}
            {s.list && <ul className="list-disc pl-6 mt-3 space-y-2 text-muted leading-7">{s.list.map(x => <li key={x}>{x}</li>)}</ul>}
          </div>
        ))}
        <div className="mt-12">
          <h2 className="text-2xl font-bold">Frequently asked questions</h2>
          {faqs.map(f => (
            <div key={f.q} className="card p-5 mt-4">
              <h3 className="font-bold">{f.q}</h3>
              <p className="text-muted mt-2 leading-7">{f.a}</p>
            </div>
          ))}
        </div>
        <div className="card p-5 mt-10 flex flex-wrap gap-3 items-center justify-between">
          <p className="font-semibold">Need help with {brand.short}?</p>
          <div className="flex flex-wrap gap-2">
            <a className="btn" href={brand.whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp</a>
            <a className="btn-ghost" href={`tel:${brand.phoneHref}`}>Call {brand.phone}</a>
            <a className="btn-ghost" href={`mailto:${brand.supportEmail}`}>Email us</a>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}

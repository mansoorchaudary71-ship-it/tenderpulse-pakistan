import AppShell from "@/components/AppShell";
import DashboardClient from "@/components/DashboardClient";
import HomeSections from "@/components/HomeSections";

/*
  Homepage = Command Center dashboard. Public sections (how it works,
  tools, browse, pricing, FAQ) are merged below the dashboard; every
  existing route (/dashboard, /pricing, /tenders/…, company pages)
  is preserved.
*/
export default function Home() {
  const faq = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      { "@type": "Question", name: "Which sources are covered?", acceptedAnswer: { "@type": "Answer", text: "Federal and provincial PPRA, EPADS and major newspaper tender notices, after ingestion is connected and verified." } },
      { "@type": "Question", name: "Is this a government website?", acceptedAnswer: { "@type": "Answer", text: "No. It is an independent intelligence service. Always verify from the official notice." } },
    ],
  };
  return (
    <AppShell title="Command Center">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faq) }} />
      <h1 className="sr-only">TenderPulse Pakistan — Command Center dashboard for PEC tender intelligence</h1>
      <DashboardClient />
      <HomeSections />
    </AppShell>
  );
}

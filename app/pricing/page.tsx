import PublicShell from "@/components/PublicShell";import PricingClient from "@/components/PricingClient";
export const metadata={title:"Pricing"};
export default function Page(){return <PublicShell><section className="max-w-6xl mx-auto px-4 py-14"><h1 className="text-4xl font-extrabold">Pricing for Pakistani contractors</h1><p className="text-muted mt-3 mb-8">7-day free trial. Pay by Raast, JazzCash, EasyPaisa or bank transfer.</p><PricingClient/></section></PublicShell>}

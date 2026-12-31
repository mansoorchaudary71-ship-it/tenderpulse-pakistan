import PublicShell from "@/components/PublicShell";
import PricingClient from "@/components/PricingClient";

export const metadata = {
  title: "Pricing — TenderPulse Pakistan",
  description:
    "Win-Win per-team-member pricing for Pakistani contractors. 7-day free trial, pay by Raast, JazzCash, EasyPaisa or bank transfer. Launch placeholder prices.",
};

export default function Page() {
  return (
    <PublicShell>
      <section className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
        <PricingClient />
      </section>
    </PublicShell>
  );
}

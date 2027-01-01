import PublicShell from "@/components/PublicShell";
import SubmitTenderClient from "@/components/SubmitTenderClient";

export const metadata = {
  title: "Submit a Tender — TenderPulse Pakistan",
  description:
    "Submit a Pakistan government tender lead for moderation. Published only after verification against the official notice.",
};

export default function Page() {
  return (
    <PublicShell>
      <section className="mx-auto max-w-6xl px-3 py-6 sm:px-4 sm:py-14">
        <SubmitTenderClient />
      </section>
    </PublicShell>
  );
}

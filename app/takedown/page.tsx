import PublicShell from "@/components/PublicShell";
import TakedownClient from "@/components/TakedownClient";

export const metadata = {
  title: "Report Incorrect Information / Takedown — TenderPulse Pakistan",
  description:
    "Report an incorrect, duplicate or expired tender listing, or request a takedown. Every request is reviewed against the official notice.",
};

export default function Page() {
  return (
    <PublicShell>
      <section className="mx-auto max-w-6xl px-3 py-6 sm:px-4 sm:py-14">
        <TakedownClient />
      </section>
    </PublicShell>
  );
}

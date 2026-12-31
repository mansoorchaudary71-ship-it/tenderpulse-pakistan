import CompanyPage, { pageMeta } from "@/components/CompanyPage";
export const metadata = pageMeta("Disclaimer", "TenderPulse Pakistan is an information and workflow tool. This disclaimer sets out the limits of structured tender data so bidding decisions rest on offici", "/disclaimer");
const data = {
 "title": "Disclaimer",
 "intro": "TenderPulse Pakistan is an information and workflow tool. This disclaimer sets out the limits of structured tender data so bidding decisions rest on official documents.",
 "path": "/disclaimer",
 "sections": [
  {
   "h": "Not an official source",
   "body": [
    "Listings are structured from PPRA, EPADS and newspaper notices for convenience. TenderPulse is not affiliated with PPRA, EPADS, PEC, any provincial authority or any newspaper named as a source."
   ]
  },
  {
   "h": "Estimates and calculations",
   "body": [
    "Estimated costs come from the notice as extracted. CDR figures are arithmetic illustrations at 2%, 3% or 5% of the estimated cost; the actual earnest money percentage and amount are whatever the bidding documents state. PEC category limits must be checked against current PEC rules."
   ]
  },
  {
   "h": "Deadlines and corrigendums",
   "body": [
    "Closing countdowns use the extracted submission time in Pakistan Time. Corrigendums can extend or change deadlines at short notice. Confirm the final date and time from the department before travelling or arranging a call deposit."
   ]
  },
  {
   "h": "Sample preview data",
   "body": [
    "Listings marked SAMPLE are demonstrations with invented details. They are not real tenders, carry no deadline, and must not be acted on."
   ]
  }
 ],
 "faqs": [
  {
   "q": "Can I bid using only TenderPulse data?",
   "a": "No. Always read the official notice and bidding documents before bidding."
  },
  {
   "q": "Are CDR figures guaranteed?",
   "a": "No. They are calculated illustrations; the bidding documents state the actual amount."
  },
  {
   "q": "What if a corrigendum changes the date?",
   "a": "The corrigendum governs. We badge updated listings, but confirm with the department."
  },
  {
   "q": "Are SAMPLE listings real?",
   "a": "No. They are preview demonstrations only."
  }
 ]
};
export default function Page() { return <CompanyPage {...data} />; }

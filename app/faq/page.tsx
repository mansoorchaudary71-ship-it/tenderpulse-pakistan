import CompanyPage, { pageMeta } from "@/components/CompanyPage";
export const metadata = pageMeta("FAQ", "Answers to the questions contractors ask most: coverage, CDR calculation, PEC matching, WhatsApp alerts, trials, payments and how corrigendums are handled.", "/faq");
const data = {
 "title": "Frequently Asked Questions",
 "intro": "Answers to the questions contractors ask most: coverage, CDR calculation, PEC matching, WhatsApp alerts, trials, payments and how corrigendums are handled.",
 "path": "/faq",
 "sections": [
  {
   "h": "Coverage and freshness",
   "body": [
    "Listings are structured from PPRA portals, EPADS and daily newspaper scans, with a daily digest at 12:00 PM PKT and deadline reminders for high-match tenders. During preview, listings are SAMPLE-labelled until live ingestion is connected."
   ]
  },
  {
   "h": "Money and eligibility",
   "body": [
    "CDR amounts are calculated from the estimated cost at the percentage in the notice, commonly 2% or 5%. PEC category eligibility depends on current PEC financial limits and your specialization codes; the tools page helps you check, and the bidding documents decide."
   ]
  },
  {
   "h": "Alerts and workflow",
   "body": [
    "Set districts, budget range and PEC codes once; matching tenders arrive by email digest and WhatsApp-ready summaries. Shortlisted tenders move through the Bid Room from Interested to Submitted with document checklists for PEC licence, NTN, CDR and bank statement."
   ]
  }
 ],
 "faqs": [
  {
   "q": "How fresh are tender listings?",
   "a": "Portal and newspaper sources are processed daily, with a 12:00 PM PKT digest; preview data is SAMPLE-labelled."
  },
  {
   "q": "How is CDR calculated?",
   "a": "Estimated cost multiplied by the earnest-money percentage in the notice, commonly 2% or 5%."
  },
  {
   "q": "Can I get WhatsApp alerts?",
   "a": "Yes. Add your WhatsApp number in alert preferences for high-match and deadline alerts."
  },
  {
   "q": "How does the 7-day trial work?",
   "a": "It unlocks estimated cost, exact CDR, contact details and high-resolution cutouts for seven days."
  },
  {
   "q": "Which payment methods are accepted?",
   "a": "Raast, JazzCash, EasyPaisa and bank transfer, verified by receipt upload."
  },
  {
   "q": "What happens when a corrigendum is issued?",
   "a": "The tender gets a corrigendum badge and dated history, and affected subscribers are alerted."
  }
 ]
};
export default function Page() { return <CompanyPage {...data} />; }

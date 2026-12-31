import CompanyPage, { pageMeta } from "@/components/CompanyPage";
export const metadata = pageMeta("Terms", "These terms govern use of TenderPulse Pakistan. The core principle is simple: we structure public tender information to save you time, and the official not", "/terms");
const data = {
 "title": "Terms of Service",
 "intro": "These terms govern use of TenderPulse Pakistan. The core principle is simple: we structure public tender information to save you time, and the official notice always governs your bid.",
 "path": "/terms",
 "sections": [
  {
   "h": "Service description",
   "body": [
    "TenderPulse aggregates and structures tender notices from public portals and newspapers, calculates indicative CDR amounts, scores relevance against your PEC profile, and sends alerts. It does not award contracts, guarantee eligibility, or submit bids."
   ]
  },
  {
   "h": "Accuracy and verification",
   "body": [
    "Extraction from Urdu and English notices can contain errors, and departments publish corrigendums that change dates, costs or conditions. Before arranging a CDR or submitting documents, verify estimated cost, earnest money percentage, PEC category, closing time and required documents from the official notice and bidding documents."
   ]
  },
  {
   "h": "Subscriptions and trials",
   "body": [
    "The 7-day free trial unlocks gated tender details. Paid plans are verified through Raast, JazzCash, EasyPaisa or bank transfer receipts. A subscription covers the number of team members selected at purchase under the plan and billing cycle shown on the pricing page; sharing login credentials outside the firm may lead to suspension."
   ]
  },
  {
   "h": "Acceptable use",
   "body": [
    "Do not scrape the service at scale, resell structured listings, upload false payment receipts, or attempt to access another firm's data. Accounts doing so may be closed without refund."
   ]
  },
  {
   "h": "Liability",
   "body": [
    "To the extent allowed by law, TenderPulse is not liable for a missed deadline, rejected bid or CDR loss arising from reliance on structured data instead of the official notice. Nothing in these terms limits liability that cannot legally be limited."
   ]
  }
 ],
 "faqs": [
  {
   "q": "Does the official notice override TenderPulse data?",
   "a": "Yes, always. Verify cost, CDR, eligibility and deadlines from the official notice."
  },
  {
   "q": "Can my whole firm use one plan?",
   "a": "Yes. Choose your team size with the pricing slider — the total updates per team member for monthly or annual billing."
  },
  {
   "q": "What happens after the free trial?",
   "a": "Gated details lock again unless a paid plan is verified."
  },
  {
   "q": "Can I resell tender listings?",
   "a": "No. Structured listings are for your firm's own bidding use."
  }
 ]
};
export default function Page() { return <CompanyPage {...data} />; }

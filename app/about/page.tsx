import CompanyPage, { pageMeta } from "@/components/CompanyPage";
export const metadata = pageMeta("About", "TenderPulse Pakistan helps PEC-registered contractors and engineering consultants find, understand and track construction tenders across Pakistan without s", "/about");
const data = {
 "title": "About TenderPulse Pakistan",
 "intro": "TenderPulse Pakistan helps PEC-registered contractors and engineering consultants find, understand and track construction tenders across Pakistan without spending hours scanning portals and newspapers every morning.",
 "path": "/about",
 "sections": [
  {
   "h": "Why this service exists",
   "body": [
    "Tender notices in Pakistan are scattered across federal and provincial PPRA portals, EPADS, and daily newspapers such as Jang, Dawn, Nawaiwaqt and Express. A contractor working in roads, buildings, water supply or electrical works can easily miss a closing date or a corrigendum that changes it.",
    "TenderPulse brings those notices into one structured workspace: department, district, estimated cost, CDR or earnest money, PEC category and specialization codes, submission and opening dates, and the original notice proof side by side."
   ]
  },
  {
   "h": "Who it is for",
   "body": [
    "The service is built for PEC contractor categories C-A to C-6 and for consultancy firms that bid on public works. Filters by province, district, budget range and PEC codes such as CE01, CE02, CE09, CE10, EE04 and ME06 keep irrelevant notices out of your morning list."
   ],
   "list": [
     "Roads and bridges contractors",
     "Building and housing contractors",
     "Water supply and sewerage firms",
     "Solar and electrical contractors",
     "Engineering consultants"
    ]
  },
  {
   "h": "Independent, not a government department",
   "body": [
    "TenderPulse Pakistan is an independent intelligence service operated by Muhammad Mansoor Haidar. It is not PPRA, EPADS, PEC or any government department, and it never submits bids on your behalf. Every listing links back to the official notice, which always governs eligibility, CDR and deadlines."
   ]
  },
  {
   "h": "Sample data during preview",
   "body": [
    "While portal and newspaper ingestion is being connected, preview listings are clearly labelled SAMPLE. They demonstrate the layout, filters and calculations only and must never be used for bidding decisions."
   ]
  }
 ],
 "faqs": [
  {
   "q": "Is TenderPulse a government website?",
   "a": "No. It is an independent service that structures public tender notices. Always verify from the official PPRA, EPADS or newspaper notice."
  },
  {
   "q": "Which contractors can use it?",
   "a": "PEC categories C-A to C-6 and engineering consultants working anywhere in Pakistan."
  },
  {
   "q": "Does it submit bids for me?",
   "a": "No. It helps you find and prepare; submission stays with your firm through the official channel."
  },
  {
   "q": "Why are listings marked SAMPLE?",
   "a": "Preview data is sample-labelled until live ingestion is connected, so nothing fake is presented as a real tender."
  }
 ]
};
export default function Page() { return <CompanyPage {...data} />; }

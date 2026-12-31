import CompanyPage, { pageMeta } from "@/components/CompanyPage";
export const metadata = pageMeta("Sources", "TenderPulse structures notices from Pakistan's official procurement portals and major newspapers. This page names those sources and explains how each is us", "/sources");
const data = {
 "title": "Sources",
 "intro": "TenderPulse structures notices from Pakistan's official procurement portals and major newspapers. This page names those sources and explains how each is used.",
 "path": "/sources",
 "sections": [
  {
   "h": "Official procurement portals",
   "body": [
    "Federal PPRA and the provincial PPRA portals for Punjab, Sindh, Khyber Pakhtunkhwa and Balochistan publish tender notices, bidding documents and corrigendums. EPADS covers federal e-procurement. Portal listings are the preferred source because they carry official references and documents."
   ],
   "list": [
     "Federal PPRA",
     "Punjab, Sindh, KP and Balochistan PPRA",
     "EPADS e-procurement"
    ]
  },
  {
   "h": "Newspapers",
   "body": [
    "Many district and municipal tenders still appear first, or only, in print. Jang, Dawn, Nawaiwaqt and Express e-paper tender pages are scanned daily and advertisements cropped as original proof. Newspaper-only tenders are labelled with their source so you know where to verify."
   ]
  },
  {
   "h": "Reference bodies",
   "body": [
    "PEC category and specialization codes follow Pakistan Engineering Council classifications. CDR and earnest-money practice follows the percentage stated in each notice; where a notice is silent, calculated figures are illustrations only."
   ]
  },
  {
   "h": "Attribution and verification",
   "body": [
    "Source names identify where a notice was published; they do not imply endorsement. Every listing should be verified from the official portal notice or the original newspaper advertisement before bidding."
   ]
  }
 ],
 "faqs": [
  {
   "q": "Which source is preferred?",
   "a": "Official portal listings, because they carry references and bidding documents."
  },
  {
   "q": "Why scan newspapers at all?",
   "a": "Many municipal tenders appear only in print, especially at district level."
  },
  {
   "q": "Does a source name mean endorsement?",
   "a": "No. It identifies where the notice was published."
  },
  {
   "q": "Where do PEC codes come from?",
   "a": "Pakistan Engineering Council category and specialization classifications."
  }
 ]
};
export default function Page() { return <CompanyPage {...data} />; }

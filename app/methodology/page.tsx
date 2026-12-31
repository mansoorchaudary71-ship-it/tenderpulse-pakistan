import CompanyPage, { pageMeta } from "@/components/CompanyPage";
export const metadata = pageMeta("Methodology", "How a newspaper clipping or portal listing becomes a structured tender card: source capture, AI extraction, human-checkable fields, corrigendum linking and", "/methodology");
const data = {
 "title": "Methodology",
 "intro": "How a newspaper clipping or portal listing becomes a structured tender card: source capture, AI extraction, human-checkable fields, corrigendum linking and relevance scoring.",
 "path": "/methodology",
 "sections": [
  {
   "h": "Step 1: source capture",
   "body": [
    "Portal listings are collected from federal and provincial PPRA sites and EPADS. Newspaper tender pages from Jang, Dawn, Nawaiwaqt and Express are captured daily and individual advertisements are cropped so the original proof stays attached to each structured record."
   ]
  },
  {
   "h": "Step 2: structured extraction",
   "body": [
    "Urdu and English notices are parsed into fixed fields: department, district, project title, scope summary, estimated cost, CDR percentage, tender fee, PEC category and codes, and submission and opening dates. Extraction uses a strict JSON schema so missing fields stay empty instead of being guessed."
   ]
  },
  {
   "h": "Step 3: deduplication and corrigendums",
   "body": [
    "The same tender appearing on a portal and in a newspaper is deduplicated by reference and title similarity. Corrigendum notices are linked to the parent tender and shown as a dated history with a visible badge, never silently merged."
   ]
  },
  {
   "h": "Step 4: relevance scoring",
   "body": [
    "Each tender is scored against your alert preferences: PEC codes, districts, budget range and category. Scores of 80% or more are flagged high match, with the reasons shown on the card so you can judge the score instead of trusting it blindly."
   ]
  },
  {
   "h": "Quality limits",
   "body": [
    "Low-resolution clippings and ambiguous Urdu text can produce extraction errors. That is why the original proof sits beside the structured data and why the official notice always governs."
   ]
  }
 ],
 "faqs": [
  {
   "q": "How are duplicate tenders handled?",
   "a": "Portal and newspaper copies are deduplicated and merged into one record with both proofs."
  },
  {
   "q": "What does an 80% match score mean?",
   "a": "Strong overlap with your PEC codes, districts and budget; reasons are listed on the card."
  },
  {
   "q": "Are missing fields guessed?",
   "a": "No. Fields that cannot be read stay empty rather than invented."
  },
  {
   "q": "How are corrigendums shown?",
   "a": "As a badge plus dated history linked to the original tender."
  }
 ]
};
export default function Page() { return <CompanyPage {...data} />; }

import CompanyPage, { pageMeta } from "@/components/CompanyPage";
export const metadata = pageMeta("Help", "Step-by-step help for the dashboard, filters, Bid Room, estimation tools and alert preferences, plus what to do when a tender detail looks wrong.", "/help");
const data = {
 "title": "Help Center",
 "intro": "Step-by-step help for the dashboard, filters, Bid Room, estimation tools and alert preferences, plus what to do when a tender detail looks wrong.",
 "path": "/help",
 "sections": [
  {
   "h": "Finding tenders fast",
   "body": [
    "Start on the dashboard command center. Filter by source, province or district, PEC category and codes, budget range, match score and status. Closing-soon and corrigendum-updated badges surface urgent items first."
   ]
  },
  {
   "h": "Using the Bid Room",
   "body": [
    "Add a tender to the Bid Room, then move it through Interested, Preparing Docs, CDR Ready, Submitted and Awarded or Closed. The document checklist tracks PEC licence, NTN or PRA/SRB, CDR, bank statement and bid security so nothing is discovered missing on submission morning."
   ]
  },
  {
   "h": "Estimation tools",
   "body": [
    "The tools page calculates CDR at 2%, 3% and 5%, looks up PEC categories and codes, and gives quick PCC, RCC, steel and brickwork quantities for pre-bid estimates. Treat outputs as preliminary and recheck against drawings and the BOQ."
   ]
  },
  {
   "h": "Alerts not arriving",
   "body": [
    "Check that your WhatsApp number and email are correct in alert preferences, that districts and PEC codes are selected, and that the digest is not in spam. Still stuck? Message us on WhatsApp with your account email."
   ]
  },
  {
   "h": "Wrong tender detail",
   "body": [
    "Send the official notice link or clipping through the contact page. Corrections keep a visible history so your team can see what changed and when."
   ]
  }
 ],
 "faqs": [
  {
   "q": "How do I filter by PEC code?",
   "a": "Use the PEC code filter on the dashboard, for example CE01 for roads or EE04 for electrical works."
  },
  {
   "q": "Where is the CDR calculator?",
   "a": "On the dashboard tools page, with 2%, 3% and 5% options."
  },
  {
   "q": "Why did I not get the digest?",
   "a": "Check alert preferences and spam folder, then contact us with your account email."
  },
  {
   "q": "How do I move a tender in the Bid Room?",
   "a": "Open the Bid Room and change its stage, or drag it between Kanban columns."
  }
 ]
};
export default function Page() { return <CompanyPage {...data} />; }

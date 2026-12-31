import CompanyPage, { pageMeta } from "@/components/CompanyPage";
export const metadata = pageMeta("Contact", "Questions about a tender listing, your trial, payment verification or a correction? Reach us on WhatsApp, by phone or by email and include the tender refer", "/contact");
const data = {
 "title": "Contact TenderPulse Pakistan",
 "intro": "Questions about a tender listing, your trial, payment verification or a correction? Reach us on WhatsApp, by phone or by email and include the tender reference so we can check the official notice quickly.",
 "path": "/contact",
 "sections": [
  {
   "h": "Fastest ways to reach us",
   "body": [
    "WhatsApp and phone are fastest during Pakistan working hours. Email suits payment receipts, corrigendum corrections and anything that needs an attachment."
   ],
   "list": [
     "WhatsApp: +92 305 5728945",
     "Phone: +92 305 5728945",
     "Email: mansoorchaudary71@gmail.com"
    ]
  },
  {
   "h": "Tender corrections",
   "body": [
    "If a cost, CDR percentage, closing date or PEC code looks wrong, send the official notice link or a clear photo of the newspaper advertisement. We compare against the source, fix the structured fields, and keep the corrigendum history visible rather than silently overwriting it."
   ]
  },
  {
   "h": "Payment and trial help",
   "body": [
    "For Raast, JazzCash, EasyPaisa or bank-transfer verification, send the receipt screenshot with your account email. Never send your bank password, PIN or one-time code — we will never ask for them."
   ]
  },
  {
   "h": "Response expectations",
   "body": [
    "Messages are answered in order received. Tender deadline questions are prioritised, but the official notice remains the final word while you wait for a reply."
   ]
  }
 ],
 "faqs": [
  {
   "q": "How do I report a wrong tender detail?",
   "a": "Send the official notice link or clipping on WhatsApp or email with the tender reference."
  },
  {
   "q": "Where do I send a payment receipt?",
   "a": "Use the pricing page upload, or email the receipt with your account email."
  },
  {
   "q": "Will you ask for my bank PIN or code?",
   "a": "Never. Anyone asking for a PIN or one-time code is not us."
  },
  {
   "q": "Can I call instead of messaging?",
   "a": "Yes, call +92 305 5728945 during Pakistan working hours."
  }
 ]
};
export default function Page() { return <CompanyPage {...data} />; }

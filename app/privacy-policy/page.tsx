import CompanyPage, { pageMeta } from "@/components/CompanyPage";
export const metadata = pageMeta("Privacy Policy", "This policy explains what personal data TenderPulse Pakistan collects, why it is needed to run tender alerts and subscriptions, and the choices you have ov", "/privacy-policy");
const data = {
 "title": "Privacy Policy",
 "intro": "This policy explains what personal data TenderPulse Pakistan collects, why it is needed to run tender alerts and subscriptions, and the choices you have over that data.",
 "path": "/privacy-policy",
 "sections": [
  {
   "h": "Data we collect",
   "body": [
    "Account details such as name, firm name, email and WhatsApp number; alert preferences such as districts, budget range and PEC codes; bid-room notes you create; and payment receipts you upload for subscription verification."
   ],
   "list": [
     "Account and firm profile",
     "Alert and PEC preferences",
     "Bid-room pipeline and notes",
     "Payment proof images for verification"
    ]
  },
  {
   "h": "How data is used",
   "body": [
    "Your preferences match new tenders and power daily digest and deadline reminders. Payment receipts are used only to verify a subscription. We do not sell personal data, and tender alerts are never sent to firms you compete with."
   ]
  },
  {
   "h": "Storage and security",
   "body": [
    "Data is stored in Supabase with row-level security so one firm cannot read another firm's bid room, notes or receipts. Access is limited by role: user, subscriber and admin."
   ]
  },
  {
   "h": "Your choices",
   "body": [
    "You can update alert preferences, pause digests, or request account and data deletion through the contact page. Deleting an account removes profile, preferences and bid-room data; payment records may be retained where accounting law requires."
   ]
  },
  {
   "h": "Preview phase note",
   "body": [
    "During the public preview, sample listings require no account. If analytics or advertising tools are added later, this policy and the cookie policy will be updated before they run."
   ]
  }
 ],
 "faqs": [
  {
   "q": "Do you sell my data?",
   "a": "No. Personal data is used only to run your account, alerts and subscription."
  },
  {
   "q": "Who can see my bid room?",
   "a": "Only your account, enforced by row-level security in the database."
  },
  {
   "q": "How do I delete my data?",
   "a": "Contact us and request account deletion; we confirm once it is done."
  },
  {
   "q": "Are payment receipts shared?",
   "a": "No. Receipts are used only for subscription verification."
  }
 ]
};
export default function Page() { return <CompanyPage {...data} />; }

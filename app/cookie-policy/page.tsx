import CompanyPage, { pageMeta } from "@/components/CompanyPage";
export const metadata = pageMeta("Cookie Policy", "This page lists the browser storage TenderPulse Pakistan uses, what each item does, and how to clear it. The service is designed to work with as little tra", "/cookie-policy");
const data = {
 "title": "Cookie Policy",
 "intro": "This page lists the browser storage TenderPulse Pakistan uses, what each item does, and how to clear it. The service is designed to work with as little tracking as possible.",
 "path": "/cookie-policy",
 "sections": [
  {
   "h": "Essential storage",
   "body": [
    "Sign-in session storage keeps you logged in to the dashboard. Preference storage remembers filters such as province, PEC category and match-score threshold so the command center opens the way you left it."
   ],
   "list": [
     "Authentication session (essential)",
     "Dashboard filter preferences",
     "Bid-room view preference (Kanban or list)"
    ]
  },
  {
   "h": "What we do not do",
   "body": [
    "Preview pages do not run advertising cookies, and no cookie is used to sell data. If analytics is added later, it will be named here with its purpose before it is enabled."
   ]
  },
  {
   "h": "Controlling storage",
   "body": [
    "You can clear cookies and site data in your browser settings at any time. Clearing essential storage signs you out and resets dashboard preferences, but does not delete your account or bid-room data on the server."
   ]
  },
  {
   "h": "Third-party content",
   "body": [
    "Fonts are loaded from Google Fonts, which may receive your IP address as part of serving the font files. Payment itself happens in your own banking or wallet app; no card data is stored by TenderPulse."
   ]
  }
 ],
 "faqs": [
  {
   "q": "Are advertising cookies used?",
   "a": "No advertising cookies run on the preview site."
  },
  {
   "q": "What happens if I clear cookies?",
   "a": "You are signed out and local preferences reset; server data stays intact."
  },
  {
   "q": "Why are fonts loaded from Google?",
   "a": "Plus Jakarta Sans, Inter and JetBrains Mono are served by Google Fonts for consistent typography."
  },
  {
   "q": "Is card data stored?",
   "a": "No. Payments use Raast, JazzCash, EasyPaisa or bank transfer with receipt verification."
  }
 ]
};
export default function Page() { return <CompanyPage {...data} />; }

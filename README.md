# TenderPulse Pakistan

B2B SaaS tender intelligence for Pakistani PEC contractors (C-A to C-6) and consultants. Brand is configurable in `config/brand.ts`.

**Status:** Supabase/Auth, GitHub workflow and Supabase/Gemini/Resend Actions secrets are configured. Punjab PPRA runs first and Federal PPRA EPADS (`https://epads.gov.pk/`, its public Open Opportunities listing) is the accessible fallback: Portal Scout auto-publishes public official-source metadata to live tenders with an approved audit record; no admin approval is needed by owner decision to proceed without permission (no permission or explicit prohibition was found; no permission is claimed). Workflow run #1 timed out on Punjab from GitHub Actions and stored 0 rows, so EPADS was added while Punjab remains scheduled/retrying first. Hostinger/domain are deferred, so the GitHub Pages preview remains static/demo. No fake live claims are made.

## Stack (free-first)
Next.js App Router + TypeScript + Tailwind CSS, Supabase (Auth/Postgres/Storage, free tier), GitHub Actions cron, Gemini API free tier, Resend free tier.

## Run
```bash
npm install
cp .env.example .env.local
npm run dev
npm run typecheck
npm run build
```

## Setup checklist (owner steps)
1. Create Supabase project, run `supabase/schema.sql`, set env vars, set `NEXT_PUBLIC_DEMO_MODE=false`.
2. Add GitHub secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY, RESEND_API_KEY.
3. Re-run latest `supabase/schema.sql` (adds the Federal PPRA EPADS source-registry row), dispatch Portal Scout once, then inspect auto-published tender/audit counts in Admin. Verify PEC limits/codes from current PEC rules.
4. Confirm final pricing, payment account details, domain in `config/brand.ts`, counsel-reviewed privacy/terms.
5. Deploy (e.g. Vercel free / Cloudflare) after owner approval.

## Competitor-matrix features (2026-12-31 upgrade)
- ConstructConnect/Dodge pattern: regional demand analytics by province + department/market intelligence strip (sample-derived until live ingestion).
- BuildingConnected/PlanHub pattern: Bid Room kanban + list, document readiness checklists (PEC License, NTN/PRA/SRB, CDR, Bank Statement), team tasks, vendor/subcontractor quote tracking.
- BidPrime/BidNet pattern: corrigendum guard badges + linked corrigendum history in the tender drawer.
- Jorpex/Stotles pattern: AI match-score badges (80%+ = high) with match reasons and a minimum-match filter; flat-rate team pricing, no per-seat lock-in.
- BidAssist/Tender786/PakTenders pattern: newspaper clipping proof, WhatsApp share, CDR auto-calculation, award/result tracking placeholder (sample-labelled, no winner claimed).

## Pages
Landing gated preview, pricing + Raast/JazzCash/EasyPaisa/bank receipt modal, province/category SEO pages, about/contact/privacy/terms, dashboard (QuickBooks-style navy sidebar, light top bar, KPI bars, right activity panel), Bid Room kanban, CDR/PEC/BOQ tools, alerts, admin.

## Design
Daylight #F8FAFC, white cards, hairline #E2E8F0 borders, Pakistan emerald #059669, concrete/slate greys, safety amber #D97706, crimson deadlines, indigo PEC tags. Plus Jakarta Sans / Inter / JetBrains Mono tabular / Noto Nastaliq Urdu.

## Security
Security headers + CSP, Zod validation, rate limiting, Supabase RLS, role model user/subscriber/admin, middleware route protection when demo mode is off.

## Login + payment integration (2026-12-31)
- `/login`, `/signup`, `/auth/callback`: Supabase Auth (email/password). Signup auto-creates profile (DB trigger) and activates the one-time 7-day trial (`POST /api/trial`).
- Middleware (`@supabase/ssr` cookie session) protects `/dashboard` + `/admin`; `AuthGate` guards client-side on the static preview.
- Payment: pricing modal (Raast/JazzCash/EasyPaisa/bank) uploads receipt (JPG/PNG/WebP/PDF, max 5MB) via `POST /api/payment-proof` to private Storage bucket `payment-receipts` + `payment_proofs` row (pending). Admin approves/rejects in `/admin` via `POST /api/admin/approve` (role `admin` or `ADMIN_EMAIL`); approve activates a 30-day subscription.
- Payment account details come from `NEXT_PUBLIC_PAY_*` env vars — no account number is hard-coded.
- **Demo mode** (keys absent or `NEXT_PUBLIC_DEMO_MODE=true`): login/trial/payment/admin flow works in-browser only, clearly labelled DEMO; nothing is stored server-side and no real account/payment exists.
- Owner to go live: create Supabase free project, run `supabase/schema.sql`, fill `.env.local` from `.env.example` (URL, anon + service keys, ADMIN_EMAIL, payment details), set own `profiles.role='admin'`, set `NEXT_PUBLIC_DEMO_MODE=false`, deploy on Hostinger (Node) — GitHub Pages preview stays demo/static.

## SaaS completeness (2026-12-31)
Onboarding (`/dashboard/onboarding`), settings/profile + password + notification prefs, subscription management (plan/trial countdown/cancel), invoices/receipts with download, notifications centre, support tickets, analytics hooks (GA4/Plausible env-gated, no ID = no calls), loading/error/empty states, skip-link/focus-visible/reduced-motion accessibility, noindex dashboard pages, robots disallow, HSTS/COOP/CSP security headers. Demo-labelled in browser until Supabase keys are set; support_tickets + notifications tables with RLS in schema.

## Delivery, gateway and e-paper readiness
Email/WhatsApp alerts require explicit user opt-in plus Resend domain or
WhatsApp Business template env; team invites email through Resend when a
verified sending domain exists; JazzCash/EasyPaisa automation uses the
signed `/api/payments/webhook` contract after merchant onboarding;
newspaper e-paper sources stay disabled until publisher permission.
Official PEC limits/codes are seeded from PEC sources. See OPERATIONS.md.

# TenderPulse Pakistan

B2B SaaS tender intelligence for Pakistani PEC contractors (C-A to C-6) and consultants. Brand is configurable in `config/brand.ts`.

**Status:** production-ready codebase scaffold with clearly-labelled SAMPLE tender data. Live tenders require connecting PPRA/EPADS/newspaper ingestion, Supabase, Gemini and Resend with your own free-tier keys. No fake live claims are made.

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
3. Implement/verify per-portal parsers in `automation/` respecting robots/ToS; verify PEC limits/codes from current PEC rules.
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

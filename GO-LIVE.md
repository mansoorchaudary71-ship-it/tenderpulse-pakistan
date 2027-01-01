# TenderPulse Pakistan — Step 1 Go-Live Foundation (SRS v1.2 pathway)

Status 2027-01-01: Supabase project/schema/Auth/Google provider are done;
GitHub workflow exists; Supabase, Gemini and Resend Actions secrets are set
(values never recorded). Hostinger/domain are deferred by the owner, so the
GitHub Pages preview remains static/demo and APIs do not run there. Punjab
PPRA is the first real source by owner decision to proceed without
permission because no permission or explicit prohibition was found; no
permission is claimed. Re-run the latest schema once before its first
workflow run.

## Prepared already (no keys needed)
- `supabase/schema.sql` — full SaaS schema, RLS + `is_admin()` security-definer fix,
  signup trigger, private `payment-receipts` + public `tender-cutouts` buckets,
  indexes. **Re-runnable**: every policy is preceded by `drop policy if exists`,
  tables/columns use `if not exists`, buckets `on conflict do nothing`.
- `GET /api/health` — returns booleans only (never values): supabase,
  serviceRole, adminEmail, each payment method, gemini, resend, analytics,
  `demoMode`, `liveReady`. Use it after deploy to prove configuration.
- `.env.example` — every variable the code reads, grouped, blank.
- Node deploy prep: `.nvmrc` = 20, `engines.node >=20`,
  `npm start` = `next start -p ${PORT:-3000}` (Hostinger sets PORT).
- Static preview stays separate: `scripts/export-preview.sh`
  (GitHub Pages, demo mode). APIs only run on the Node deploy.
- Automation: `automation/*.py` (4 agents, stdlib only, zero fake data) +
  `.github/workflows/daily-tender-agents.yml` (11:15 PKT + every 4h,
  `workflow_dispatch`). Portal Scout defaults to Punjab PPRA Active
  Tenders when `PORTAL_URLS` is absent, makes one capped public-listing
  request per run, stops on 401/403/429, and queues `pending_review`
  metadata for admin approval. `PORTAL_URLS=off` disables it.

## OWNER steps, in order
1. ~~Supabase project/schema/Auth/Google provider + GitHub Supabase/Gemini/Resend secrets~~ DONE 2027-01-01. Re-run latest `supabase/schema.sql` once for the PPRA moderation columns/indexes before the first Portal Scout workflow run.
2. **Env (Hostinger + local `.env.local`, never commit):**
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAIL` (owner login email),
   `NEXT_PUBLIC_PAY_RAAST/JAZZCASH/EASYPAISA/BANK` (real account details),
   `GEMINI_API_KEY`, `RESEND_API_KEY`, optional GA/Plausible.
   Keep `NEXT_PUBLIC_DEMO_MODE=true` until step 5 passes.
3. **Admin role:** sign up once on the site, then in Supabase Table Editor set
   that profile `role='admin'`.
4. **Final pricing:** confirm Starter/Pro/Enterprise amounts (current
   2,999/5,999/14,999 PKR are launch placeholders) — one config change.
5. **Hostinger Node deploy:** Node 20 app from this repo, build `npm run build`,
   start `npm start`, env from step 2, attach domain + SSL.
   Verify `https://<domain>/api/health` → all needed booleans true.
   Only then set `NEXT_PUBLIC_DEMO_MODE=false` and redeploy.
6. **GitHub Actions:** workflow and Supabase/Gemini/Resend secrets are
   already set. `PORTAL_URLS` is optional (blank = Punjab PPRA default;
   `off` disables). `DIGEST_FROM_EMAIL` still needs a Resend sending
   domain; e-paper sources remain disabled until publisher terms are set.
7. **First source:** Punjab PPRA public metadata → `moderation_queue`
   `pending_review` → admin Approve publishes to `tenders` with original
   link/attribution. Verify reachability/row count on the first live run;
   do not enable all sources at once.

## Blockers that remain owner-only
Payment account details · final pricing · domain + Hostinger Node deploy
(deferred) · ADMIN_EMAIL/admin role · Resend sending domain ·
first PPRA workflow-run verification.
Until deploy lands, preview login/trial/payment/alerts remain browser-demo;
PPRA rows, once ingested, stay pending until admin approval.

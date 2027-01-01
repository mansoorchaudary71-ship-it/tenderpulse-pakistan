# TenderPulse Pakistan — Step 1 Go-Live Foundation (SRS v1.2 pathway)

Status 2027-01-01: Supabase project/schema/Auth/Google provider are done;
GitHub workflow exists; Supabase, Gemini and Resend Actions secrets are set
(values never recorded). Hostinger/domain are deferred by the owner, so the
GitHub Pages preview remains static/demo and APIs do not run there. Punjab
PPRA runs first and Federal PPRA EPADS is the accessible fallback by owner
decision to proceed without permission because no permission or explicit
prohibition was found; no permission is claimed. Workflow run #1 timed out
on Punjab from GitHub Actions and stored 0 rows. Re-run the latest schema
once to add the EPADS source-registry row before dispatching again.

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
  Tenders first, then Federal PPRA EPADS `https://epads.gov.pk/` (public
  Open Opportunities listing, max 100 rows) when `PORTAL_URLS` is absent.
  It makes one capped public-listing request per source per run, continues
  to EPADS if Punjab times out, stops that source on 401/403/429 without
  bypass, auto-publishes official-source metadata to live `tenders`, and
  stores approved audit rows. Incomplete rows may carry
  `verification_status='pending_review'` without blocking publication;
  admin-rejected/merged audit rows are skipped on later runs.
  A non-blank `PORTAL_URLS` replaces both defaults; `PORTAL_URLS=off`
  disables portal ingestion.

## OWNER steps, in order
1. ~~Supabase project/schema/Auth/Google provider + GitHub Supabase/Gemini/Resend secrets~~ DONE 2027-01-01. Re-run latest `supabase/schema.sql` once for the Federal PPRA EPADS source-registry row, then dispatch Portal Scout once and inspect auto-published tender/audit counts.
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
   already set. `PORTAL_URLS` is optional (blank = Punjab PPRA then
   Federal PPRA EPADS defaults; non-blank replaces both; `off` disables).
   `DIGEST_FROM_EMAIL` still needs a Resend sending
   domain; e-paper sources remain disabled until publisher terms are set.
7. **Real sources:** Punjab PPRA first, Federal PPRA EPADS fallback;
   official public metadata auto-publishes to `tenders` with original
   link/attribution and an approved `moderation_queue` audit record. No
   admin approval is needed. Admin Remove deletes the live tender and
   marks the audit row rejected so later runs do not resurrect it. Run #1
   Punjab timeout/0 rows is recorded; verify EPADS auto-published count on
   the next dispatched run.

## Blockers that remain owner-only
Payment account details · final pricing · domain + Hostinger Node deploy
(deferred) · ADMIN_EMAIL/admin role · Resend sending domain ·
EPADS workflow-run row-count verification.
Until deploy lands, preview login/trial/payment/alerts remain browser-demo;
official portal rows auto-publish; manual/public leads remain moderation-only.

## Remaining-requirements tranche (2027-01-01)
Code-complete and env-gated: PEC official limits/codes seeded; delivery
opt-ins + Resend/WhatsApp concierge with dedupe; invite email route;
gateway webhook; e-paper permission gate + private cutouts; analyst
moderation routing; health readiness booleans. See OPERATIONS.md.
Still owner-only: Hostinger/domain, final pricing, payment details,
Resend domain/from, WhatsApp account/template, gateway merchant,
newspaper permission, Google consent verification, admin role/MFA,
live security/freshness measurement. Re-run supabase/schema.sql after
this tranche (PEC seeds, opt-in columns, delivery/gateway tables,
e-paper registry rows, private cutouts bucket).
EPADS audit fix: re-run the final "EPADS audit upsert fix" section of
supabase/schema.sql in Supabase, then dispatch Daily Tender Agents once;
verify tenders stays 100 (no duplicates) and moderation_queue approved
audit rows become 100. Until then audit backfill is not live-fixed.

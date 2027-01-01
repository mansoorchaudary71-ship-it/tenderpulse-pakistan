# TenderPulse Pakistan — Step 1 Go-Live Foundation (SRS v1.2 pathway)

Status 2027-01-01: Supabase project created + schema.sql run successfully. Keys not yet wired into env; demo mode stays on until /api/health proves configuration. Auth URL/provider settings: supabase/AUTH-SETUP.md. Public URL env: NEXT_PUBLIC_SITE_URL (lib/site-url.ts). Everything below
that needs no owner account/key is already prepared in this repo. Items marked
**OWNER** are the only blockers; nothing here invents keys, prices or accounts.

## Prepared already (no keys needed)
- `supabase/schema.sql` — 10 tables, RLS + `is_admin()` security-definer fix,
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
- Automation: `automation/*.py` (4 agents, stdlib only, clean skip without
  keys/URLs, zero fake data) + `.github/workflows/daily-tender-agents.yml`
  (11:15 PKT + every 4h, `workflow_dispatch`).

## OWNER steps, in order
1. ~~Supabase project + schema~~ DONE 2027-01-01. Next: Authentication → URL Configuration + Email provider per `supabase/AUTH-SETUP.md`; Settings → API keys into env/secrets per that file (never chat/commit).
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
6. **GitHub Actions workflow:** the Muse GitHub App cannot push
   `.github/workflows/*` (permission). Owner adds
   `daily-tender-agents.yml` once via github.com → Add file → paste contents
   of the repo file. Then repo Settings → Secrets: `SUPABASE_URL`,
   `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `RESEND_API_KEY`,
   `DIGEST_FROM_EMAIL`, `PORTAL_URLS`, `EPAPER_URLS` (verified URLs only,
   publisher terms checked). Run once manually via workflow_dispatch.
7. **First source (Step 2 of pathway):** one verified source first
   (e.g. Punjab PPRA), admin review before publish; do not enable all
   sources at once.

## Blockers that remain owner-only
Supabase project/keys · payment account details · final pricing ·
domain + Hostinger Node plan · workflow file add (browser) ·
Gemini/Resend keys · verified portal/e-paper URLs.
Until these land, login/trial/payment/alerts run in browser demo mode and
tender data is the preview listing set — no live claim is made anywhere.

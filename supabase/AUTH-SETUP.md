# Supabase Auth settings — TenderPulse Pakistan

Project + `schema.sql` done 2027-01-01. Remaining dashboard settings
(2 minutes, owner or browser task with owner signed in):

## Authentication → URL Configuration
- **Site URL** (until domain attaches):
  `https://mansoorchaudary71-ship-it.github.io/tenderpulse-pakistan`
  Change to `https://<domain>` at Hostinger deploy, together with
  `NEXT_PUBLIC_SITE_URL` env — code reads that env (`lib/site-url.ts`),
  so no code change is needed then.
- **Redirect URLs** (add all):
  - `https://mansoorchaudary71-ship-it.github.io/tenderpulse-pakistan/auth/callback`
  - `http://localhost:3000/auth/callback`
  - later: `https://<domain>/auth/callback`

## Authentication → Providers → Email
- Enable Email provider: **ON**
- Confirm email: **ON** (signup returns CONFIRM_EMAIL in code; trial
  activates after first signed-in session via `/api/trial`)
- Minimum password length: **8**
- Secure password change / leaked-password protection: ON if free tier allows

## Keys — where each one goes (never in chat, never committed)
From Settings → API:
| Value | Goes to | Secret? |
|---|---|---|
| Project URL | Hostinger env `NEXT_PUBLIC_SUPABASE_URL`; GitHub secret `SUPABASE_URL` | No (public) |
| anon public key | Hostinger env `NEXT_PUBLIC_SUPABASE_ANON_KEY` | No (RLS protects data) |
| service_role key | Hostinger env `SUPABASE_SERVICE_ROLE_KEY`; GitHub secret same name | **YES — server only, never NEXT_PUBLIC_, never browser** |

Also needed before demo mode off: `ADMIN_EMAIL`, payment account details
(`NEXT_PUBLIC_PAY_*`), final pricing confirmation, `GEMINI_API_KEY`,
`RESEND_API_KEY` + `DIGEST_FROM_EMAIL` (GitHub secrets for agents).

Verify after env set: `GET /api/health` → `configured.supabase`,
`serviceRole`, `siteUrl` true; only then `NEXT_PUBLIC_DEMO_MODE=false`.

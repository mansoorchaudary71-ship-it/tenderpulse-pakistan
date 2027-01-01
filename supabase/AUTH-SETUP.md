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

## Google OAuth (SRS §5) — owner steps, code is ready
The login/signup pages already have **Continue with Google**
(`signInWithOAuth`, returns via `/auth/callback?next=…`). To switch it on:
1. Google Cloud Console → APIs & Services → Credentials → Create OAuth
   client ID (Web application). Authorized redirect URI:
   `https://<project-ref>.supabase.co/auth/v1/callback`
   (project ref: Settings → General in the Supabase dashboard).
2. Supabase Dashboard → Authentication → Providers → **Google**: enable,
   paste the Google Client ID + Client Secret, save.
3. Confirm the Redirect URLs above still list `/auth/callback` for the
   preview and (later) the domain. No code change needed.

## Admin MFA — TOTP (SRS §5/§10)
- Authentication → Multi-Factor: TOTP enrol/verify **ON** (free tier).
- Each staff/admin user enrols in **Settings → Two-factor
  authentication** (QR + 6-digit code), and steps up there when asked.
- Enforcement is opt-in: set `REQUIRE_ADMIN_MFA=true` in Hostinger env
  **after** staff enrol — then `/admin` redirects to Settings until the
  session is AAL2, and `/api/admin/approve` rejects non-AAL2 calls.

## Team invites (SRS §5)
Team page creates a 7-day invite token; only its SHA-256 hash is stored
(`organization_invites.token_hash`). Share the copied `/invite?token=…`
link directly until Resend email delivery is connected. Acceptance
checks email match, expiry and free seats server-side
(`/api/invites/accept`). Owner: re-run `schema.sql` once for the new
invite columns.

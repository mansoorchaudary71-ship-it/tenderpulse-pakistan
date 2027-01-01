# TenderPulse Pakistan — OWASP Checklist (SRS §10)

Status 2027-01-01. Code-level pass; a live penetration test still needs the
deployed Node app + Supabase keys, so §13 targets remain unmeasured.

| OWASP area | Control in code | State |
|---|---|---|
| Broken access control | Supabase RLS on every table; `is_admin()` / `is_org_member()` / `is_org_admin()` / `is_entitled()` security-definer functions; full tender rows only for entitled readers, `tender_public` view excludes cost/CDR/fee/cutout | Done in schema (owner re-runs `supabase/schema.sql`) |
| Cryptographic failures | HSTS, TLS via host; service-role key server-only, never `NEXT_PUBLIC_`; receipts/vault in private buckets with signed URLs | Done / owner env |
| Injection | Zod strict schemas on every POST; Supabase parameterised queries; CSV/Excel formula-injection guard in `lib/exports.ts` | Done |
| Insecure design | Entitlement resolved server-side (`/api/tenders`, `/api/entitlement`); UI blur is cosmetic only; trial one-time; payment approval admin-only | Done |
| Security misconfiguration | CSP (`frame-ancestors 'none'`, `object-src 'none'`, restricted img/connect), X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, COOP | Done |
| Vulnerable components | Next/React/Supabase pinned in `package-lock.json`; run `npm audit` before each deploy | Owner/CI habit |
| Auth failures | Supabase Auth, confirm-email ON, min password 8, secure password change; leaked-password check needs Supabase Pro | Done (free-plan limit noted) |
| Integrity failures | Receipt extension derived from validated MIME, 5 MB cap, type allowlist; workflow secrets-only env | Done |
| Logging/monitoring | `agent_logs` table + admin viewer; `/api/health` booleans only | Partial — alerting needs Resend/uptime |
| SSRF | Agents fetch only owner-configured verified URLs from secrets; no user-supplied URL fetching in the app | Done by design |
| CSRF | Same-origin check on every state-changing API route + rate limits (10–60/min by route) | Done |
| Rate limiting | Per-IP limits on all API routes; admin approve included | Done (in-memory; move to shared store at scale) |

## Known gaps (honest)
- No live pentest / OWASP ZAP run yet — needs Hostinger Node deploy.
- In-memory rate limiter resets per instance; fine for single-node launch.
- `script-src 'unsafe-inline'` remains for Next.js hydration; nonce-based CSP
  is the follow-up once deployed.
- Admin MFA and Google OAuth not enabled yet (Supabase dashboard settings).

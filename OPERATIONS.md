# TenderPulse Pakistan — Operations Runbook

Owner-only steps that code cannot complete. Nothing here is live until the
named account, domain, permission or credential exists and is verified.

## Admin role + MFA
1. Sign up with the owner email on the deployed site.
2. In Supabase SQL Editor set that profile to admin:
   `update profiles set role='admin' where email='<owner email>';`
3. Set `ADMIN_EMAIL` in Hostinger env to the same address.
4. Enrol TOTP in Settings → Two-factor authentication, verify a code,
   then set `REQUIRE_ADMIN_MFA=true` and redeploy. Confirm `/admin`
   redirects a non-AAL2 session to Settings before announcing admin access.

## Google OAuth consent verification
- Provider is enabled in Supabase with the Google Cloud web client.
- Before public launch, complete the Google OAuth consent screen:
  app name TenderPulse Pakistan, support email, homepage, privacy policy
  and terms URLs on the final domain, authorized domain, and submit for
  verification if Google requires it. Until verified, sensitive-scope
  logins may be limited. Do not claim Google login is public-ready before
  a real external Google account completes signup on the final domain.

## Resend email (digest + invites)
- Add the final sending domain in Resend and publish its SPF/DKIM DNS.
- Set `RESEND_API_KEY` and `DIGEST_FROM_EMAIL` (verified domain address)
  in Hostinger env and GitHub Actions secrets.
- Email digest sends only to users with `email_opt_in=true`; team invites
  send only for a pending invite created by an organization admin.
- Verify one real digest and one real invite in the inbox before claiming
  email delivery live. `delivery_events` records sent/failed/skipped.

## WhatsApp Business alerts
- Create/verify the Meta WhatsApp Business account and phone number.
- Get the alert template approved, then set `WHATSAPP_ACCESS_TOKEN`,
  `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TEMPLATE_NAME` and
  `WHATSAPP_TEMPLATE_LANGUAGE` in GitHub Actions secrets.
- Messages go only to users with `whatsapp_opt_in=true`, for urgent
  (closing within 48 hours) or 80%+ match tenders, honouring quiet hours.
- Verify one real template delivery before claiming WhatsApp live.

## Automated JazzCash / EasyPaisa gateway
- Merchant onboarding is owner-only. After approval, map the provider
  callback to the normalized webhook contract in `lib/payment-webhook.ts`
  and sign the raw JSON body with HMAC-SHA256 using
  `PAYMENT_GATEWAY_WEBHOOK_SECRET`.
- Endpoint: `POST /api/payments/webhook`. It verifies signature, checks
  amount against Admin `plan_config`, deduplicates by provider event ID,
  and activates 30/365 days only on `status=succeeded`.
- Manual receipt approval remains the fallback. Do not claim automated
  payment live before a real low-value transaction activates a plan.

## Newspaper e-paper sources
- Dawn terms prohibit copying/republication except personal
  non-commercial use without prior written permission. Express pages state
  material may not be published, broadcast, rewritten, redistributed or
  derived from. Jang/Nawaiwaqt automated-use permission was not verified
  on 2027-01-01.
- All four registry sources stay disabled. Enable one only after written
  publisher permission/terms, set `EPAPER_URLS` to official publisher
  hosts and `EPAPER_TERMS_CONFIRMED=1`.
- Pages are stored in the private `tender-cutouts` bucket as review proof.
  Extracted tenders enter moderation; they never auto-publish.

## Official PEC data
- Category limits seed from the official PEC Pakistani firms page
  (million-rupee limits converted to PKR; checked 2027-01-01):
  https://www.pec.org.pk/firm-registration/pakistani-constructor-operator-firms/pakistani-firms-fee/
- Specialization codes seed from Annex-E1 of the PEC Registration Policy
  2017, amended up to 28 June 2024:
  https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf
- Admin can update either list from a newer official PEC source; seed rows
  never overwrite admin-verified rows. Always confirm current PEC rules
  before bidding.

## Freshness / security measurement
- Admin freshness panel measures verified %, average confidence, stale and
  queue counts from current data; no figure is invented.
- `/api/health` reports configured booleans only (Supabase, payments,
  Gemini, Resend + digest-from, WhatsApp, gateway webhook, e-paper terms).
- After Hostinger Node deploy: run a live OWASP/pentest pass, measure
  uptime and p95, and record extraction accuracy against reviewed notices
  before claiming SRS §13 targets.

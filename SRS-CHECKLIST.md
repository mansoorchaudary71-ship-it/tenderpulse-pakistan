# TenderPulse Pakistan — SRS v1.2 Checklist Progress

Updated 2027-01-01 (autonomous tranche, no Gemini/Resend/payment/domain needed).
Audit baseline: 62 features — 31 built, 22 partial, 9 missing; live operational ~20%.

## Built in this tranche
- Compliance Vault (`/dashboard/vault`, sidebar): PEC/NTN/STRN/FBR/PRA/SRB/SECP
  document records, issue/expiry dates, expired/≤30d/≤90d badges, in-app expiry
  reminders, missing-core-documents hint, CSV/Excel export. Demo = browser
  metadata only (file not uploaded, stated in UI); live = private
  `compliance-vault` bucket + signed URLs + `compliance_documents` table.
- Saved searches (All Tenders): name + save current filter set, apply/delete,
  filter summary tooltip; browser store + Supabase `saved_searches` sync
  (unique per user+name) when signed in.
- Exports: All Tenders filtered list → CSV (UTF-8 BOM, Urdu-safe), Excel .xls,
  JSON, print-to-PDF; Bid Room → CSV/Excel/PDF; Vault → CSV/Excel;
  moderation queue → CSV. Engine: `lib/exports.ts`, zero dependency.
- Admin ops (`/admin`): source registry (enable only with verified URL;
  configuration only, no scraping), moderation queue + manual tender entry
  (approve never auto-publishes), coupons (checkout application waits for
  live payment verification).
- Schema (re-runnable, owner re-runs once): `compliance_documents`,
  `saved_searches`, `organizations`, `organization_members`,
  `source_registry`, `moderation_queue`, `coupons`, expanded staff roles
  (billing/content_reviewer/super_admin), private vault bucket + RLS.
- Roman Urdu remnants removed (Workspace/Pricing strings → English).

## Still blocked on owner/external (unchanged)
Supabase keys into env/secrets + schema re-run for new tables · payment
account details + final pricing · domain + Hostinger Node deploy ·
Gemini/Resend keys · verified portal/e-paper URLs + publisher terms ·
WhatsApp Business API · automated payment gateway (Phase 2).

## Tranche 2 built (2027-01-01, same day)
- Organizations/multi-seat UI (`/dashboard/team`, sidebar): organization
  name, plan seat limits (Starter 1 / Pro 5 / Enterprise 25), seat usage
  bar, invite by email + role (admin/member/billing/content_reviewer),
  role change/remove; demo = browser store, live = organizations +
  organization_invites sync. Invite email delivery still waits for Resend
  (stated in UI, no email claimed sent).
- Canonical tender fields (SRS §3): NIT number, pre-bid date, published
  date, newspaper name/edition/page, confidence score, verification
  status, duplicate group, submission method — schema columns + checks +
  indexes, Tender type, drawer "Canonical record" block, export columns.
  Preview rows leave them unset ("Not in source yet"), nothing invented.
- Entitlement/blur-gate (SRS §6): `lib/entitlements.ts` + server resolver
  (own subscription, organization seat via owner subscription, staff);
  `/api/tenders` redacts estimated cost/CDR/fee/cutout unless entitled,
  `/api/entitlement` reports plan/status/seats; UI blur in table/mobile/
  expanded/drawer + export/download redaction; RLS `is_entitled()` +
  `tender_public` view without gated columns.
- BOQ estimator export: CDR + concrete/brickwork/road quantities →
  CSV / Excel / print-PDF from Estimation Tools.
- OWASP pass (`SECURITY.md`): same-origin CSRF check + rate limits on all
  API routes, strict Zod schemas, CSP hardening (frame-ancestors/object/
  base-uri/form-action, restricted img/connect), middleware security
  headers, receipt extension from validated MIME, spreadsheet
  formula-injection guard. Live pentest still needs the Node deploy.

## Next possible without those
Google OAuth enablement prep · admin MFA prep · nonce-based CSP ·
shared Bid Room organization picker in Bid Room UI · invite acceptance
flow (token link) once Resend/domain exist.

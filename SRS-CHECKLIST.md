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

## Next possible without those
Organizations/multi-seat UI on the new tables · Google OAuth enablement prep ·
canonical tender fields (NIT/pre-bid/confidence) in schema+drawer ·
server-side entitlement/blur-gate enforcement code (activates with keys) ·
BOQ estimator export · security/OWASP checklist pass.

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
Gemini/Resend keys (done later 2027-01-01) · e-paper publisher terms ·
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

## Tranche 3 built (2027-01-01, same day)
- Google OAuth: Continue with Google on login/signup
  (`signInWithOAuth`, safe `next` through `/auth/callback`); owner
  enables the Google provider + Cloud OAuth client per
  `supabase/AUTH-SETUP.md` — no code change then. Demo states plainly
  that it activates with keys + provider.
- Admin MFA prep: TOTP enrolment + step-up in Settings
  (`lib/mfa.ts`, `MfaPanel`), AAL status; enforcement opt-in via
  `REQUIRE_ADMIN_MFA=true` in middleware (`/admin`) and
  `/api/admin/approve` once staff enrol.
- Nonce-based CSP: per-request nonce in middleware,
  `script-src 'self' 'nonce-…' 'strict-dynamic'` (no script
  'unsafe-inline'), JSON-LD nonced via `x-nonce`; static preview keeps
  other headers (CSP needs the Node server).
- Organization picker: Personal vs firm workspace in Bid Room
  (persisted, per-scope pipeline storage, `organization_id` on live
  sync); live options from owned/member organizations.
- Invite acceptance: 7-day token links from Team page (copy link,
  hash-only storage), `/invite` acceptance page, server verification
  (email match, expiry, seat limit) at `/api/invites/accept`; schema
  invite columns (owner re-runs `schema.sql` once). Email delivery of
  invites still waits for Resend — link sharing works now.

## Tranche 4 built (2027-01-01, same day)
- Saved-search + Vault organization scoping: OrgPicker on All Tenders and
  Compliance Vault; per-workspace browser stores (`tp-saved-searches:<scope>`,
  `tp-vault:<scope>`, personal migrates legacy keys); live rows carry
  `organization_id` when the scope is a real organization UUID.
- Organization tracking (`/dashboard/tracking`, sidebar): follow departments
  from the current tender set or any authority by name, per-org alert
  preference, tracked tenders collect on the page; `tracked_organizations`
  table + RLS. Email/WhatsApp delivery still waits for Resend/WhatsApp.
- Public manual tender entry (`/submit-tender`, footer + sitemap): free
  submission into the moderation queue with honeypot + link validation;
  signed-in leads insert into `moderation_queue`, anonymous leads stay in
  the browser queue and the form says so. Never auto-published.
- Agent kill switches (Admin): stop/enable each of the 4 agents;
  `agent_controls` table (seeded enabled) + `AGENT_KILL_<NAME>=1` env
  override; agents check `guard()` first and log a clean stop.
- Plan/price admin config (Admin): monthly + annual-monthly + active per
  plan, `plan_config` table seeded with the launch placeholders; checkout
  reads it on the Node deploy, final pricing still owner-confirmed.
- Freshness & accuracy dashboard (Admin): measured from current tender
  set + queue + sources + agents (verified %, avg confidence or
  "not measured yet", closing ≤7d, stale, queue split, last agent run
  from `agent_logs` or "no live runs recorded yet"). Nothing invented.
- Schema: owner re-runs `supabase/schema.sql` once for tranche-4 tables.

## Tranche 5 built (2027-01-01, same day)
- Pricing reads `plan_config` live (`lib/plans.ts`): public-read table on
  the Node deploy, admin browser store in preview, placeholders only as
  fallback; inactive plans hidden. Checkout amount is verified
  server-side against `plan_config` in `/api/payment-proof` (tampered
  amounts rejected).
- Tracked-organization alerts into in-app notifications
  (`lib/notifications.ts`): new-tender + corrigendum alerts from the
  current tender set, deduped by stable key (browser store in demo,
  `notifications.dedupe_key` unique live). Email/WhatsApp delivery still
  waits for Resend/WhatsApp — nothing claimed sent.
- Duplicate merge tool (Admin moderation): similarity suggestions
  (title/department/closing), explicit merge keeps one record in review,
  marks the other `merged` for audit; never auto-deletes/publishes.
- Award/result entry (Admin): status/winner/amount/date/source; winner
  and amount only from a cited official notice, unverified rows labelled;
  `award_results` table (admin write, verified+source public read), CSV.
- SRS v1.3 (`SRS-v1.3.md`): current design + feature checklist + pathway
  locked as the ultimate document; supersedes v1.2 where different.
- Schema: owner re-runs `supabase/schema.sql` once for tranche-5 columns/
  tables (notifications dedupe, moderation merged, award_results).

## Tranche 6 built (2027-01-01, same day)
- Award results surfaced: dashboard panel (`AwardResultsPanel`) + tender
  drawer block + buyer-drawer department awards (`lib/awards.ts`,
  `components/AwardSurface.tsx`). Winner/amount render only with a cited
  official source; unverified rows labelled, winner hidden. Admin award
  entry gained tender ID/NIT (`award_results.tender_ref`) linking the
  drawer; match by ref, else title+department.
- Duplicate detection against live tenders (`lib/duplicates.ts`): Admin
  shows queue-vs-live matches (mark queue item duplicate of live tender,
  audit-kept, live record untouched) and live-vs-live pairs (verify
  before merging, never auto-merged). Freshness adds queue-vs-live count.
- Saved-search alert generation: per-search bell toggle + alert-on-save
  checkbox; baseline captured at enable/save so old matches never spam;
  new matches become deduped in-app notifications (`saved_search` kind)
  on dashboard/notifications/tracking open; baselines advance only after
  generation. Schema: `alerts_enabled`, `baseline_tender_ids`,
  `last_checked_at`.
- Quiet hours + frequency (`lib/alert-prefs.ts`, Alerts page): quiet
  window in Asia/Karachi holds non-urgent batches (held count + reason
  shown on Notifications, nothing lost), closing ≤48h always bypasses;
  instant/daily/weekly batching. Persisted locally +
  `alert_preferences` columns via client and `/api/alerts`.
- Takedown workflow: public `/takedown` form (footer + sitemap + drawer
  link with tender prefill, honeypot, declaration, reference code),
  `/api/takedown` (rate-limited, zod), Admin review queue
  (received → under review → actioned/rejected, CSV export).
  `takedown_requests` table + RLS; never auto-removal.
- Schema: owner re-runs `supabase/schema.sql` once for tranche-6
  columns/tables.

## Tranche 7 built (2027-01-01, same day)
- Award history analytics by department (`awardAnalytics` in
  `lib/awards.ts`, panel in `AwardSurface`): recorded/verified/awarded
  counts, verified awarded total + average, repeat winners, status
  split. Money/winners count source-verified notices only.
- Saved-search alert digest preview (`lib/digest.ts`, Alerts page):
  exact daily-digest content — closing ≤7d, top matches, tracked-org
  and saved-search alerts, corrigendums, quiet-hours/frequency state.
  Preview only; delivery still waits for Resend/WhatsApp, none sent.
- Duplicate group assignment on live tenders (Admin): assign shared
  `duplicate_group_id` to a live pair / remove from group; grouping
  never unpublishes or merges. Browser store + tenders table sync.
- Takedown SLA + requester status lookup: targets shown (acknowledge
  2 business days, decision 7 — targets, not guarantees); lookup by
  reference + email (both must match) on `/takedown`, browser queue /
  own-row RLS / rate-limited `/api/takedown` GET returning status only.
- PEC verified limits entry UI (Admin → PEC limits, `lib/pec-limits.ts`):
  admin enters limit/no-limit + official source URL + effective date
  per category; Tools shows a figure only for source-verified rows
  (with within/above-limit check), otherwise "check PEC".
  `pec_category_limits` table (public read, admin write, no seeded
  values). Owner re-runs `supabase/schema.sql` once for tranche 7.

## Tranche 8 built (2027-01-01, same day)
- Award analytics CSV/Excel export (dashboard award panel): department
  rows with recorded/verified/awarded, verified total/average and
  repeat winners; money/winners source-verified only, note in file.
- Digest copy/share (`digestShareText` in `lib/digest.ts`, Alerts):
  Copy digest, Share on WhatsApp (user-initiated wa.me link) and
  Download .txt — same content as the preview, site sends nothing.
- Duplicate-group filter in All Tenders: new filter pill + sheet
  (All / In a duplicate group / each assigned group with counts,
  honest empty state), filter token, clear-all, saved-search field
  `duplicateGroup` + alert matching via `duplicateGroupOf` (live
  column or admin browser store). Latest tab stays filters-free.
- Takedown admin SLA ageing report (`lib/takedown.ts`): business-day
  ageing buckets (0–2 / 3–7 / over 7 / closed), ack + decision
  overdue counts, oldest open, per-row age badge, ageing CSV export.
  Targets labelled targets; Mon–Fri, holidays not modelled.
- PEC codes verified entry UI (Admin → PEC codes, `lib/pec-codes.ts`):
  code + official name/description + source URL + effective date,
  add-code rows; Tools shows a name as verified only with name +
  source, otherwise "verify PEC list". `pec_codes` table (public
  read, admin write, no seeded names). Owner re-runs
  `supabase/schema.sql` once for tranche 8.

## Tranche 9 built (2027-01-01, same day)
- PEC codes CSV import/export (Admin → PEC codes): quoted-field CSV
  parser (`code,name,description,source_url,effective_from,note`),
  duplicate/invalid rows reported, import stages in the editor only
  until Save; Export CSV/Excel + CSV template. Verified rule unchanged
  (name + official source), nothing invented.
- Award analytics by winner (dashboard award panel): verified wins,
  share of verified wins, verified total/average, departments, latest
  award date; CSV/Excel export. Unverified winners never appear.
- Digest scheduled-copy reminder (Alerts): due once today's digest
  time (PKT) passes until copied/downloaded/shared; copy-now, snooze
  today, on/off. In-app only — site sends nothing until Resend/WhatsApp.
- Duplicate-group bulk assign (Admin): select 2+ live tenders (or all
  suggested pairs), one shared group name/auto, bulk remove; browser
  store + `duplicate_group_id` sync. Grouping only, never merges.
- Takedown SLA breach in-app admin notification: ack/decision overdue
  breaches create deduped notifications (per reference + kind, href
  /admin) + red banner in Admin takedown section. Targets, not
  guarantees. No schema change needed for tranche 9.

## Tranche 10 built (2027-01-01, same day)
- PEC limits CSV import/export (Admin → PEC category limits): columns
  `category,limit_pkr,no_limit,source_url,effective_from,note`, shared
  quoted-field parser (`parseCsvTable`), unknown/duplicate categories
  and bad figures reported + skipped, import stages in the editor only
  until Save; Export CSV/Excel + CSV template. Verified rule unchanged
  (limit/no-limit + official source), nothing invented.
- Winner analytics department drilldown (dashboard award panel): each
  verified winner expands to per-department wins/share/total/average/
  latest + the verified award rows with official-notice links;
  drilldown CSV export. Unverified winners never appear.
- Digest reminder in-app notification: once today's digest time (PKT)
  passes and the digest is not copied/shared/snoozed, one deduped
  notification per PKT date (`digest-reminder:YYYY-MM-DD`, href
  Alerts) via `syncAllAlerts` + Alerts page. In-app only — nothing
  sent until Resend/WhatsApp.
- Duplicate-group rename/merge groups (Admin): assigned groups listed
  by group with members; rename relabels all members, merge moves all
  members into another existing group; browser store +
  `duplicate_group_id` sync. Records stay published, never merged.
- Takedown SLA breach digest in admin freshness panel: ack/decision
  breach counts row + copyable plain-text digest (breaches, open,
  oldest open) in Freshness & accuracy. Targets, not guarantees.
  No schema change needed for tranche 10.

## Tranche 11 built (2027-01-01, same day)
- PEC verified-entry audit log (`lib/pec-audit.ts`, Admin panel): each
  PEC limits/codes Save diffs against stored rows and appends per-field
  before → after entries with verified-after state; CSV export. Live
  inserts into `pec_entry_audit` (admin RLS). No values invented.
- Winner drilldown by province (dashboard award panel): province as
  recorded on the award (new Admin province select +
  `award_results.province`), else matched-tender province, else
  "Province not recorded" — never guessed. Wins/share/total/average/
  departments/latest + province CSV. Verified rows only.
- Digest reminder snooze from notification (Notifications): the
  digest-reminder notification carries a Snooze today button writing
  the same reminder store as Alerts; marks itself read.
- Duplicate-group history/audit trail (`lib/group-history.ts`, Admin
  panel): assign/bulk assign/remove/bulk remove/rename/merge-groups
  events with group, previous group and tender ids; CSV export. Live
  inserts into `duplicate_group_history` (admin RLS).
- SLA digest copy reminder (Admin freshness): when breaches exist and
  today's digest is not copied/snoozed (PKT date), a reminder shows
  with Snooze today; Copy digest stamps the date. In-app only.
  Owner re-runs `supabase/schema.sql` once for tranche 11.

## Diminishing returns note (2027-01-01)
Tranches 8–11 are admin/reporting polish over the same preview data.
The core product blockers are unchanged and now dominate value:
Hostinger env + Node deploy + domain (demo mode off), final pricing +
payment account details, real-source live-run verification, WhatsApp
Business API, payment gateway (Phase 2). Gemini/Resend keys and the
GitHub workflow are done. Further polish tranches should pause until at
least the deploy + first source run are verified.

## PPRA permission verification (2027-01-01)
- Gemini and Resend keys are now created and stored as GitHub Actions
  secrets (`GEMINI_API_KEY`, `RESEND_API_KEY`; values never recorded).
  Resend has no sending domain yet.
- Official Punjab PPRA source URLs are verified, but automated
  collection/republication permission is **not verified**. PPRA's public
  pages publish no terms/privacy/copyright/reuse licence, API, open-data
  feed or dataset; RTI access is not reuse permission. No explicit
  prohibition was found, and silence is not permission.
- `ep.punjab.gov.pk` / `eproc.punjab.gov.pk` could not be inspected from
  the verification browser (connection reset/timeout); PPRA robots.txt
  returned 403.
- Permission-request draft prepared, **not sent**:
  `PPRA-PERMISSION-REQUEST.md`. Official route is PPRA Online Query/MCO
  and/or signed letter to PPRA, Al-Falah Building, The Mall Road, Lahore.
- Owner decision (2027-01-01): **“Proceed without permission as its not
  prohibited.”** Implemented as the first real-source tranche below. This
  records the owner's risk decision; it does not claim permission exists.

## First real source: Punjab PPRA (2027-01-01)
- `automation/portal_scout.py` defaults to the official Active Tenders
  listing when `PORTAL_URLS` is absent; `PORTAL_URLS` can override or
  disable (`off`). One public listing request per source per run, capped
  response, identifiable TenderPulse UA/contact, no login/CAPTCHA or
  401/403/429 bypass, no pagination crawling, no document/PDF bulk fetch.
- Parser extracts factual metadata only (title, department, district,
  category, published/opening/closing dates, reference, status, original
  URL), stable external ID, Punjab/source attribution, field-based
  confidence and honest verification status (`verified` only when title,
  department, closing date, reference and original detail URL parsed;
  otherwise `pending_review` without blocking auto-publication). Missing
  fields stay null.
- Owner correction: official portal rows auto-publish to live `tenders`
  on every run with no admin approval step. `moderation_queue` is the
  approved audit record on `(source, external_id)`. Admin Remove deletes
  the live tender and marks audit rejected; later runs skip
  rejected/merged audit rows and do not resurrect them. Manual/public
  submitted leads remain moderation-only.
- Schema tranche adds moderation source/external/metadata columns and
  unique indexes plus the enabled Punjab PPRA source-registry row.
  Re-run `supabase/schema.sql` once before the first live workflow run.
- Fixture tests: `automation/test_portal_scout.py` (synthetic ASP.NET-style
  table; no copied tender data).
- First-run verification: Punjab timed out from GitHub Actions with 0 rows;
  EPADS fallback below addresses reachability. Hostinger/domain deferred.

## Federal PPRA EPADS fallback (2027-01-01)
- First live Portal Scout run: workflow succeeded overall, Punjab PPRA
  `ActiveTenders.aspx` timed out from GitHub Actions, 0 rows stored and
  `moderation_queue` remained empty. No bypass was attempted. Punjab stays
  scheduled first/respectfully retrying.
- Verified official fallback listing: `https://epads.gov.pk/` is EPADS'
  public server-rendered “Open Opportunities (Procurements)” table. Rows
  link to `/opportunities/federal/procurements/<id>` and show title,
  organization/office, `P...` reference, Published On, Closing On and
  category/procedure. EPMS detail pages were also verified public, but no
  EPMS public listing/endpoint was established, so EPADS is the fallback.
- EPADS terms page (`https://www.epads.gov.pk/terms-and-conditions`) is
  vendor/procurement terms and contains no automated-reuse permission or
  explicit scraping prohibition found in this check; `robots.txt` returned
  404. No permission is claimed.
- Portal Scout defaults are now Punjab PPRA first, then Federal PPRA EPADS.
  One capped request per source, EPADS max 100 rows, timeout/block on one
  source continues to the next, stable `P...` external ID, Federal
  jurisdiction in raw metadata, province null unless stated, no contact
  person/email/phone stored, attribution/original link, auto-published live tender + approved audit record,
  dedupe on `(source, external_id)` without resetting admin status.
- Blank `PORTAL_URLS` uses both defaults; non-blank replaces both;
  `PORTAL_URLS=off` disables portal ingestion.
- Schema/Admin source registry seed adds enabled
  `src-federal-ppra-epads`. Parent must re-run schema section, dispatch the
  workflow once, and inspect auto-published tender/audit counts. Expected
  behaviour: Punjab may time out again, then EPADS should auto-publish up
  to 100 live tenders if GitHub Actions can fetch the public listing.

## Next possible without those
(only if polish continues) PEC audit filter by kind/key · winner
province map strip · digest snooze duration options · group history
per-tender timeline · SLA reminder notification.

## Remaining-requirements tranche (2027-01-01, after EPADS)
- [x] Official PEC category limits seeded (C-A no limit; C-B PKR 4,000,000,000; C-1 2,500,000,000; C-2 1,000,000,000; C-3 500,000,000; C-4 200,000,000; C-5 65,000,000; C-6 25,000,000) from PEC Pakistani firms page, checked 2027-01-01; admin updates never overwritten.
- [x] Official PEC specialization codes seeded: 33 codes CE01–CE11, BC01–BC04, ME01–ME07, EE01–EE11 from Registration Policy Annex-E1 (amended 2024-06-28). Wrong preview code names corrected.
- [x] Explicit email/WhatsApp opt-in in Alerts UI/API/schema; saving a number alone is not consent.
- [x] Client Concierge enforces opt-in, Asia/Karachi quiet hours, instant/daily/weekly frequency + digest time, urgent ≤48h quiet bypass, Resend idempotency + escaped HTML/text, WhatsApp Cloud API template send, delivery_events dedupe; no personal numbers printed.
- [x] Team invite email route `/api/invites/send`: org-admin + pending token-hash verified, Resend gated by verified domain/from; copy-link fallback remains honest.
- [x] Payment gateway webhook `/api/payments/webhook`: HMAC-SHA256 signature, plan_config amount check, provider event idempotency, 30/365-day activation only on success. Merchant credentials remain owner-only.
- [x] E-paper readiness: Jang/Dawn/Nawaiwaqt/Express registry rows disabled with terms state; Dawn/Express republication prohibited without written permission, Jang/Nawaiwaqt permission unverified. Cropper requires EPAPER_TERMS_CONFIRMED=1 + official hosts + image/PDF; cutouts bucket private.
- [x] Civil Analyst extraction now queues to moderation pending_review with source/confidence metadata; newspaper/manual rows never auto-publish. Official portal auto-publish unchanged.
- [x] `/api/health` readiness booleans for digest-from, WhatsApp, gateway webhook, e-paper terms.
- [x] OPERATIONS.md runbook: admin role/MFA, Google consent verification, Resend domain, WhatsApp template, gateway merchant, newspaper permission, PEC sources, freshness/security measurement.
- [ ] Owner-blocked: Hostinger/domain deploy, final pricing, payment account details, Resend sending domain/from, WhatsApp Business account/template, gateway merchant credentials, newspaper publisher permission, Google consent verification, admin signup role + MFA enrolment, live pentest/uptime/p95/accuracy measurement.
- EPADS run #2 (2027-01-01): Punjab PPRA timed out again; EPADS parsed and auto-published 100 live tenders (Supabase tenders=100, all Federal PPRA EPADS). Approved audit rows failed (moderation_queue=0, Postgres 42P10 partial-index mismatch). Fix in code/schema: full unique constraint `moderation_source_external_key(source,external_id)`, manual NULL external_id leads preserved, admin-rejected no-resurrection unchanged, regression test added. NOT live-fixed until parent re-runs the "EPADS audit upsert fix" schema section in Supabase and dispatches Daily Tender Agents once to backfill 100 audit rows without duplicating tenders.

# TenderPulse Pakistan — SRS v1.3

Updated 2027-01-01. Supersedes SRS v1.2 where this document differs.
This is the ultimate pathway document: build only against this checklist,
tick features here as they land, and never claim a feature live until it
is verified on the deployed site with real data/keys.

## 1. Product

B2B SaaS tender intelligence for Pakistani construction contractors and
consultants (PEC C-A to C-6): verified tender discovery, deadline safety,
bid preparation, compliance documents, team workflow and alerts.
Brand name is **TenderPulse Pakistan** (configurable in `config/brand.ts`).

Honest state rule: preview/demo data is never presented as live tender
data, live accounts, live payments or live AI. Placeholder pricing stays
labelled until the owner confirms final pricing. PEC financial limits are
shown as "check PEC" until verified from PEC. No winner, amount, source
URL, payment account or statistic is invented.

## 2. Design lock (current, verified live)

- Dashboard **is** the homepage (`/`); `/dashboard` route preserved.
  Sidebar Command Center active on home; logo → homepage everywhere.
- Font: **Mona Sans** (headings/body/nav/table, light weights, bold capped
  ~600), JetBrains Mono tabular for PKR/PEC/dates/IDs, Jameel Noori
  Nastaleeq / Noto Nastaliq Urdu for Urdu script. **English + Urdu script
  only — no Roman Urdu anywhere on the site.**
- EN | اردو toggle everywhere; Urdu mode is RTL Nastaleeq, numbers and
  PEC codes stay LTR mono.
- Colours: navy `#102B3F`, emerald `#087F65`, natural white/slate surfaces
  (no greenish tint), amber/violet accents. No pink/purple AI look.
- Sidebar: premium light frosted glass, MediCore-clean grouped rows,
  workspace-switcher card, counts/badges, mobile drawer.
- Tender table: Variant 3C deadline timeline (Gantt Today → Closing,
  urgency groups, countdown chips), MediCore/Ahrefs-clean compact rows,
  dot-pill status/match badges.
- All Tenders filters: Dribbble-style search pill, Related chips, filter
  pills with ✓ state, bottom sheets (category grid, department/district
  searchable lists with counts), dark Apply pill. Filters: search, amount
  (bands + min/max + slider), department, province, district, category,
  source, PEC category/code, closing date (presets, calendar range,
  year/month), status, corrigendum only, AI 80%+, sort, pagination
  10/20/50/100, saved searches. **Latest Tenders is filters-free.**
- Ranked demand bars (Plausible-style inside-text), tall extruded 3D
  tender-distribution pie, floating bottom-right **AI Assistant** button
  (never WhatsApp; WhatsApp/phone/mail are footer icons).
- Home cards Portal Scout / E-Paper Vision / Bid Room: numbered,
  alternating light green `#C9E7A7` / cream `#FBFBEF`.
- Pricing: Win-Win single-price card, Starter/Pro/Enterprise tabs,
  Monthly/Annual toggle, payment modal (Raast/JazzCash/EasyPaisa/bank).
  Prices read live from Admin `plan_config` (tranche 5).
- 9 transitions (Search Expand, Skeleton Handoff, Tab Pill Glide, Toggle
  Squash, Origin-Aware Menu, Magnetic Button, Button to Progress,
  Velocity Tilt, Hold to Confirm), reduced-motion respected, 360px clean,
  zero horizontal overflow, every button click-tested mobile + desktop.

## 3. Feature checklist (62-feature audit, updated)

Baseline audit: 31 built / 22 partial / 9 missing in code; ~20% live
operational (static site + tools). Tranches 1–5 moved most "missing"
items to built-in-code; live operation still needs the owner steps in §6.

### Built in code (verified by build + live preview where static)
- Funnel/SEO: province + category pages, company/legal pages, sitemap,
  robots, JSON-LD, cookie consent, public manual tender entry
  (`/submit-tender` → moderation queue, never auto-published).
- Search/filters/split-view/AI match/corrigendum guard (see §2).
- Auth: email/password + Google OAuth button, onboarding, RBAC roles
  (user/subscriber/admin/billing/content_reviewer/super_admin), admin
  TOTP MFA prep + opt-in enforcement, invite token acceptance.
- Plans/payments: pricing from `plan_config`, trial, receipt upload,
  admin approve/reject, coupons, entitlement/blur-gate (server redaction
  + RLS `is_entitled()` + `tender_public` view), checkout amount verified
  against `plan_config` server-side.
- Workspace: Command Center, Bid Room (Kanban/List, 6-document Pakistani
  checklist, tasks, vendor quotes, org picker), Compliance Vault
  (13 document types, expiry reminders), Estimation Tools (CDR 2/3/5%,
  PEC eligibility, concrete/steel/brickwork/road BOQ + exports),
  Team & Seats (organizations, invites), Organization Tracking,
  Saved Searches, exports CSV/Excel/JSON/PDF.
- Alerts: in-app notifications incl. tracked-organization alerts
  (deduped, tranche 5); alert preferences stored.
- Admin: source registry, moderation queue, **duplicate merge**
  (similarity suggestion + explicit merge, audit-kept), **award/result
  entry** (source-cited only), coupons, plan/price config, agent kill
  switches, freshness & accuracy dashboard, payment approval, agent logs.
- Security: nonce CSP, same-origin CSRF + rate limits, Zod schemas,
  security headers, formula-injection guard (`SECURITY.md`).
- Agents (real code, clean-skip without keys): `portal_scout.py`,
  `epaper_cropper.py`, `civil_analyst.py`, `client_concierge.py`;
  GitHub Actions workflow added via browser (correct filenames).
- Supabase: project created, schema run + re-run (tranches 1–3 verified
  in dashboard), Auth URL config, Google provider enabled, GitHub
  Actions secrets for Supabase URL/keys added. Schema is re-runnable;
  owner re-runs once after each tranche.

### Partial (code ready, live data/keys pending)
- Tender ingestion: preview listing set only until one verified source
  (e.g. Punjab PPRA) is enabled with official URL + terms, then
  Federal/EPADS, then newspapers with publisher terms/attribution.
- Canonical fields (NIT, pre-bid, newspaper edition/page, confidence,
  verification, duplicate group) exist; preview rows leave them unset.
- AI Assistant answers from site tender data; grounded Q&A with source
  citations needs Gemini + real documents.
- Email digest (Resend) and WhatsApp alerts: preferences + concierge
  code ready, delivery needs keys/opt-in.
- Admin executive metrics (MRR/trials) need real subscriptions.

### Missing / later phases
- Automated JazzCash/EasyPaisa gateway + webhook (Phase 2).
- WhatsApp Business API, quiet hours/frequency completion.
- Live pentest/OWASP verification, uptime/p95/freshness/accuracy proof
  (§13 targets measured only on live data).
- PEC verified financial limits entry.

## 4. Data model (Supabase, `supabase/schema.sql`)

profiles, subscriptions, payment_proofs, tenders (+ canonical columns),
corrigendums, bid_pipeline, alert_preferences, agent_logs,
support_tickets, notifications (+ kind/dedupe_key/href),
compliance_documents, saved_searches, organizations,
organization_members, organization_invites, source_registry,
moderation_queue (+ merged status/merged_into_id), coupons,
tracked_organizations, agent_controls, plan_config, award_results.
RLS everywhere; private buckets `payment-receipts`, `compliance-vault`,
`tender-cutouts`; signed URLs only.

## 5. Pathway (in order)

1. **Go-live foundation:** Supabase ✅ project/schema/Auth/Google/secrets;
   remaining: env keys on Hostinger, final pricing, payment account
   details, domain, Hostinger Node deploy, `/api/health` liveReady,
   demo mode off.
2. **One source first:** enable one verified portal, admin review queue
   publishes, then scale sources. Never scrape unverified URLs.
3. **Monetization gate:** entitlements already enforced in code; verify
   on Node deploy, then funnel test.
4. **Alerts:** Resend 12:00 PM digest, then WhatsApp opt-in/API.
5. **Team/Vault/exports:** built; verify with real accounts.
6. **Trust/scale:** PEC verified limits, security audit, freshness/
   accuracy proof, takedown workflow.

## 6. Owner-only steps (never automated, never invented)

Final pricing confirmation · payment account numbers (Raast/JazzCash/
EasyPaisa/bank) · domain purchase · Hostinger Node deploy + env secrets ·
Gemini/Resend API keys · verified portal/e-paper URLs + publisher terms ·
WhatsApp Business API · schema re-run after each tranche (SQL Editor).

## 7. Tranche log

- T1: Compliance Vault, Saved Searches, Exports, Admin Ops.
- T2: Organizations/multi-seat, canonical fields, entitlement/blur-gate,
  BOQ export, OWASP pass.
- T3: Google OAuth, admin MFA prep, nonce CSP, org picker, invites.
- T4: Org-scoped saved searches/Vault, organization tracking, public
  tender entry, agent kill switches, plan config, freshness dashboard.
- T5: Pricing reads `plan_config` live + checkout amount verification,
  tracked-org alerts into in-app notifications, duplicate merge tool,
  award/result entry, this SRS v1.3.

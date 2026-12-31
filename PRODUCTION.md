# TenderPulse Production Checklist & Full-Stack Audit (31 Dec 2026)

## 20-item checklist
1. 404 page — app/not-found.tsx, noindex, CTA home/tenders/WhatsApp ✓
2. CTA — trial/pricing/dashboard/WhatsApp, sticky mobile CTA ✓
3. Meta title/description — layout + per-page pageMeta ✓
4. OpenGraph/Twitter — og-image.svg 1200x630 + alt ✓
5. Favicon — public/favicon.svg + manifest ✓
6. robots.txt — app/robots.ts, dashboard/admin/api disallowed ✓
7. sitemap.xml — app/sitemap.ts + /sitemap page ✓
8. Image alt — no raster images; OG alt set; SVG icons aria-labelled ✓
9. Responsive — Tailwind breakpoints, 360px tables scroll-x ✓
10. Sticky mobile CTA — PublicShell bottom bar (md:hidden) ✓
11. Loading states — app/loading.tsx + States skeleton ✓
12. Form validation — required/type/minLength client + Zod API ✓
13. Thank-you page — /thank-you noindex ✓
14. Privacy/Terms — live pages + cookie/disclaimer ✓
15. Cookie consent — CookieConsent, essential/accept, localStorage ✓
16. Analytics — GA4/Plausible env-gated, no ID = no tracking ✓
17. Contact — WhatsApp/call/email footer + contact page ✓
18. Error handling — app/error.tsx + ErrorState retry ✓
19. Accessibility — skip link, focus-visible, aria labels, reduced-motion ✓
20. Performance — static export, font weights 400-700, tabular mono ✓

## Full-stack layers
- Frontend: Next.js App Router TS Tailwind, EN/Urdu i18n RTL, typography system.
- APIs: app/api/* Zod validation + rate limiting; demo mode labelled without keys.
- DB: supabase/schema.sql 8+2 tables, RLS policies, storage bucket payment-receipts.
- Auth: Supabase Auth, middleware + AuthGate, roles user/subscriber/admin.
- Hosting: GitHub Pages static preview now; Hostinger Node later (owner).
- CI/CD: GitHub push main + gh-pages preview; workflow file pending browser add (App permission).
- Security: CSP/HSTS/X-Frame/COOP headers, RLS, no secrets in repo (.env.example only).
- Caching: static prerender + CDN; API no-store where dynamic.
- Logs/recovery: agent_logs table; DB backup via Supabase; git history rollback.
- Agents: automation/ 4 agents safe stubs, keys required for live ingestion.

## Owner steps for live
Supabase project + schema, env keys, payment accounts, final pricing, domain, Hostinger deploy, workflow file via browser.

## Principal audit upgrade (2026-12-31)
- Dashboard: full filters (source incl. Balochistan PPRA, province, district, PEC category+code, budget min/max, New Today / Corrigendum / Closing 48h, search), dynamic AI match from saved firm profile (Alerts), buyer intelligence drawer, split-view zoom in/out, summary download, real Add to Bid Room (localStorage + Supabase sync), WhatsApp full specs, live countdown, department+regional analytics.
- Tools: CDR 2/3/5% + PEC category-rank eligibility (limits labelled check PEC, none invented), BOQ mix-ratio cement bags/sand/crush, steel, brickwork, road earthwork/asphalt.
- Bid Room: kanban+list, 6-doc readiness checklist, editable team tasks, vendor quotes, notes, localStorage persistence, Supabase bid_pipeline upsert when logged in.
- Backend: schema RLS recursion fix (is_admin security-definer), bid_pipeline jsonb, corrigendum old/new dates, payment method check, tender-cutouts bucket, indexes; alerts API persists; base-path-safe API fetches.
- Agents: real stdlib implementations portal_scout / epaper_cropper / civil_analyst / client_concierge (+ common.py); no keys/URLs = labelled skip, zero fake data. Workflow 11:15 PKT + every 4h (file add via browser — App permission).
- Admin: payment approve/reject, agent logs viewer, tender inspect, GitHub Actions run link.
- Owner steps remain: Supabase project+schema+keys, payment accounts, final pricing, PORTAL_URLS/EPAPER_URLS secrets, Gemini/Resend keys, domain, Hostinger Node deploy, workflow file via browser.

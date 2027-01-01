# TenderPulse Pakistan — UI/UX Audit (2027-01-01)

Scope audited before the Charcoal & Champagne Gold redesign: dashboard-as-homepage
(Command Center), All/Latest Tenders + Dribbble filter pills/sheets, Bid Room,
Tools, Alerts, Vault, Team, Tracking, Admin, pricing, login/signup, company/legal
pages, AppShell sidebar/header, FloatingAI, EN/اردو toggle.

## Findings

1. **Tabs below greeting felt dead.** Overview only scrolled to top (no visible
   change), Analytics target sat immediately below the fold line, Latest/All
   scrolled before the tender list re-rendered (filters mount/unmount changes
   page height), active tab style was identical blue for every tab, targets
   were ~34px. Fixed: real section opening (Overview→KPI, Latest→Latest list,
   All→All+filters, Analytics→chart, Reports→department analytics), scroll
   after two frames, section flash highlight, 44px targets, distinct active state.
2. **All Tenders filters had real defects** (found by press-testing every filter
   with result-count assertions):
   - Switching province left a stale district selected → silently 0 results.
   - Amount maximum could not be cleared (clamped to minimum); typing a maximum
     below the minimum was clamped mid-keystroke.
   - Year/month filters had no removable token; no visible Clear-all near tokens.
   - Filter sheet could exceed the viewport, pushing Apply below the screen.
   - Header search (`?q=`) filtered the Latest list while filters were hidden.
   - Saved-search apply did not sync the pastel tab; per-page had no small option.
3. **Colour identity was fragmented** (royal blue / emerald / navy / pastel mixes
   from successive tranches). Unified under Charcoal & Champagne Gold tokens
   (`--tp-*` in `app/globals.css`), gold used strategically only.
4. **KPI row** duplicated greeting chips. Replaced with New Today / Closing in
   7 Days / Total Value / Matching Opportunities, all from existing tender data
   (no invented statistics; Total Value is the sum of listed estimated costs).
5. **Welcome banner** was a saturated blue block. Now ivory with charcoal text,
   Pakistan-time greeting, AI Daily Briefing gold-outline panel built from real
   counts/top match, minimal skyline art.
6. **Accessibility/touch:** focus-visible gold ring, 44px tab/pill targets,
   aria-selected/pressed/controls on tabs, reduced-motion respected.
7. **Preserved as-is (already working):** auth, APIs, schema, search, filter
   logic, charts, AI Assistant, language toggle, notifications, Bid Room
   pipeline/checklists, saved searches, exports, pagination, Latest filters-free.

## Verification

- Press tests: pastel tabs + range (desktop 1440 / mobile 390), every All
  Tenders filter with result-count assertions (desktop full, mobile subset).
- Typecheck, production build, static export; live chunk/CSS verification.
  (Headless Chrome in this VM cannot reach github.io — ERR_TUNNEL — so live
  verification is by served HTML/CSS/JS chunk identity with the tested build.)

## Video 7-prompt method — adapted / rejected

1. **Design-system lock — adapted.** Core colours charcoal `#20232B`, ivory/white,
   gold `#C99535` (tab/KPI accent colours remain functional coding, not identity);
   Mona Sans + Nastaleeq, JetBrains Mono numbers; one spacing scale.
2. **8-point grid — adapted.** `--tp-s1..s8` = 8/16/24/32/48/64 tokens.
3. **Type scale — adapted.** 34 headline / 20 section / 15 body / 13 label /
   11 micro; no 72px dashboard type.
4. **60-30-10 colour — adapted.** Light bg/white ~60, charcoal ~30, gold ~10
   for CTAs/accents/focus only.
5. **Hero depth/tilt — adapted lightweight.** Existing `VelocityTilt` CSS
   transform on KPI cards (pointer devices); **Three.js rejected** — not a
   dependency, would hurt CWV for a data dashboard.
6. **Scroll reveal — adapted lightweight.** Existing CSS `pop-in` reveals;
   **GSAP rejected** — not a dependency; reduced-motion respected.
7. **Micro-interactions — adapted.** Hover lift + press scale on tabs, pills,
   sheet options and CTAs; success shown by tick/active state and result counts.
   No purple AI-gradient look anywhere in the new theme.

# Adaptif Web — Architecture Map (CleanCut)

Quick orientation map for developers and AI agents (**CleanCut** = our 5-point agent-friendly architecture standard: small single-purpose modules, single source of truth, living architecture map, zero big-bang rewrites, and gradual refactor reminders). Keep this file short and update the status table whenever a module is extracted.

## 1. Directory Layout
- `src/pages/` — Route entrypoints (`/leads`, `/brand-style`, `/studio-adaptif-9x4k`, `/app/*`, `/api/*`).
- `src/layouts/` — Shared shells (`AppLayout.astro` for authenticated workspace, `Layout.astro` for public pages).
- `src/components/` — Reusable UI components (`SectionHeader.astro` for global section headings). Module-scoped components live under `src/components/<module>/` (e.g., `components/leads/`).
- `src/scripts/` — Shared client-side interaction modules:
  - `fieldGlowAndCaret.ts` — Global 3-phase cyan glow (hover spotlight, outward click ring, settled focus) + glowing cyan custom caret with fade-out blink.
  - `modalController.ts` — Shared modal open/close animation controller (`openModal`, `closeModal`, `bindModalDismiss`, `bindGlobalModalEscape`).
  - `src/scripts/leads/` — Modular client scripts for Adaptif Leads (`leadsBridge.ts`, `leadsApp.js`, `listsPanel.ts`, `leadFormatHelpers.js`, `smartCellPopover.js`, `emailStats.js`).
  - `src/components/CampaignTemplatePackStudio.astro`, `src/styles/campaigns/templatePackStudio.css`, `src/data/templatePackShowcase.ts`, `src/lib/templatePackSamples.ts`, `src/components/academy/HeroShowcasePacks.astro`, `src/components/academy/ImageArchVisualCards.astro`, `src/styles/academy/heroPackThemes.css` — Template Pack Studio (`Library → Template Packs`) embedding real live templates + 6 thematic full-viewport heroes, graphical Prompt Anatomy cards, and per-pack accent themes.
  - `src/lib/courseImageGenerator.ts` — Contextual Gemini/Nano Banana 16:9 image generator for course architecture cards.
- `src/styles/` — Global design system and module stylesheets:
  - `global.css` — Single source of truth for shared tokens (`--field-glow-*`), buttons (`.cms-btn`), dropdowns (`.adaptif-glass-dd`), toggles (`.cms-tabs-bar`), search icons, and status pills.
  - `src/styles/leads/` — Module stylesheets for Adaptif Leads (`leadsLayout.css`, `listsPanel.css`, `tableFooter.css`, `emailStats.css`, `activityHistory.css`, `drawerAndModals.css`, `settingsWorkspace.css`, `mailboxesAndEngine.css`).
- `src/lib/` — Pure TypeScript utilities, DB access (`leadsDb.ts`), email classifier (`emailClassifier.ts`), scraper orchestrator (`leadsScraper.ts` + `src/lib/scraper/{engineDefaults.ts,emailAndSignals.ts,auxSignals.ts,discovery.ts,reclassifyEmails.ts}`), and API helpers (`leadsOutreachUtils.ts`, `leadsActivityUtils.ts`, `leadsSmartFilterUtils.ts`, etc.).
- `src/pages/api/leads/` — Backend API routes (`lists.ts`, `outreach.ts`, `manage.ts`, `scrape.ts`, etc.).
- `.gemini/rules/` — Adaptif-specific agent rules (UX, visual QA with Playwright, Brand Style sync, circular buttons, dropdowns, toggles).

## 2. Module Refactor Status
| Module | Primary File | Status | Notes |
| :--- | :--- | :--- | :--- |
| **Adaptif Leads** | `src/pages/leads.astro` (~1,092 lines, down from 13,758) | Modularized | Components in `src/components/leads/` (`ListsPanel`, `PeopleTableFooter`, `EmailStatsSection`, `LeadDrawer`, `ActionModals`, `SettingsModal`, `EngineModal`, `ConnectMailboxModal`); CSS in `src/styles/leads/` (8 files); scripts in `src/scripts/leads/` (`leadsBridge.ts`, `leadsApp.js`, `listsPanel.ts`). |
| **Adaptif Course Generator / Academy** | `src/pages/campaign-builder.astro` | Partial (Campaigns modularized) | Campaigns Hub modularized: `src/components/StudioCampaignsModule.astro` (~165 lines, down from 1,269), `src/components/campaigns/CampaignModals.astro`, `src/scripts/campaigns/{campaignHub.ts,campaignModuleClient.ts}`, `src/styles/campaigns/{campaignHub.css,campaignModals.css}`. Shared course + landing engine in `src/lib/academyGenerator.ts` and `src/lib/coursePipeline.ts`. Slide Viewer chrome in `src/styles/academy/slideViewerChrome.css`. Admin APIs under `src/pages/api/academy/` and `src/pages/api/campaigns/` (including `preview-snapshot.ts`) protected by `hasValidStudioSession`. |
| **Adaptif Brand Style** | `src/pages/brand-style.astro` (~1,860 lines, down from 3,728) | Partial (modularized CSS, sections & kit) | Styles extracted to `src/styles/brand-style/brandStylePage.css`; components in `src/components/brand-style/` (`BrandMarksSection`, `BrandStyleSidebar`, `BrandKitShareModal`, `ColorTokensSection`, `CoursePresetsSection`, `EditorialMetricsSection`, `SurfaceHierarchySection`); live public kit helper in `src/lib/brandStyleKit.ts` with endpoints under `src/pages/brand-style/` (`kit`, `adaptif.css`, `adaptif-core.css`, `tokens.json`, `guide.md`); semantic `light-dark()` theme layer in `src/styles/tokens.css`; official PDF vector assets in `public/brand/`. |
| **Adaptif Task Manager / App** | `src/layouts/AppLayout.astro`, `src/pages/app/*` | Pending | Remind before large edits to split touched panels into focused modules. |
| **Adaptif Studio** | `src/pages/studio-adaptif-9x4k.astro` (~1,592 lines, down from 2,708) | Partial (modularized CSS) | Styles extracted to `src/styles/studio/studioPage.css`; modules under `src/components/Studio*`; auth helper `issueStudioSessionCookieIfAuthorized()` in `src/lib/studioAuth.ts`; env diagnostics at `GET /api/studio/health` (`src/lib/envCheck.ts`). |

## 3. Conventions
- Prefer files under ~400 lines with one responsibility each.
- Define shared styles once in `src/styles/global.css` and showcase new reusable patterns in `src/pages/brand-style.astro`.
- All circular icon/close buttons use `.cms-btn` (`border-radius: 999px; padding: 0;`).
- Open dropdown/filter triggers keep the active cyan glass state (`active-dropdown-triggers.md`).

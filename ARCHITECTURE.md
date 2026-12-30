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
| **Adaptif Course Generator / Academy** | `src/pages/campaign-builder.astro` (287 lines; `/course-builder` redirects here) | Pending (partial) | Shared course + landing engine extracted to `src/lib/academyGenerator.ts` (reused by Campaign Builder `generate-step.ts` and `api/academy/generate.ts`), plus staged orchestration & anti-slop quality audit in `src/lib/coursePipeline.ts`. Client scripts under `src/scripts/academy/`: `fileParser.ts`, `trendAndCapture.ts`, `sidebarList.ts`. Slide Viewer Brand Style chrome extracted to `src/styles/academy/slideViewerChrome.css` with Native/PDF source switch (`activeDeckSource`). Campaign Hub (Gallery -> Hub, no left sidebar) modularized into `src/styles/campaigns/campaignHub.css`, `src/scripts/campaigns/campaignHub.ts`, and refactored `src/components/StudioCampaignsModule.astro`. Campaign Builder UI aligned with Brand Style (glass search, `EN/ES` toggle, Blueprint Approval, Publish Gate, Course Landing link, Pieces to Create checkboxes, Campaign Template Pack dropdown). Global `initFieldGlowAndCaret()` active with semantic tones (cyan, crimson/danger, neutral/white). Admin APIs under `src/pages/api/academy/` protected by `hasValidStudioSession`. |
| **Adaptif Brand Style** | `src/pages/brand-style.astro` | Partial (modularized kit) | Modularized components in `src/components/brand-style/` (`BrandMarksSection`, `BrandStyleSidebar`, `BrandKitShareModal`); live public kit helper in `src/lib/brandStyleKit.ts` with endpoints under `src/pages/brand-style/` (`kit`, `adaptif.css`, `adaptif-core.css`, `tokens.json`, `guide.md`); semantic `light-dark()` theme layer in `src/styles/tokens.css`; official PDF vector assets in `public/brand/`. |
| **Adaptif Task Manager / App** | `src/layouts/AppLayout.astro`, `src/pages/app/*` | Pending | Remind before large edits to split touched panels into focused modules. |
| **Adaptif Studio** | `src/pages/studio-adaptif-9x4k.astro` | Pending | Already partially modular under `src/components/Studio*`. |

## 3. Conventions
- Prefer files under ~400 lines with one responsibility each.
- Define shared styles once in `src/styles/global.css` and showcase new reusable patterns in `src/pages/brand-style.astro`.
- All circular icon/close buttons use `.cms-btn` (`border-radius: 999px; padding: 0;`).
- Open dropdown/filter triggers keep the active cyan glass state (`active-dropdown-triggers.md`).

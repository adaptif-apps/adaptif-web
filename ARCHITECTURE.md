# Adaptif Web — Architecture Map (CleanCut)

Quick orientation map for developers and AI agents (**CleanCut** = our 5-point agent-friendly architecture standard: small single-purpose modules, single source of truth, living architecture map, zero big-bang rewrites, and gradual refactor reminders). Keep this file short and update the status table whenever a module is extracted.

## 1. Directory Layout
- `src/pages/` — Route entrypoints (`/leads`, `/brand-style`, `/studio-adaptif-9x4k`, `/app/*`, `/api/*`).
- `src/layouts/` — Shared shells (`AppLayout.astro` for authenticated workspace, `Layout.astro` for public pages).
- `src/components/` — Reusable UI components. Module-scoped components live under `src/components/<module>/` (e.g., `components/leads/`).
- `src/scripts/` — Shared client-side interaction modules:
  - `fieldGlowAndCaret.ts` — Global 3-phase cyan glow (hover spotlight, outward click ring, settled focus) + glowing cyan custom caret with fade-out blink.
  - `src/scripts/leads/` — Modular client scripts for Adaptif Leads (`leadsBridge.ts`, `leadsApp.js`, `listsPanel.ts`, `leadFormatHelpers.js`, `smartCellPopover.js`, `emailStats.js`).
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
| **Adaptif Course Generator / Academy** | `src/pages/campaign-builder.astro` (287 lines; `/course-builder` redirects here) | Pending (partial) | File parsing (`src/scripts/academy/fileParser.ts`) and inline Trend Finder + Interface Capture (`src/scripts/academy/trendAndCapture.ts`) extracted; global `initFieldGlowAndCaret()` active on `/campaign-builder`. Oversized modules to split incrementally when edited: `AcademySlideViewer.astro` (4,801 lines), `StudioAcademyModule.astro` (~4,010 lines), `AcademyTemplatesGallery.astro` (2,096 lines), `academyDb.ts` (1,472 lines), `AcademyGeneratorModal.astro` (~1,143 lines). Admin APIs under `src/pages/api/academy/` protected by `hasValidStudioSession`. |
| **Adaptif Brand Style** | `src/pages/brand-style.astro` | Pending | Synced visually with `global.css` and `fieldGlowAndCaret.ts`; keep extracting demos only when edited. |
| **Adaptif Task Manager / App** | `src/layouts/AppLayout.astro`, `src/pages/app/*` | Pending | Remind before large edits to split touched panels into focused modules. |
| **Adaptif Studio** | `src/pages/studio-adaptif-9x4k.astro` | Pending | Already partially modular under `src/components/Studio*`. |

## 3. Conventions
- Prefer files under ~400 lines with one responsibility each.
- Define shared styles once in `src/styles/global.css` and showcase new reusable patterns in `src/pages/brand-style.astro`.
- All circular icon/close buttons use `.cms-btn` (`border-radius: 999px; padding: 0;`).
- Open dropdown/filter triggers keep the active cyan glass state (`active-dropdown-triggers.md`).

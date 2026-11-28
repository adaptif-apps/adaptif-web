# Adaptif Ecosystem Territory Boundaries

This repository hosts three distinct functional territories that share the **Adaptif Brand Design System** (`src/styles/tokens.css`, `src/styles/global.css`) while staying strictly decoupled in logic, routes, and performance.

## 1. Territories

- **Web (Public Site / Marketing / Blog / Academy):**
  - `src/pages/index.astro`, `services.astro`, `why-us.astro`, `pricing.astro`, `our-work.astro`, `audit.astro`, `blog/**`, `academy/**`, etc.
  - `src/layouts/Layout.astro`
  - Public landing/marketing components in `src/components/` (non-`Studio*`, non-`app/*`)
  - Public APIs (`src/pages/api/blog/**`, `academy/**`, `book-call/**`, `forms/**`, etc.)

- **Preferences (Studio / CMS / Integrations):**
  - `src/pages/studio-adaptif-9x4k.astro`
  - `src/components/Studio*.astro`, `GlobalPageEditor.astro`
  - `src/lib/studioAuth.ts`, `cmsContentDb.ts`, `seoDb.ts`, `klaviyoDb.ts`, `activeCampaignDb.ts`, `whatsappDb.ts`, `turnstile.ts`
  - `src/pages/api/studio/**`, `cms/**`, `seo/**`, `integrations/**`, `klaviyo/**`, `activecampaign/**`, `whatsapp/**`

- **App (Workspace / CRM / Tickets / Chat):**
  - `src/pages/app/**`
  - `src/layouts/AppLayout.astro`
  - `src/components/app/**`
  - `src/lib/app/**`
  - `src/pages/api/app/**`

- **Shared Brand & UI Layer:**
  - `src/styles/tokens.css`, `src/styles/global.css`
  - `src/components/shared/**` (purely presentational UI reused across territories)

## 2. Isolation Rules

1. **No Cross-Territory Edits Without Explicit Request:**
   - When the user asks for changes in **App**, DO NOT modify files belonging to **Web** or **Preferences** (and vice versa).
2. **UI Reuse is Allowed:**
   - You MAY read or import purely visual UI/styles from **Web** or **Preferences** into **App** (or extract shared visual primitives into `src/components/shared/`) without altering the source territory's behavior.
3. **Zero Performance Leakage:**
   - **App** scripts, styles, and state MUST NOT be imported into `Layout.astro` or any **Web** page.
   - **Web** marketing scripts/trackers MUST NOT be imported into `AppLayout.astro`.

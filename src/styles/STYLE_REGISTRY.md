# Adaptif Global Style Registry

This is the single source of truth for global design tokens and reusable UI classes shared across both the public website (`src/layouts/Layout.astro`) and Studio Preferences (`src/pages/studio-adaptif-9x4k.astro`).

- **Tokens:** `src/styles/tokens.css`
- **Global Stylesheet:** `src/styles/global.css`

---

## 1. Buttons (`.adaptif-btn` & `.cms-btn`)

Defined in `src/styles/global.css`.

### Primary & Bevel Buttons (`.adaptif-btn`)
Controlled via CSS custom properties (`--btn-bg-top`, `--btn-bg-mid`, `--btn-bg-bottom`, `--btn-color`, `--btn-specular`, `--btn-glow`, `--btn-shadow`, `--btn-shadow-hover`, `--btn-text-shadow`).

| Class | Purpose | Notes |
| --- | --- | --- |
| `.adaptif-btn` | Primary CTA button (cyan gradient, specular highlight, glow, spring hover) | Default size: `padding: 14px 32px` |
| `.adaptif-btn--dark` | Secondary / dark obsidian button (same bevel & glow mechanics) | Combine with `.adaptif-btn` |
| `.adaptif-btn--danger` | Destructive action button (red gradient, same bevel & glow mechanics) | Combine with `.adaptif-btn` |
| `.adaptif-btn--sm` | Compact size (`padding: 9px 18px; font-size: 0.84rem`) | Use for primary `+ New ...` and `Save ...` CTAs |

### Sober Outline Pill Buttons (`.cms-btn`)
Used for secondary/item header actions and utility controls across both public and Preferences UIs:

| Class | Purpose |
| --- | --- |
| `.cms-btn` | Neutral translucent dark pill (`border: 1px solid rgba(148, 163, 184, 0.26)`) |
| `.cms-btn--save` | Cyan-tinted outline pill for save/accent actions |
| `.cms-btn--danger` | Red-tinted outline pill for `Delete` / `Remove PDF` actions |
| `.app-btn-primary` | Task Manager primary cyan pill button (governed by `global.css`) |
| `.app-btn-ghost` | Task Manager secondary translucent pill button (governed by `global.css`) |

### Links (`.studio-link`)
| Class | Purpose |
| --- | --- |
| `.studio-link` | Clean cyan navigation/external link (`↗`) with subtle hover surface |
| `.studio-link--inline` | Compact inline link variant inside form labels or steps |

---

## 2. Typography & Eyebrows

| Class | Purpose |
| --- | --- |
| `.adaptif-eyebrow` / `.studio-eyebrow` | Canonical uppercase section eyebrow (`--color-brand-cyan`, `0.82rem`, `font-weight: 700`, `letter-spacing: 0.12em`) |
| `.studio-title` | Display serif section heading (`--font-serif`, `2.2rem`, with italic cyan `<span>` accent) |
| `.adaptif-eyebrow--light` | Light-theme eyebrow variant (`#0284c7`) |
| `.title-highlight` | Celestial cyan gradient highlight for display headings |
| `.text-glow-blue` | White-to-blue gradient text |
| `.text-gradient-subtle` | Subtle white gradient text |

---

## 3. Tags & Badges (`.adaptif-tag`)

| Class | Purpose |
| --- | --- |
| `.adaptif-tag` | Base rectangular badge (`border-radius: 4px`, `0.62rem`, uppercase) |
| `.adaptif-tag--white` | High-contrast white badge |
| `.adaptif-tag--cyan` | Translucent cyan badge |
| `.adaptif-tag--muted` | Subtle muted badge |
| `.cms-status-badge` | Pill status badge (`.is-published`, `.is-scheduled`, default draft) |
| `.cms-tabs-bar` / `.cms-tab-btn` | Segmented pill tab bar (`.is-active` for selected tab, auto-animated sliding `.cms-tabs-indicator` via `src/lib/cmsTabs.ts`) |

---

## 4. Surfaces & Layout

| Class | Purpose |
| --- | --- |
| `.container` | Centered max-width container (`--container-max`) with responsive horizontal padding |
| `.glass-panel` | Frosted dark glass surface (`--glass-bg-card`, `--glass-blur-md`, `--border-hairline`, `--shadow-bevel-card`) |
| `.adaptif-bg-global` | Global Dark/Light page background class (`--bg-global`, `light-dark(#e9eff7, #010307)`) |
| `.adaptif-bg-stage` | Distinct recessed stage background class (`--bg-stage`, `light-dark(#dfe7f2, #070e1d)`) for nested demos and showcase stages |
| `.adaptif-bg-dots` | Subtle 18px dot-grid showcase backdrop for widget slides and UI displays (Dark and Light) |
| `.adaptif-active-glow` | Global active/selected frosted illuminated glass state matching focused search/text fields |
| `.adaptif-frame` | Base surface transition wrapper for the Surface & Frame Hierarchy system (`/brand-style#surfaces`) |
| `.adaptif-level-0` .. `.adaptif-level-4` | Tonal elevation steps (`--tone-l0` Canvas, `--tone-l1` Recessed, `--tone-l2` Surface, `--tone-l3` Elevated, `--tone-l4` Floating) |
| `.adaptif-frame--frosted` | Translucent frosted glass finish that visually recedes (sidebars, toolbars, support containers) |
| `.adaptif-frame--volume` | Beveled tactile surface finish with specular highlight and drop shadow that visually advances (primary cards, active controls, modals) |
| `.adaptif-frame--interactive` | Subtle hover lift (`translateY(-1px)`) and border accent shift for clickable framed containers |
| `.gi-flat-layout` / `.gi-section-band` | Canonical Preferences flat 2-column split-section layout with `1px` hairline dividers |
| `.gi-section-aside` / `.gi-section-main` / `.gi-section-heading` | Left metadata rail (Roboto heading + description) and right control/content column |
| `.adaptif-upsell-banner` | Cross-sell / upsell banner card (`.adaptif-upsell-banner--compact` for mid-article/preview) |
| `.adaptif-input` | Standard dark glass form input |
| `.cms-item-title-bar` / `.cms-item-title-input` | Inline editable serif title bar with status badge |

---

## 5. Key Design Tokens (`src/styles/tokens.css`)

- **Colors:** `--color-void`, `--color-obsidian-950`, `--color-brand-cyan`, `--color-cyan-400`, `--color-blue-radiant`, `--color-text-primary`, `--color-text-secondary`, `--color-text-white`, `--color-status-success`, `--color-status-warning`, `--color-status-danger`, `--color-status-info`
- **Fonts:** `--font-family-display` (`Instrument Serif`), `--font-family-body` (`Roboto`), `--font-serif`, `--font-sans`, `--font-mono`
- **Radii & Motion:** `--radius-pill`, `--duration-fast`, `--ease-spring`
- **Shadows:** `--shadow-button-primary`, `--shadow-button-hover`, `--shadow-bevel-card`


---

## 6. Form Controls, Switches, Badges & Feedback

| Class | Purpose |
| --- | --- |
| `.adaptif-checkbox` | Custom dark obsidian checkbox with cyan checkmark (also auto-applied inside `.studio-surface`) |
| `.adaptif-switch` / `.adaptif-switch-input` / `.adaptif-switch-track` | Pill toggle switch with cyan active state |
| `.np-switch` / `.np-switch-thumb` | Accessible `role="switch"` button toggle variant (`aria-checked="true"`) |
| `.app-cselect-trigger` / `.app-cselect-menu` / `.app-cselect-option` | Portal-based custom select dropdown for Task Manager (shares tokens with `.studio-dropdown`) |
| `.adaptif-file-btn` | Cyan-tinted pill file selector button (also auto-applied to `input[type="file"]::file-selector-button` in `.studio-surface`) |
| `.adaptif-dropzone` | Dashed cyan file upload dropzone |
| `.adaptif-badge` | Semantic pill badge (`--success`, `--warning`, `--danger`, `--info`, `--purple`) |
| `.status-pill` / `.prio-badge` / `.meta-pill` / `.internal-badge` | Task Manager status (`.status-pending`, `.status-accepted`) and priority (`.prio-low`, `--medium`, `--high`, `--urgent`) pills |
| `.lead-source-pill` / `.fit-score-pill` | Leads source badge and progress-bar fit score pill (`--high`, `--mid`, `--low`) |
| `.adaptif-status-dot` | 7px status indicator dot (`--verified`, `--inferred`, `--pending`) |
| `.acd-tip-wrap` / `.acd-tip-btn` / `.acd-tip-box` | Hover/focus floating tooltip |
| `.adaptif-toast` | Floating bottom-right notification toast (`.is-visible`, `.is-error`, `.is-success`) |

---

## 7. Modals & Data Tables

| Class | Purpose |
| --- | --- |
| `.adaptif-modal-backdrop` / `.adaptif-modal` | Blurred obsidian modal overlay and glassmorphic dialog (`--wide` for 680px) |
| `.adaptif-modal-head` / `.adaptif-modal-title` / `.adaptif-modal-foot` | Modal header with serif title and right-aligned action footer |
| `.adaptif-table-card` / `.adaptif-table-scroll` / `.adaptif-table` | Obsidian glass data table container with sticky-feel uppercase headers and hover rows |

---

## 8. Rich Text, Floating Toolbars, Tooltips & Popovers

| Class | Purpose |
| --- | --- |
| `.rt-wrap` / `.rt-editor` / `.rt-view` | Obsidian rich text editor & rendered view (`--font-sans`, cyan focus ring) |
| `.rt-toolbar` / `.rt-tb-row` / `.rt-tb-btn` / `.rt-tb-sep` | Floating rich text selection toolbar with active states and separators |
| `.rt-popover-shell` / `.rt-popover` / `.rt-pop-item` | Animated floating sub-popover inside `.rt-toolbar` |
| `.rt-swatch-grid` / `.rt-swatch` / `.rt-link-row` | Color swatch picker and inline URL input bar |
| `.rt-tooltip` / `.rt-tooltip-kbd` / `.rt-tooltip-arrow` | Morphing floating tooltip with keyboard shortcut pill (`⌘B`, `⌘K`, etc.) |
| `.app-truncate-tooltip` | Fixed floating hover tooltip for truncated table/list text |
| `.adaptif-popover` | Shared glassmorphic floating popover surface |
| `.rt-mention` / `.rt-mention-menu` / `.rt-mention-item` | Inline `@mention` pill and autocomplete floating menu |
| `.rt-banner` / `.rt-toggle` / `.rt-badge` | Callout banner, animated collapsible `<details>` block (custom cyan chevron + `::details-content` transition), and colored rich text pills |

---

## 9. Master Sidebar System (`.adaptif-sidebar`)

| Class | Purpose |
| --- | --- |
| `.adaptif-sidebar` | Master left-panel container (`--adaptif-sidebar-width: 260px`, `--adaptif-sidebar-pad-y: 16px`, `--adaptif-sidebar-pad-x: 14px`, `obsidian glass` gradient, `backdrop-filter: blur(18px)`, `border-right: var(--border-hairline)`) |
| `.adaptif-sidebar--sticky` | Sticky sidebar flush-left below 61px topbar (used in Brand Style, Task Manager, and standalone Course Builder) |
| `.adaptif-sidebar--full` | Full-viewport-height sticky sidebar flush-left (used in Studio Preferences) |
| `.adaptif-sidebar--panel` | Embedded split-pane list panel sub-style (used in Studio CMS modules) |
| `.adaptif-sidebar-search-wrap` / `.adaptif-sidebar-search` | Standardized top search bar with `.adaptif-sidebar-search-ico` SVG, bottom hairline divider, and 10px radius input |
| `.adaptif-sidebar-list` | Scrollable vertical list container inside search-enabled sidebars (`gap: 4px`) |
| `.adaptif-sidebar-label` | Uppercase section group heading inside sidebars |
| `.adaptif-sidebar-nav` / `.adaptif-sidebar-item` | Navigation stack and item button/link with `.is-active` cyan highlight |
| `.adaptif-sidebar-count` / `.adaptif-sidebar-footer` | Right-aligned count indicator and sticky bottom footer fade |

---

## 10. Global FAQ Accordion & Web Patterns (`.adaptif-faq`, `/brand-style#webcards`, `/brand-style#editorial`)

| Class | Purpose |
| --- | --- |
| `.adaptif-faq` | Global native `<details>` FAQ accordion container (`interpolate-size: allow-keywords`, `::details-content` smooth `210ms cubic-bezier(0.22, 1, 0.36, 1)` open/close animation, used in Home, Pricing, Audit `FaqSection.astro`, and Brand Style) |
| `.adaptif-faq__icon` | Cyan `+` indicator that smoothly rotates `45deg` on `[open]` (`200ms cubic-bezier(0.22, 1, 0.36, 1)`) |
| `.glass-panel` / `.adaptif-upsell-banner` | Frosted glass surface and cross-sell upsell banner documented in Brand Style (`10 · Web Cards & Banners`) |

---

## 11. Simplified 9-Color Palette, Semantic `light-dark()` Layer & Global Shadow

- **Core Brand (6):** `Obsidian` (`#010307`, `--color-void`), `Brand Navy` (`#203866`, `--color-brand-navy`), `Brand Cyan` (`#48C8FF`, `--color-brand-cyan`), `Brand Cream` (`#FFFEF6`, `--color-brand-cream`), `Text Primary` (`#F4F7FB`, `--color-text-primary`), `Text Muted` (`#94A3B8`, `--color-text-secondary`).
- **Status (3):** `Success Green` (`#34D399`, `--color-status-success`), `Warning Yellow` (`#FBBF24`, `--color-status-warning`), `Danger Red` (`#F87171`, `--color-status-danger`).
- **Semantic Theme Layer (`tokens.css`):** 24 `light-dark()` tokens (`--surface-*`, `--ink-*`, `--line-*`, `--*-surface`) automatically flip between Dark and Light mode when `color-scheme` changes.
- **Unified Projected Shadow:** `--shadow-ui-drop: 0px 4px 6px var(--shadow-ui-drop-color)` (automatically adjusts shadow opacity between Dark and Light).
- **Empty & Error States:** `.adaptif-empty-state` and `.adaptif-error-state` consume semantic tokens directly for automatic theme parity.
- **Live Brand Kit Endpoints:** `/brand-style/kit` (HTML folder + JSON manifest), `/brand-style/adaptif.css`, `/brand-style/adaptif-core.css`, `/brand-style/tokens.json`, and `/brand-style/guide.md`.
- **Official Vector Assets:** `src/data/brandAssets.ts` (9 extracted PDF assets served from `public/brand/`).

# Adaptif Brand Style: Visual Single Source of Truth

**Adaptif Brand Style** (`/brand-style`) is the **single visual source of truth** for the entire ecosystem (Leads, Course Generator, Campaign Builder, Studio, App, Toolbox). Every visual element, token, and pattern must stay permanently visible and synchronized there so the user can visually audit and adjust anything in one place:

1. **Adaptif Brand Style Is the Source of Truth:**
   - All shared UI styles and tokens (colors, typography, buttons, toggles, inputs, textareas, search bars, dropdowns, checkboxes, chips, progress bars, dropzones, badges, status pills, composer cards, focus/hover glows) live once in `src/styles/global.css`, and shared interactive behaviors live once in `src/scripts/` (e.g., `fieldGlowAndCaret.ts`).

2. **Connected Changes Must Reflect in Brand Style:**
   - Whenever a visual change is made to an element connected to global CSS / tokens, verify and ensure that the change is automatically reflected in `/brand-style` (no local overrides shadowing the global rule).

3. **Register New Unconnected Elements in Brand Style:**
   - Whenever a visual change creates or modifies a reusable element that is **not yet registered** in `/brand-style`, promote its styles to `src/styles/global.css` and add a live sample inside `src/pages/brand-style.astro` in the same pass, using the exact same global classes and scripts.

4. **Replace Duplicates With the Brand Style Version:**
   - Whenever auditing or editing a view and spotting an element that duplicates something already defined in Brand Style (e.g., a one-off button, toggle, input, search bar, checkbox, or dropdown with slightly different styles), **replace it** with the canonical Brand Style class/component instead of keeping parallel variants.

5. **Keep Shared Scripts Connected:**
   - Ensure every shared interactive script (such as `fieldGlowAndCaret.ts`, `segmentedToggle.ts`, `studioDropdown.ts`) is imported in `src/pages/brand-style.astro` as well as in production pages so Brand Style behaves identically to live tools.

# Bidirectional Sync With Adaptif Brand Style

Keep **Adaptif Brand Style** (`/brand-style`) and all app views (`/leads`, Studio, App) permanently in sync without duplicating styles:

1. **Single Source of Truth:**
   - Always define shared UI styles (tokens, buttons, toggles, inputs, search bars, dropdowns, badges, status pills, composer cards, focus/hover glows) once in `src/styles/global.css`, and shared interactive behaviors once in `src/scripts/` (e.g., `fieldGlowAndCaret.ts`).
   - Never copy-paste global styles into page-scoped `<style>` blocks; changing a shared rule updates Brand Style and every view simultaneously.

2. **Add Live Samples for New Global Patterns:**
   - Whenever a **new** reusable UI component or interaction pattern is created in any view (not just a tweak to an existing token), add a live sample using the exact same global class/script inside `src/pages/brand-style.astro` in the same pass.

3. **Keep Shared Scripts Connected:**
   - When adding a new shared UI script used by interactive elements, ensure it is imported in `src/pages/brand-style.astro` (as well as `AppLayout.astro` / standalone pages like `leads.astro`) so Brand Style always behaves identically to production views.

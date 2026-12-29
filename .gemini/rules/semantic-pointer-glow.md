# Semantic Pointer Glow & Click Ring Rule

- The pointer-following hover spotlight (`.adaptif-field-glow-hover`) and outward click ring (`.adaptif-field-glow-ring`) **must match the semantic color of the control**:
  - **Destructive / Danger buttons** (`.cms-btn--danger` or `[data-glow-tone="danger"]`): use **crimson / red** spotlight and click ring (`.is-danger`).
  - **Neutral / White frosted glass buttons** (plain `.cms-btn` without `--save`/`--danger`, `.adaptif-btn--dark`, or `[data-glow-tone="neutral"]`): use **soft white / silver** spotlight and click ring (`.is-neutral`).
  - **Cyan / Interactive / Primary / Active-state controls** (`.cms-btn--save`, inputs, textareas, search bars, dropdown triggers, filter pills, sidebar items, or `[data-glow-tone="cyan"]`): use the default Adaptif **cyan** spotlight and click ring.
- Always implement tone variants centrally in `src/scripts/fieldGlowAndCaret.ts` and `src/styles/global.css` so **Adaptif Brand Style** (`/brand-style`) and every live tool behave identically.

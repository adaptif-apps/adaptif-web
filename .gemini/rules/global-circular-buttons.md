# Global Circular Icon & Close Buttons

- **Always use the global frosted glass circle style for icon-only and close buttons:** Never rely on `.icon-mini-btn` outside `.leads-drawer-head` (where it lacks the global frosted glass surface) or invent one-off border/background styles for `×`, filter, search, arrow, or action buttons.
- **Standard pattern:** Use `class="cms-btn"` with `width: 33px; height: 33px; padding: 0; border-radius: 999px;` (so it inherits the exact subtle white glass surface, instant hover without double glow, pointer-following cyan spotlight, click ring, and active cyan open state from `src/styles/global.css`).
- **Keep Brand Style in sync:** Circular icon buttons (`33px`, default and open cyan states) are showcased in `src/pages/brand-style.astro` under `04 · Actions`.

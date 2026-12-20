# Segmented Toggles & Pill Switcher Animation Rule

- Every segmented control or pill toggle bar in Adaptif (`.cms-tabs-bar`, `.adaptif-segmented`, and any equivalent multi-option switcher) **must** animate transitions with a smooth sliding active indicator pill (`220ms cubic-bezier(0.22, 1, 0.36, 1)`) plus subtle tactile press feedback (`scale(0.97)`).
- **Unified frosted cyan active pill:** Style the sliding active indicator using the shared `--field-glow-focus-bg-start`, `--field-glow-focus-bg-end`, and `inset 0px 0px 6px var(--field-glow-focus-inset)` tokens so toggles match active search bars and inputs.
- **Single blur layer (no double-pill ghosting):** Keep `backdrop-filter` and `isolation: isolate` only on the outer toggle bar (`.cms-tabs-bar`). Never leave `backdrop-filter`, `background`, or `box-shadow` on individual `.cms-tab-btn` elements or the sliding `.cms-tabs-indicator`, so the pill never doubles or turns milky mid-transition.
- Reuse shared helpers (`.cms-tabs-bar` + `initCmsTabsIndicators()` or `.adaptif-segmented` + `initSegmentedToggles()`) rather than duplicating per-component animation code.

# Adaptif App — Open & Close Animation Rule

**Every UI component that opens or closes**—including side panels, drawers, modals/dialogs, dropdowns, popovers, floating toolbars, search bars, and tooltips—**must animate smoothly both on open AND on close**.

## Mandatory Implementation Standards

1. **Bidirectional Transitions (Never Snap to `display: none` on Close):**
   - Never hide an open component immediately with `element.hidden = true` or `display: none` before its exit animation finishes.
   - Use a state class (e.g., `.is-open` / `.is-visible`) to drive `opacity`, `transform` (`translateX` / `translateY` / `scale`), or `grid-template-rows` (`0fr` ↔ `1fr`), and only set `hidden = true` after the exit transition completes (cancelling any pending close timer if re-opened mid-transition).

2. **Timing & Easing:**
   - Keep open/close durations crisp and tactile: `160–240ms` with `cubic-bezier(0.22, 1, 0.36, 1)` (exponential ease-out).
   - Panels docked on the right (`#ticket-dock`) slide in/out horizontally (`translateX(100%)` ↔ `translateX(0)` + `opacity`).

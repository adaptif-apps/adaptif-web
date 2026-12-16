# Tooltip Stacking & Overflow Rule

Tooltips (`.acd-tip-box` or any hover/focus popover) inside collapsible accordions, cards, or near sticky/section headers must never be clipped or covered:

1. **No `overflow: hidden` on settled open containers:** Keep `overflow: hidden` only while collapsed or actively animating (`is-acc-animating`); once open and settled, set `overflow: visible` so tooltips and dropdown menus can extend freely outside the body.
2. **Elevate parent stacking context on hover/focus:** Give the containing section/item `position: relative; z-index: 30;` on `:has(.acd-tip-wrap:hover), :has(.acd-tip-wrap:focus-within)` so tooltips always render above adjacent section headers and sticky column headers (`z-index: 12`).
3. **Edge-aware horizontal alignment:** For tooltips near the left or right edge of the viewport, align `left: 0` (or `right: 0`) instead of `left: 50%; transform: translateX(-50%)` so text never clips off-screen.

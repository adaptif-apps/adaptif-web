# Active Cyan State for Open Dropdown & Filter Triggers

Whenever a dropdown, popover, listbox, or filter trigger button has its menu open (`.is-open` on its wrapper or `aria-expanded="true"` on the trigger):

- **Shared cyan glass surface:** Always style the open trigger with the same active cyan tokens used by focused inputs and search bars (`--field-glow-focus-bg-start`, `--field-glow-focus-bg-end`, and `inset 0px 0px 6px var(--field-glow-focus-inset)`).
- **Glowing cyan icon:** Switch the trigger icon (`svg` / chevron) to `var(--field-glow-cyan)` with `filter: drop-shadow(0 0 5px var(--field-glow-icon-drop))`.
- **No white hover blowout while open:** Keep the button's white glass hover overlay (`::after`) at `opacity: 0` while open so hovering the active trigger never washes out the cyan state.
- **Keep it global:** Apply these rules through shared selectors in `src/styles/global.css` (`.adaptif-glass-dd.is-open`, `.outreach-dropdown.is-open > .cms-btn`, `.cms-btn[aria-haspopup][aria-expanded="true"]`, `.icon-mini-btn[aria-haspopup][aria-expanded="true"]`) instead of one-off per-button overrides.

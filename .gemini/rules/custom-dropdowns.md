# Custom Global Dropdowns (Never Use Native `<select>` UI)

- **Always use the project's custom dropdown component (`.outreach-dropdown`):** Never render raw native `<select>` elements in new user-facing UI (drawers, filters, forms, and modals). Legacy `<select>` elements inside `.studio-main` are auto-enhanced into `.studio-dropdown` (see `design-system.md`), where programmatic updates must call `window.__STUDIO_SYNC_SELECT__?.(selectEl)`.
- **Standard pattern:** `<input type="hidden">` + `.outreach-dropdown` containing `.outreach-dropdown-trigger` (with `.outreach-dropdown-label` and standard chevron SVG) and `.outreach-dropdown-menu` (`.outreach-dropdown-option` buttons).
- **Open & close animation:** Follow `adaptif-open-close-animations.md` (bidirectional `150–220ms cubic-bezier(0.22, 1, 0.36, 1)`, chevron rotation, no instant `hidden = true` before exit completes, use `toggleDropdownAnimated`). For portaled menus appended to `document.body`, define base transition styles under `:global(...)` so Astro scoping does not strip them.
- **Active cyan trigger state:** Follow `active-dropdown-triggers.md` whenever a dropdown menu is open.

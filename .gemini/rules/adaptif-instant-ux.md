# Adaptif App — Instant-Feel / Local-Speed UX Rule

Every structural change, new view, or interactive component in Adaptif App **must feel instantaneous and local (0ms perceived latency)**. Nothing in the app should feel "reloadable" or sluggish.

## Mandatory Engineering Standards

1. **Zero Full-Page Reloads (`window.location.reload()`):**
   - Never use `window.location.reload()` after user mutations (sending a comment/message, saving ticket edits, adding sub-tickets, uploading attachments, changing permissions, or switching views).
   - Always update the DOM in place.

2. **Optimistic UI First:**
   - Every user action (sending in Chat or Activity, dragging Kanban cards, adding sub-tickets, toggling checkboxes, saving properties) must update the UI **immediately on submit/click**, clear/reset the composer at 0ms, and persist to the backend asynchronously in the background (with graceful rollback/error feedback only if the request fails).

3. **Aggressive Caching, Prewarming & Prediction:**
   - Leverage the SWR (`sessionStorage` + in-memory) cache in `AppLayout.astro` and per-entity caches (e.g., `ticketDetailCache`, `dmRooms`, `brandTickets`) so navigating between routes, sidebar items, and drawers renders cached state at 0ms while revalidating silently in the background.
   - Prewarm likely next routes and data on hover/idle so clicks resolve from memory before a network round-trip is needed.
   - Whenever HTML structure or client scripts change in `AppLayout.astro` or App pages, bump `STORAGE_PREFIX` (`adaptif_swr_vN_`) so stale cached markup is never served.

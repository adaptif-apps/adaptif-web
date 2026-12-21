# Adaptif Suite — Instant-Feel / Local-Speed UX Rule

Every structural change, new view, or interactive component across **all Adaptif tools** (Adaptif App / Task Manager, Adaptif Leads, Studio, etc.) **must feel instantaneous and local (0ms perceived latency)**. Nothing in the interface should wait on a database round-trip before reflecting a user action.

## Mandatory Engineering Standards

1. **Zero Full-Page Reloads (`window.location.reload()`):**
   - Never use `window.location.reload()` after user mutations (sending a comment/message, saving ticket edits, adding sub-tickets, uploading attachments, changing permissions, switching views, or creating/renaming/deleting lists).
   - Always update the DOM in place.

2. **Optimistic UI First (0ms Perceived Latency):**
   - Every user mutation (creating/renaming/deleting lists or records, sending in Chat or Activity, dragging Kanban cards or leads into lists, adding sub-tickets, toggling checkboxes, saving properties) must update the in-memory state and DOM **immediately on submit/click at 0ms**, before `await fetch(...)`.
   - Persist to the database asynchronously in the background. On success, quietly reconcile any temporary client IDs with real server IDs without visual flicker. Only roll back the UI state and show an error toast if the server request actually fails.

3. **Aggressive Caching, Prewarming & Prediction:**
   - Leverage the SWR (`sessionStorage` + in-memory) cache in `AppLayout.astro` and per-entity caches (e.g., `ticketDetailCache`, `dmRooms`, `brandTickets`) so navigating between routes, sidebar items, and drawers renders cached state at 0ms while revalidating silently in the background.
   - Prewarm likely next routes and data on hover/idle so clicks resolve from memory before a network round-trip is needed.
   - Whenever HTML structure or client scripts change in `AppLayout.astro` or App pages, bump `STORAGE_PREFIX` (`adaptif_swr_vN_`) so stale cached markup is never served.

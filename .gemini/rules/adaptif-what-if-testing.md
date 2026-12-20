# Adaptif App — "What If" Multi-Entry-Point & Edge-State Testing Rule

Whenever you add or modify an interactive component, navigation flow, or state-driven UI in Adaptif App, you MUST test how it behaves across **all alternative entry points and prior states ("What if" scenarios)**—not just the happy path.

## Mandatory "What If" Checklist

1. **Test Every Trigger / Entry Point:**
   - If a ticket can be opened from **Kanban**, also test opening it from **List**, **Calendar**, **Left Sidebar**, **Sub-ticket links**, and **direct URL**.
   - If a view (`Kanban`, `List`, `Calendar`) can be opened from the **Topbar**, also test opening it from **Workspace brand cards** and **Board tabs**.

2. **Test Cross-State Transitions ("While Already Open"):**
   - *What if* a ticket is open in **Expanded (Full-Screen) mode** and the user clicks the **same or another ticket** from the **Left Sidebar**?
   - *What if* a ticket is open in **Side Panel mode** (`Details` or `Activity` tab) and the user clicks another ticket from **Kanban/List/Sidebar**, or switches views?
   - *What if* the user navigates via **SWR client-side routing** vs **hard browser reload** vs **browser Back/Forward (`popstate`)**?

3. **Keep Shared State & Fast-Paths Consistent:**
   - Preserve the user's current mode (e.g., stay Expanded if already Expanded, or cleanly transition without losing content or showing a blank panel).
   - Never leave stale `window.__adaptif*` handlers or stale `history.replaceState` URL mismatches across SWR page swaps.

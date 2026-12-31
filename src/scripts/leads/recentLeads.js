// Tracks unopened (new) leads with a glowing cyan dot until opened for the first time.
// Syncs across browsers/devices via PostgreSQL `opened_at` with localStorage fallback.

const OPENED_STORAGE_KEY = "adaptif_opened_leads";

export function loadOpenedLeadIds() {
  const result = new Set();
  try {
    const raw = localStorage.getItem(OPENED_STORAGE_KEY);
    if (!raw) return result;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      for (const id of parsed) {
        if (typeof id === "string" && id.trim()) result.add(id);
      }
    }
  } catch {
    return result;
  }
  return result;
}

function saveOpenedLeadIds(idsSet) {
  try {
    localStorage.setItem(OPENED_STORAGE_KEY, JSON.stringify(Array.from(idsSet)));
  } catch {}
}

function persistOpenedToServer(payload) {
  fetch("/api/leads/manage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "mark-opened", ...payload }),
  }).catch(() => {});
}

export function markLeadOpened(leadId, leadObj = null) {
  if (!leadId || typeof leadId !== "string") return false;
  const alreadyOpenedInDb = Boolean(leadObj?.openedAt);
  const opened = loadOpenedLeadIds();
  const alreadyLocal = opened.has(leadId);
  if (alreadyOpenedInDb && alreadyLocal) return false;
  opened.add(leadId);
  saveOpenedLeadIds(opened);
  if (leadObj && !leadObj.openedAt) {
    leadObj.openedAt = new Date().toISOString();
  }
  if (!alreadyOpenedInDb) {
    persistOpenedToServer({ leadId });
  }
  return true;
}

export function markAllLeadsOpened(leadsData) {
  const opened = loadOpenedLeadIds();
  const nowIso = new Date().toISOString();
  for (const lead of leadsData || []) {
    if (lead?.id) {
      opened.add(lead.id);
      if (!lead.openedAt) lead.openedAt = nowIso;
    }
  }
  saveOpenedLeadIds(opened);
  persistOpenedToServer({ all: true });
}

export function getUnreadLeadIds(leadsData) {
  const openedLocal = loadOpenedLeadIds();
  const unread = new Set();
  let seededFromDb = false;
  for (const lead of leadsData || []) {
    if (!lead?.id) continue;
    if (lead.openedAt) {
      if (!openedLocal.has(lead.id)) {
        openedLocal.add(lead.id);
        seededFromDb = true;
      }
      continue;
    }
    if (!openedLocal.has(lead.id)) {
      unread.add(lead.id);
    }
  }
  if (seededFromDb) saveOpenedLeadIds(openedLocal);
  return unread;
}

export function renderUnreadDots(unreadIds) {
  const rows = document.querySelectorAll("#people-tbody .leads-row");
  rows.forEach((row) => {
    const leadId = row.getAttribute("data-lead-id") || "";
    const isUnread = unreadIds.has(leadId);
    row.setAttribute("data-unread", isUnread ? "1" : "0");
    const legacyBadge = row.querySelector(".lead-recent-badge");
    if (legacyBadge) legacyBadge.remove();

    const nameRow = row.querySelector(".lead-name-row");
    if (!nameRow) return;
    const existingDot = nameRow.querySelector(".lead-unread-dot");
    if (isUnread && !existingDot) {
      const dot = document.createElement("span");
      dot.className = "lead-unread-dot";
      dot.setAttribute("aria-label", "New unopened lead");
      dot.title = "New lead (not opened yet)";
      nameRow.insertBefore(dot, nameRow.firstChild);
    } else if (!isUnread && existingDot) {
      existingDot.remove();
    }
  });
}

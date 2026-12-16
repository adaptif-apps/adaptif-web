export interface DeleteLeadsConfig {
  leadsData: Array<{ id: string }>;
  rowCheckboxes: HTMLInputElement[];
  selectAllCheckbox: HTMLInputElement | null;
  getLeadLists: () => Array<{ id: string; name: string; leadIds: string[] }>;
  refreshLeadListsUI: () => void;
  updateBulkBar: () => void;
  applyFilters: (resetPage: boolean) => void;
}

/**
 * Deletes the given lead IDs via `/api/leads/manage` and syncs DOM rows,
 * in-memory state, lists, bulk bar, and pagination.
 */
export async function executeDeleteLeads(
  leadIds: string[],
  config: DeleteLeadsConfig
): Promise<boolean> {
  if (!leadIds.length) return false;
  const res = await fetch("/api/leads/manage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "delete", leadIds }),
  });
  const data = await res.json();
  if (res.ok && data?.ok) {
    const delSet = new Set(leadIds);
    for (let i = config.leadsData.length - 1; i >= 0; i--) {
      if (delSet.has(config.leadsData[i].id)) config.leadsData.splice(i, 1);
    }
    leadIds.forEach((id) => {
      document.querySelector(`#people-tbody .leads-row[data-lead-id="${CSS.escape(id)}"]`)?.remove();
    });
    (config.getLeadLists() || []).forEach((lst) => {
      lst.leadIds = (lst.leadIds || []).filter((id) => !delSet.has(id));
    });
    config.refreshLeadListsUI();
    if (config.selectAllCheckbox) config.selectAllCheckbox.checked = false;
    config.updateBulkBar();
    config.applyFilters(false);
    return true;
  }
  return false;
}

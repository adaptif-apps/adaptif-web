export interface LeadListItem {
  id: string;
  name: string;
  leadIds: string[];
}

export interface LeadListsControllerConfig {
  openDeleteConfirm: (opts: {
    title: string;
    description: string;
    onConfirm: () => Promise<void>;
  }) => void;
  onListDeleted: () => void;
  onSaveFilters?: () => void;
}

const escAttr = (s: unknown) =>
  String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

/**
 * Re-renders list options in the smart filter dropdown and the Add-to-List modal.
 */
export function refreshLeadListsUI(lists: LeadListItem[]): void {
  const menu = document.getElementById("smart-list-menu");
  const currentVal = (document.getElementById("filter-list-id") as HTMLInputElement | null)?.value || "all";
  if (menu) {
    menu.innerHTML = [
      `<button type="button" class="outreach-dropdown-option ${currentVal === "all" ? "is-selected" : ""}" data-smart-filter="list" data-val="all" role="option">All Leads</button>`,
      ...(lists || []).map(
        (l) =>
          `<button type="button" class="outreach-dropdown-option ${currentVal === l.id ? "is-selected" : ""}" data-smart-filter="list" data-val="${escAttr(l.id)}" role="option">${escAttr(l.name)} (${(l.leadIds || []).length})</button>`
      ),
      `<button type="button" class="outreach-dropdown-option smart-filter-create-opt" data-create-list-trigger role="option">+ New List...</button>`,
    ].join("");
  }
  const menuListEl = document.getElementById("add-to-list-menu");
  if (menuListEl) {
    const curAddVal = (document.getElementById("add-to-list-select") as HTMLInputElement | null)?.value || "";
    menuListEl.innerHTML = [
      `<button type="button" class="outreach-dropdown-option ${curAddVal === "" ? "is-selected" : ""}" data-custom-select-for="add-to-list-select" data-val="" role="option">Create a new list below...</button>`,
      ...(lists || []).map(
        (l) =>
          `<button type="button" class="outreach-dropdown-option ${curAddVal === l.id ? "is-selected" : ""}" data-custom-select-for="add-to-list-select" data-val="${escAttr(l.id)}" role="option">${escAttr(l.name)} (${(l.leadIds || []).length})</button>`
      ),
    ].join("");
  }
}

/**
 * Wires up database list creation, bulk assignment, and list deletion.
 */
export function initLeadListsController(
  getLists: () => LeadListItem[],
  setLists: (next: LeadListItem[]) => void,
  config: LeadListsControllerConfig
) {
  const addToListModal = document.getElementById("add-to-list-modal-backdrop");
  const addToListSelect = document.getElementById("add-to-list-select");
  const newListNameInput = document.getElementById("new-list-name-input");
  const addToListStatus = document.getElementById("add-to-list-modal-status");
  const confirmAddToListBtn = document.getElementById("confirm-add-to-list-btn") as HTMLButtonElement | null;
  let pendingListLeadIds: string[] = [];

  function refresh(): void {
    refreshLeadListsUI(getLists());
  }

  function openAddToListModal(leadIds: string[]): void {
    pendingListLeadIds = leadIds || [];
    if (!(addToListModal instanceof HTMLElement)) return;
    const isEmptyCreate = pendingListLeadIds.length === 0;
    const title = document.getElementById("add-to-list-modal-title");
    if (title) {
      title.textContent = isEmptyCreate ? "Create New List" : "Add Leads to List";
    }
    const desc = document.getElementById("add-to-list-modal-desc");
    if (desc) {
      desc.textContent = isEmptyCreate
        ? "Create an empty list in your database so you can organize leads into it later."
        : `Save ${pendingListLeadIds.length} selected lead(s) into a database list.`;
    }
    const existingGroup = document.getElementById("add-to-list-existing-group");
    if (existingGroup instanceof HTMLElement) {
      existingGroup.hidden = isEmptyCreate;
    }
    if (isEmptyCreate && addToListSelect instanceof HTMLInputElement) {
      addToListSelect.value = "";
    }
    if (confirmAddToListBtn) {
      confirmAddToListBtn.textContent = isEmptyCreate ? "Create List" : "Save to List";
    }
    if (addToListStatus) addToListStatus.hidden = true;
    if (newListNameInput instanceof HTMLInputElement) {
      newListNameInput.value = "";
    }
    refresh();
    addToListModal.hidden = false;
    if (isEmptyCreate && newListNameInput instanceof HTMLInputElement) {
      setTimeout(() => newListNameInput.focus(), 60);
    }
  }

  document.getElementById("delete-active-list-btn")?.addEventListener("click", () => {
    const activeListId = (document.getElementById("filter-list-id") as HTMLInputElement | null)?.value || "all";
    if (activeListId === "all") return;
    const activeListObj = getLists().find((l) => l.id === activeListId);
    config.openDeleteConfirm({
      title: "Delete Database List?",
      description: `Are you sure you want to delete the list "${activeListObj?.name || "this list"}"? The leads inside will stay in your database, only the list grouping will be removed.`,
      onConfirm: async () => {
        const res = await fetch("/api/leads/lists", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "delete", listId: activeListId }),
        });
        const data = await res.json();
        if (res.ok && data?.ok) {
          setLists(data.lists || []);
          const listInput = document.getElementById("filter-list-id");
          if (listInput instanceof HTMLInputElement) listInput.value = "all";
          const listLbl = document.getElementById("smart-list-label");
          if (listLbl) listLbl.textContent = "List: All Leads";
          config.onSaveFilters?.();
          refresh();
          config.onListDeleted();
        }
      },
    });
  });

  confirmAddToListBtn?.addEventListener("click", async () => {
    const existingId = addToListSelect instanceof HTMLInputElement ? addToListSelect.value : "";
    const newName = newListNameInput instanceof HTMLInputElement ? newListNameInput.value.trim() : "";
    if (!existingId && !newName) {
      if (addToListStatus) {
        addToListStatus.textContent = "Select an existing list or enter a new list name.";
        addToListStatus.hidden = false;
      }
      return;
    }
    confirmAddToListBtn.disabled = true;
    confirmAddToListBtn.textContent = "Saving...";
    try {
      const payload = newName
        ? { action: "create", name: newName, leadIds: pendingListLeadIds }
        : { action: "add-leads", listId: existingId, leadIds: pendingListLeadIds };
      const res = await fetch("/api/leads/lists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        setLists(data.lists || []);
        refresh();
        if (addToListModal instanceof HTMLElement) addToListModal.hidden = true;
      } else if (addToListStatus) {
        addToListStatus.textContent = data?.error || "Could not save list.";
        addToListStatus.hidden = false;
      }
    } catch {
      if (addToListStatus) {
        addToListStatus.textContent = "Network error saving list.";
        addToListStatus.hidden = false;
      }
    } finally {
      confirmAddToListBtn.disabled = false;
      confirmAddToListBtn.textContent = "Save to List";
    }
  });

  return { refresh, openAddToListModal };
}

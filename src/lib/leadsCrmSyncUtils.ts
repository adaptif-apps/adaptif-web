export interface CrmLeadRecord {
  id: string;
  outreachStatus?: string;
  klaviyoSyncedAt?: string;
  clickupTaskId?: string;
  clickupTaskUrl?: string;
  clickupListId?: string;
  clickupListName?: string;
  clickupSyncedAt?: string;
}

export interface KlaviyoControllerConfig {
  leadsData: CrmLeadRecord[];
  initialSettings: { klaviyoSync?: { listId?: string } } | null;
  initialKlaviyo: { listId?: string; cachedLists?: Array<{ id: string; name: string }> } | null;
  syncSettingsDropdown: (input: HTMLElement | null) => void;
}

export interface ClickUpControllerConfig {
  leadsData: CrmLeadRecord[];
  initialClickUp: { defaultListId?: string; cachedLists?: Array<{ id: string; name: string; folderName?: string }> } | null;
  syncSettingsDropdown: (input: HTMLElement | null) => void;
  onPullStatusUpdate: (leadId: string, status: string) => void;
}

/**
 * Initializes Klaviyo list modal, drawer/bulk sync triggers, and sync badges.
 */
export function initKlaviyoSyncController(config: KlaviyoControllerConfig) {
  const modal = document.getElementById("klaviyo-sync-modal-backdrop");
  const descEl = document.getElementById("klaviyo-sync-modal-desc");
  const listDd = document.getElementById("klaviyo-sync-list-dropdown");
  const listInput = document.getElementById("klaviyo-sync-list-input") as HTMLInputElement | null;
  const statusEl = document.getElementById("klaviyo-sync-modal-status");
  const confirmBtn = document.getElementById("confirm-klaviyo-sync-btn") as HTMLButtonElement | null;
  const bulkBtn = document.getElementById("bulk-klaviyo-btn") as HTMLButtonElement | null;
  let pendingLeadIds: string[] = [];
  let pendingSource = "bulk";

  function markSyncedUI(syncedIds: string[], syncedAt?: string): void {
    if (!Array.isArray(syncedIds) || !syncedIds.length) return;
    const ts = syncedAt || new Date().toISOString();
    syncedIds.forEach((id) => {
      const leadObj = config.leadsData.find((l) => l.id === id);
      if (leadObj) leadObj.klaviyoSyncedAt = ts;
      const badge = document.querySelector(`[data-klaviyo-badge="${CSS.escape(id)}"]`);
      if (badge instanceof HTMLElement) {
        badge.hidden = false;
        badge.setAttribute("title", `Synced to Klaviyo on ${new Date(ts).toLocaleString()}`);
      }
      const emptyEl = document.querySelector(`[data-sync-empty="${CSS.escape(id)}"]`);
      if (emptyEl instanceof HTMLElement) emptyEl.hidden = true;
      const row = document.querySelector(`#people-tbody .leads-row[data-lead-id="${CSS.escape(id)}"]`);
      if (row) row.setAttribute("data-klaviyo-synced", "1");
    });
  }

  function populateLists(lists: Array<{ id: string; name: string }>, selectedId: string): void {
    const menu = listDd?.querySelector(".outreach-dropdown-menu");
    if (menu) {
      menu.innerHTML = [
        `<button type="button" class="outreach-dropdown-option" data-setting-val="" role="option">Profile only (No list)</button>`,
        ...(lists || []).map(
          (l) =>
            `<button type="button" class="outreach-dropdown-option" data-setting-val="${String(l.id).replace(/"/g, "&quot;")}" role="option">${String(l.name).replace(/</g, "&lt;")}</button>`
        ),
      ].join("");
    }
    if (listInput) {
      listInput.value = selectedId || "";
      config.syncSettingsDropdown(listInput);
    }
  }

  function openModal(leadIds: string[], source: string): void {
    if (!leadIds?.length || !(modal instanceof HTMLElement)) return;
    pendingLeadIds = leadIds;
    pendingSource = source;
    if (descEl) {
      descEl.textContent =
        leadIds.length === 1
          ? "Choose which Klaviyo list will receive this lead."
          : `Choose which Klaviyo list will receive these ${leadIds.length} selected leads.`;
    }
    if (statusEl) {
      statusEl.hidden = true;
      statusEl.textContent = "";
    }
    const settingList = document.getElementById("setting-klaviyo-list") as HTMLInputElement | null;
    const defaultListId =
      settingList?.value ||
      config.initialSettings?.klaviyoSync?.listId ||
      config.initialKlaviyo?.listId ||
      "";
    populateLists(config.initialKlaviyo?.cachedLists || [], defaultListId);
    modal.hidden = false;
  }

  confirmBtn?.addEventListener("click", async () => {
    if (!pendingLeadIds.length || confirmBtn.disabled) return;
    const targetListId = listInput?.value || "";
    const listLabel =
      listDd?.querySelector(".outreach-dropdown-label")?.textContent?.trim() || "Profile only";
    confirmBtn.disabled = true;
    confirmBtn.textContent = `Syncing ${pendingLeadIds.length}...`;
    if (statusEl) statusEl.hidden = true;

    try {
      const res = await fetch("/api/leads/klaviyo-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadIds: pendingLeadIds, listId: targetListId }),
      });
      const data = await res.json();
      if (res.ok && data?.ok && (data.synced > 0 || pendingSource === "bulk")) {
        markSyncedUI(data.syncedIds || pendingLeadIds, data.syncedAt);
        if (pendingSource === "drawer") {
          const feedback = document.getElementById("drawer-klaviyo-feedback");
          const label = document.getElementById("drawer-btn-klaviyo")?.querySelector(".drawer-klaviyo-label");
          if (label) label.textContent = "Synced";
          if (feedback) {
            const dt = new Date(data.syncedAt || Date.now()).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            });
            feedback.textContent = `Synced to ${listLabel} · ${dt}`;
            feedback.hidden = false;
          }
          setTimeout(() => {
            if (label && label.textContent === "Synced") label.textContent = "Sync to Klaviyo";
          }, 2600);
        } else if (bulkBtn) {
          bulkBtn.textContent = `Synced ${data.synced || 0}`;
          setTimeout(() => {
            bulkBtn.textContent = "Sync to Klaviyo";
          }, 2600);
        }
        if (modal instanceof HTMLElement) modal.hidden = true;
      } else if (statusEl) {
        statusEl.textContent = data?.error || "Skipped (missing valid email or API Key)";
        statusEl.hidden = false;
      }
    } catch {
      if (statusEl) {
        statusEl.textContent = "Network error syncing to Klaviyo";
        statusEl.hidden = false;
      }
    } finally {
      confirmBtn.disabled = false;
      confirmBtn.textContent = "Sync Now";
    }
  });

  return { openModal, markSyncedUI };
}

/**
 * Initializes ClickUp list modal, drawer/bulk sync triggers, and pipeline pull.
 */
export function initClickUpSyncController(config: ClickUpControllerConfig) {
  const modal = document.getElementById("clickup-sync-modal-backdrop");
  const descEl = document.getElementById("clickup-sync-modal-desc");
  const listDd = document.getElementById("clickup-sync-list-dropdown");
  const listInput = document.getElementById("clickup-sync-list-input") as HTMLInputElement | null;
  const statusEl = document.getElementById("clickup-sync-modal-status");
  const confirmBtn = document.getElementById("confirm-clickup-sync-btn") as HTMLButtonElement | null;
  const bulkBtn = document.getElementById("bulk-clickup-btn") as HTMLButtonElement | null;
  let pendingLeadIds: string[] = [];
  let pendingSource = "bulk";

  function markSyncedUI(items: Array<{ leadId: string; taskId?: string; taskUrl?: string; listId?: string; listName?: string; syncedAt?: string }>): void {
    (items || []).forEach((item) => {
      const id = item.leadId;
      const leadObj = config.leadsData.find((l) => l.id === id);
      if (leadObj) {
        leadObj.clickupTaskId = item.taskId;
        leadObj.clickupTaskUrl = item.taskUrl;
        leadObj.clickupListId = item.listId;
        leadObj.clickupListName = item.listName;
        leadObj.clickupSyncedAt = item.syncedAt;
      }
      const badge = document.querySelector(`[data-clickup-badge="${CSS.escape(id)}"]`);
      if (badge instanceof HTMLElement) {
        badge.hidden = false;
        badge.setAttribute("href", item.taskUrl || "#");
        badge.setAttribute("title", `Synced to ClickUp (${item.listName || "[Test] Adaptif Lab - Sales"})`);
      }
      const emptyEl = document.querySelector(`[data-sync-empty="${CSS.escape(id)}"]`);
      if (emptyEl instanceof HTMLElement) emptyEl.hidden = true;
      const row = document.querySelector(`.leads-row[data-lead-id="${CSS.escape(id)}"]`);
      if (row) row.setAttribute("data-clickup-synced", "1");
    });
  }

  function populateLists(lists: Array<{ id: string; name: string; folderName?: string }>, selectedId: string): void {
    const menu = listDd?.querySelector(".outreach-dropdown-menu");
    if (menu && Array.isArray(lists) && lists.length) {
      menu.innerHTML = lists
        .map((l) => {
          const label = l.folderName ? `${l.folderName} / ${l.name}` : l.name;
          return `<button type="button" class="outreach-dropdown-option" data-setting-val="${String(l.id).replace(/"/g, "&quot;")}" role="option">${String(label).replace(/</g, "&lt;")}</button>`;
        })
        .join("");
    }
    if (listInput) {
      listInput.value = selectedId || lists?.[0]?.id || "";
      config.syncSettingsDropdown(listInput);
    }
  }

  function openModal(leadIds: string[], source: string): void {
    if (!leadIds?.length || !(modal instanceof HTMLElement)) return;
    pendingLeadIds = leadIds;
    pendingSource = source;
    if (descEl) {
      descEl.textContent =
        leadIds.length === 1
          ? "Choose which list in [Test] Adaptif Lab - Sales will receive this lead."
          : `Choose which list in [Test] Adaptif Lab - Sales will receive these ${leadIds.length} selected leads.`;
    }
    if (statusEl) {
      statusEl.hidden = true;
      statusEl.textContent = "";
    }
    const singleLead = leadIds.length === 1 ? config.leadsData.find((l) => l.id === leadIds[0]) : null;
    const defaultListId =
      singleLead?.clickupListId ||
      config.initialClickUp?.defaultListId ||
      config.initialClickUp?.cachedLists?.[0]?.id ||
      "";
    populateLists(config.initialClickUp?.cachedLists || [], defaultListId);
    modal.hidden = false;
  }

  confirmBtn?.addEventListener("click", async () => {
    if (!pendingLeadIds.length || confirmBtn.disabled) return;
    const targetListId = listInput?.value || "";
    confirmBtn.disabled = true;
    confirmBtn.textContent = `Syncing ${pendingLeadIds.length}...`;
    if (statusEl) statusEl.hidden = true;

    try {
      const res = await fetch("/api/leads/clickup-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadIds: pendingLeadIds, listId: targetListId }),
      });
      const data = await res.json();
      if (res.ok && data?.ok && data.synced > 0) {
        markSyncedUI(data.syncedItems || []);
        if (pendingSource === "drawer" && data.syncedItems?.[0]) {
          const item = data.syncedItems[0];
          const tooltip = document.getElementById("drawer-clickup-tooltip");
          const label = document.getElementById("drawer-btn-clickup")?.querySelector(".drawer-clickup-label");
          const openBtn = document.getElementById("drawer-btn-clickup-open") as HTMLAnchorElement | null;
          if (label) label.textContent = "Update in ClickUp";
          if (tooltip) {
            tooltip.textContent = `In ClickUp · ${item.listName || "[Test] Adaptif Lab - Sales"}`;
          }
          if (openBtn && item.taskUrl) {
            openBtn.href = item.taskUrl;
            openBtn.hidden = false;
          }
        } else if (bulkBtn) {
          bulkBtn.textContent = `Synced ${data.synced}`;
          setTimeout(() => {
            bulkBtn.textContent = "Sync to ClickUp";
          }, 2600);
        }
        if (modal instanceof HTMLElement) modal.hidden = true;
      } else if (statusEl) {
        statusEl.textContent = data?.error || data?.errors?.[0] || "Failed to sync to ClickUp";
        statusEl.hidden = false;
      }
    } catch {
      if (statusEl) {
        statusEl.textContent = "Network error syncing to ClickUp";
        statusEl.hidden = false;
      }
    } finally {
      confirmBtn.disabled = false;
      confirmBtn.textContent = "Sync Now";
    }
  });

  async function pullPipelineUpdates(): Promise<unknown> {
    try {
      const res = await fetch("/api/leads/clickup-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "pull" }),
      });
      const data = await res.json();
      if (res.ok && data?.ok && Array.isArray(data.updates) && data.updates.length > 0) {
        data.updates.forEach((u: { leadId: string; status: string }) => {
          config.onPullStatusUpdate(u.leadId, u.status);
        });
      }
      return data;
    } catch {
      return null;
    }
  }

  return { openModal, markSyncedUI, pullPipelineUpdates };
}

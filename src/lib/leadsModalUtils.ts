export interface DeleteConfirmOptions {
  title?: string;
  description?: string;
  onConfirm: () => Promise<void> | void;
}

export interface DeleteConfirmConfig {
  modalId: string;
  titleId: string;
  descId: string;
  confirmBtnId: string;
}

/** Opens a modal backdrop by element ID. */
export function openModalById(id: string): void {
  const el = document.getElementById(id);
  if (el instanceof HTMLElement) el.hidden = false;
}

/** Closes a modal backdrop by element ID. */
export function closeModalById(id: string): void {
  const el = document.getElementById(id);
  if (el instanceof HTMLElement) el.hidden = true;
}

/**
 * Wires up the reusable delete confirmation modal and returns an `open()` helper.
 */
export function createDeleteConfirmController(config: DeleteConfirmConfig) {
  const modal = document.getElementById(config.modalId);
  const titleEl = document.getElementById(config.titleId);
  const descEl = document.getElementById(config.descId);
  const confirmBtn = document.getElementById(config.confirmBtnId) as HTMLButtonElement | null;
  let pendingAction: (() => Promise<void> | void) | null = null;

  confirmBtn?.addEventListener("click", async () => {
    if (typeof pendingAction !== "function" || confirmBtn.disabled) return;
    confirmBtn.disabled = true;
    confirmBtn.textContent = "Deleting...";
    try {
      await pendingAction();
      if (modal instanceof HTMLElement) modal.hidden = true;
    } finally {
      confirmBtn.disabled = false;
      confirmBtn.textContent = "Delete Permanently";
      pendingAction = null;
    }
  });

  return {
    open({ title, description, onConfirm }: DeleteConfirmOptions): void {
      if (!(modal instanceof HTMLElement)) return;
      if (titleEl) titleEl.textContent = title || "Confirm Deletion";
      if (descEl) descEl.textContent = description || "";
      pendingAction = onConfirm;
      modal.hidden = false;
    },
  };
}

export type LeadHistoryEntry =
  | {
      type: "pipeline-status";
      leadId: string;
      beforeStatus: string;
      afterStatus: string;
      label?: string;
    }
  | {
      type: "lead-patch";
      leadId: string;
      beforePatch: Record<string, unknown>;
      afterPatch: Record<string, unknown>;
      label: string;
    };

export interface LeadHistoryControllerConfig {
  toastEl: (HTMLElement & { _timer?: ReturnType<typeof setTimeout> | number | null }) | null;
  statusLabels: Record<string, string>;
  onApplyStatus: (leadId: string, status: string) => Promise<void>;
  onApplyLeadPatch: (leadId: string, patch: Record<string, unknown>) => Promise<boolean>;
}

/**
 * Manages the undo/redo stack and keyboard shortcuts (`Ctrl/Cmd + Z`, `Ctrl/Cmd + Y`)
 * for lead inline edits and pipeline status updates.
 */
export function createLeadHistoryController(config: LeadHistoryControllerConfig) {
  const undoStack: LeadHistoryEntry[] = [];
  const redoStack: LeadHistoryEntry[] = [];
  let isApplyingHistory = false;

  function showToast(msg: string): void {
    const el = config.toastEl;
    if (!el) return;
    if (el._timer) {
      clearTimeout(el._timer);
      el._timer = null;
    }
    el.textContent = msg;
    el.classList.add("is-visible");
    el._timer = setTimeout(() => {
      el.classList.remove("is-visible");
    }, 2200);
  }

  function push(entry: LeadHistoryEntry): void {
    if (isApplyingHistory) return;
    undoStack.push(entry);
    if (undoStack.length > 40) undoStack.shift();
    redoStack.length = 0;
  }

  async function applyEntry(entry: LeadHistoryEntry | undefined, direction: "undo" | "redo"): Promise<void> {
    if (!entry) return;
    isApplyingHistory = true;
    try {
      if (entry.type === "pipeline-status") {
        const targetStatus = direction === "undo" ? entry.beforeStatus : entry.afterStatus;
        await config.onApplyStatus(entry.leadId, targetStatus);
        showToast(
          `${direction === "undo" ? "Undone" : "Redone"}: Pipeline -> ${config.statusLabels[targetStatus] || targetStatus}`
        );
      } else if (entry.type === "lead-patch") {
        const patch = direction === "undo" ? entry.beforePatch : entry.afterPatch;
        const ok = await config.onApplyLeadPatch(entry.leadId, patch);
        if (ok) {
          showToast(`${direction === "undo" ? "Undone" : "Redone"}: ${entry.label}`);
        }
      }
    } finally {
      isApplyingHistory = false;
    }
  }

  async function undo(): Promise<void> {
    const entry = undoStack.pop();
    if (!entry) return;
    redoStack.push(entry);
    await applyEntry(entry, "undo");
  }

  async function redo(): Promise<void> {
    const entry = redoStack.pop();
    if (!entry) return;
    undoStack.push(entry);
    await applyEntry(entry, "redo");
  }

  function bindGlobalShortcuts(): void {
    document.addEventListener("keydown", (e) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key !== "z" && key !== "y") return;
      const activeEl = document.activeElement;
      if (
        activeEl instanceof HTMLElement &&
        (activeEl.matches('input:not([type="hidden"]), textarea') || activeEl.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      if ((key === "z" && e.shiftKey) || (key === "y" && !e.shiftKey)) {
        void redo();
      } else if (key === "z" && !e.shiftKey) {
        void undo();
      }
    });
  }

  return {
    push,
    undo,
    redo,
    showToast,
    bindGlobalShortcuts,
  };
}

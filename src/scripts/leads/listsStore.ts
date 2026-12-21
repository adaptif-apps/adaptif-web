/**
 * Optimistic 0ms state + background API store for Adaptif Leads lists.
 * Keeps UI instant by mutating window.__leadLists before awaiting network calls,
 * reconciling temp IDs quietly and rolling back cleanly on failure.
 */
export interface LeadListRecord {
  id: string;
  name: string;
  leadIds?: string[];
  description?: string;
}

export interface ListsStoreHooks {
  onChange: () => void;
  onSelect: (listId: string) => void;
  getActiveId: () => string;
  onToast?: (message: string) => void;
}

const getWin = () => window as unknown as Record<string, any>;

export function cloneLists(lists?: LeadListRecord[]): LeadListRecord[] {
  const src = Array.isArray(lists) ? lists : (Array.isArray(getWin().__leadLists) ? getWin().__leadLists : []);
  return src.map((l: LeadListRecord) => ({
    ...l,
    leadIds: Array.isArray(l.leadIds) ? [...l.leadIds] : [],
  }));
}

function setLists(lists: LeadListRecord[], hooks: ListsStoreHooks) {
  getWin().__leadLists = lists;
  hooks.onChange();
}

export async function createListOptimistic(
  name: string,
  leadIds: string[],
  hooks: ListsStoreHooks
): Promise<{ ok: boolean; tempId: string; createdId?: string }> {
  const prevLists = cloneLists();
  const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const optimistic: LeadListRecord = { id: tempId, name, leadIds: [...leadIds] };

  setLists([optimistic, ...prevLists], hooks);
  hooks.onSelect(tempId);

  try {
    const res = await fetch("/api/leads/lists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "create", name, description: "", leadIds }),
    });
    const data = await res.json();
    if (res.ok && data?.ok && data?.list) {
      const created: LeadListRecord = data.list;
      const currentActive = hooks.getActiveId();
      if (Array.isArray(data.lists)) {
        setLists(data.lists, hooks);
      } else {
        setLists(
          cloneLists().map((l) => (l.id === tempId ? created : l)),
          hooks
        );
      }
      if (currentActive === tempId) {
        hooks.onSelect(created.id);
      }
      return { ok: true, tempId, createdId: created.id };
    }
    setLists(prevLists, hooks);
    hooks.onSelect("all");
    hooks.onToast?.(data?.error || "Could not create list.");
    return { ok: false, tempId };
  } catch {
    setLists(prevLists, hooks);
    hooks.onSelect("all");
    hooks.onToast?.("Network error while creating list.");
    return { ok: false, tempId };
  }
}

export async function renameListOptimistic(
  listId: string,
  nextName: string,
  hooks: ListsStoreHooks
): Promise<boolean> {
  const prevLists = cloneLists();
  setLists(
    prevLists.map((l) => (l.id === listId ? { ...l, name: nextName } : l)),
    hooks
  );

  if (listId.startsWith("temp-")) return true;

  try {
    const res = await fetch("/api/leads/lists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "rename", listId, name: nextName }),
    });
    const data = await res.json();
    if (res.ok && data?.ok && Array.isArray(data.lists)) {
      setLists(data.lists, hooks);
      return true;
    }
    setLists(prevLists, hooks);
    hooks.onToast?.(data?.error || "Could not rename list.");
    return false;
  } catch {
    setLists(prevLists, hooks);
    hooks.onToast?.("Network error while renaming list.");
    return false;
  }
}

export async function deleteListOptimistic(
  listId: string,
  hooks: ListsStoreHooks
): Promise<{ ok: boolean; deleted?: LeadListRecord; wasActive: boolean }> {
  const prevLists = cloneLists();
  const target = prevLists.find((l) => l.id === listId);
  const wasActive = hooks.getActiveId() === listId;

  setLists(
    prevLists.filter((l) => l.id !== listId),
    hooks
  );
  if (wasActive) {
    hooks.onSelect("all");
  }

  if (listId.startsWith("temp-")) {
    return { ok: true, deleted: target, wasActive };
  }

  try {
    const res = await fetch("/api/leads/lists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete", listId }),
    });
    const data = await res.json();
    if (res.ok && data?.ok && Array.isArray(data.lists)) {
      setLists(data.lists, hooks);
      return { ok: true, deleted: target, wasActive };
    }
    setLists(prevLists, hooks);
    if (wasActive) hooks.onSelect(listId);
    hooks.onToast?.(data?.error || "Could not delete list.");
    return { ok: false, wasActive };
  } catch {
    setLists(prevLists, hooks);
    if (wasActive) hooks.onSelect(listId);
    hooks.onToast?.("Network error while deleting list.");
    return { ok: false, wasActive };
  }
}

export async function addLeadsToListOptimistic(
  listId: string,
  leadIds: string[],
  hooks: ListsStoreHooks
): Promise<boolean> {
  const prevLists = cloneLists();
  const target = prevLists.find((l) => l.id === listId);
  const targetName = target?.name || "list";

  setLists(
    prevLists.map((l) => {
      if (l.id !== listId) return l;
      const merged = Array.from(new Set([...(l.leadIds || []), ...leadIds.map(String)]));
      return { ...l, leadIds: merged };
    }),
    hooks
  );
  hooks.onToast?.(`Added ${leadIds.length} lead${leadIds.length === 1 ? "" : "s"} to ${targetName}`);

  try {
    const res = await fetch("/api/leads/lists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add-leads", listId, leadIds }),
    });
    const data = await res.json();
    if (res.ok && data?.ok && Array.isArray(data.lists)) {
      setLists(data.lists, hooks);
      return true;
    }
    setLists(prevLists, hooks);
    hooks.onToast?.(data?.error || "Could not add leads to list.");
    return false;
  } catch {
    setLists(prevLists, hooks);
    hooks.onToast?.("Network error while updating list.");
    return false;
  }
}

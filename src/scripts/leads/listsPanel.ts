/**
 * Sliding left-side Lists panel controller for Adaptif Leads.
 * Handles open/close + edge drag, live sync with #smart-list-menu,
 * inline create/rename, 2-click delete, and drag-and-drop lead assignment.
 */
import {
  addLeadsToListOptimistic,
  createListOptimistic,
  deleteListOptimistic,
  renameListOptimistic,
  type LeadListRecord,
} from "./listsStore";

export type { LeadListRecord };

export function initListsPanel(initialLeadLists: LeadListRecord[] = []): void {
  const w = window as unknown as Record<string, any>;
  if (w.__adaptifListsPanelBound) return;
  w.__adaptifListsPanelBound = true;
        (() => {
          const viewport = document.getElementById("leads-stage-viewport");
          const handle = document.getElementById("leads-lists-edge-handle");
          const panel = document.getElementById("leads-lists-panel");
          const closeBtn = document.getElementById("leads-lists-panel-close");
          const bodyEl = document.getElementById("leads-lists-panel-body");
          const newBtn = document.getElementById("leads-lists-new-btn");
          if (!viewport || !handle || !panel || !bodyEl) return;

          const PANEL_KEY = "adaptif_leads_lists_panel_open";

          const setListsPanelOpen = (open) => {
            viewport.classList.toggle("is-lists-open", open);
            handle.setAttribute("aria-expanded", open ? "true" : "false");
            panel.setAttribute("aria-hidden", open ? "false" : "true");
            try {
              localStorage.setItem(PANEL_KEY, open ? "1" : "0");
            } catch {}
          };

          const syncActivePanelList = () => {
            const activeId = document.getElementById("filter-list-id")?.value || "all";
            bodyEl.querySelectorAll("[data-panel-list-id]").forEach((btn) => {
              const isActive = btn.getAttribute("data-panel-list-id") === activeId;
              btn.classList.toggle("is-active", isActive);
              btn.setAttribute("aria-selected", isActive ? "true" : "false");
            });
          };

          const createSvgIcon = (kind) => {
            const ns = "http://www.w3.org/2000/svg";
            const svg = document.createElementNS(ns, "svg");
            svg.setAttribute("width", "12");
            svg.setAttribute("height", "12");
            svg.setAttribute("viewBox", "0 0 24 24");
            svg.setAttribute("fill", "none");
            svg.setAttribute("stroke", "currentColor");
            svg.setAttribute("stroke-width", "2");
            svg.setAttribute("stroke-linecap", "round");
            svg.setAttribute("stroke-linejoin", "round");
            svg.setAttribute("aria-hidden", "true");
            if (kind === "edit") {
              const p1 = document.createElementNS(ns, "path");
              p1.setAttribute("d", "M12 20h9");
              const p2 = document.createElementNS(ns, "path");
              p2.setAttribute("d", "M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z");
              svg.append(p1, p2);
            } else {
              const p1 = document.createElementNS(ns, "polyline");
              p1.setAttribute("points", "3 6 5 6 21 6");
              const p2 = document.createElementNS(ns, "path");
              p2.setAttribute("d", "M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6");
              const p3 = document.createElementNS(ns, "path");
              p3.setAttribute("d", "M10 11v6");
              const p4 = document.createElementNS(ns, "path");
              p4.setAttribute("d", "M14 11v6");
              svg.append(p1, p2, p3, p4);
            }
            return svg;
          };

          const buildListButton = (id, name, count, isCustom) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "leads-lists-item";
            btn.setAttribute("data-panel-list-id", id);
            btn.setAttribute("role", "option");
            btn.setAttribute("aria-selected", "false");

            const nameSpan = document.createElement("span");
            nameSpan.className = "leads-lists-item-name";
            nameSpan.textContent = name;
            btn.appendChild(nameSpan);

            const right = document.createElement("span");
            right.className = "leads-lists-item-right";

            if (isCustom) {
              const actions = document.createElement("span");
              actions.className = "leads-lists-row-actions";

              const editBtn = document.createElement("span");
              editBtn.className = "leads-lists-action-btn";
              editBtn.setAttribute("role", "button");
              editBtn.setAttribute("tabindex", "0");
              editBtn.setAttribute("data-list-action", "rename");
              editBtn.setAttribute("title", "Rename list");
              editBtn.setAttribute("aria-label", `Rename ${name}`);
              editBtn.appendChild(createSvgIcon("edit"));

              const delBtn = document.createElement("span");
              delBtn.className = "leads-lists-action-btn leads-lists-action-btn--delete";
              delBtn.setAttribute("role", "button");
              delBtn.setAttribute("tabindex", "0");
              delBtn.setAttribute("data-list-action", "delete");
              delBtn.setAttribute("title", "Delete list");
              delBtn.setAttribute("aria-label", `Delete ${name}`);
              delBtn.appendChild(createSvgIcon("delete"));

              actions.append(editBtn, delBtn);
              right.appendChild(actions);
            }

            const countSpan = document.createElement("span");
            countSpan.className = "leads-lists-item-count";
            countSpan.textContent = String(count);
            right.appendChild(countSpan);

            btn.appendChild(right);
            return btn;
          };

          const syncSmartDropdownOptions = (lists) => {
            const menu = document.getElementById("smart-list-menu");
            if (!menu) return;
            const createOpt = menu.querySelector("[data-create-list-trigger]");
            menu.querySelectorAll('[data-smart-filter="list"]:not([data-val="all"])').forEach((el) => el.remove());
            lists.forEach((lst) => {
              const opt = document.createElement("button");
              opt.type = "button";
              opt.className = "outreach-dropdown-option";
              opt.setAttribute("data-smart-filter", "list");
              opt.setAttribute("data-val", lst.id);
              opt.setAttribute("role", "option");
              opt.textContent = `${lst.name} (${(lst.leadIds || []).length})`;
              menu.insertBefore(opt, createOpt || null);
            });
            const activeId = document.getElementById("filter-list-id")?.value || "all";
            const labelEl = document.getElementById("smart-list-label");
            if (labelEl) {
              const found = lists.find((l) => l.id === activeId);
              labelEl.textContent = found ? `List: ${found.name}` : "List: All Leads";
            }
          };

          let lastEnteringId: string | null = null;
          let undoTimer: number | null = null;
          let undoToastEl: HTMLElement | null = null;

          const getActiveListId = () =>
            (document.getElementById("filter-list-id") as HTMLInputElement | null)?.value || "all";

          const showUndoDeleteToast = (deleted: LeadListRecord, wasActive: boolean) => {
            if (!undoToastEl) {
              undoToastEl = document.createElement("div");
              undoToastEl.className = "leads-undo-toast";
              undoToastEl.setAttribute("role", "status");
              undoToastEl.setAttribute("aria-live", "polite");
              document.body.appendChild(undoToastEl);
            }
            if (undoTimer) window.clearTimeout(undoTimer);
            undoToastEl.innerHTML = "";

            const msg = document.createElement("span");
            msg.textContent = `Deleted "${deleted.name}"`;
            const undoBtn = document.createElement("button");
            undoBtn.type = "button";
            undoBtn.className = "leads-undo-toast-btn";
            undoBtn.textContent = "Undo";
            undoBtn.addEventListener("click", async () => {
              if (undoTimer) window.clearTimeout(undoTimer);
              undoToastEl?.classList.remove("is-open");
              const restored = await createListOptimistic(
                deleted.name,
                Array.isArray(deleted.leadIds) ? deleted.leadIds : [],
                storeHooks
              );
              if (restored.ok) {
                lastEnteringId = restored.createdId || restored.tempId;
                if (!wasActive) {
                  // Keep user's previous filter if they weren't viewing the deleted list
                }
              }
            });

            undoToastEl.append(msg, undoBtn);
            requestAnimationFrame(() => undoToastEl?.classList.add("is-open"));
            undoTimer = window.setTimeout(() => {
              undoToastEl?.classList.remove("is-open");
            }, 5200);
          };

          const refreshListsPanel = () => {
            const lists = Array.isArray(w.__leadLists) ? w.__leadLists : (initialLeadLists || []);
            const totalLeads = document.querySelectorAll("#people-tbody .leads-row").length;
            bodyEl.innerHTML = "";
            bodyEl.appendChild(buildListButton("all", "All Leads", totalLeads, false));
            lists.forEach((lst: LeadListRecord) => {
              const btn = buildListButton(lst.id, lst.name, (lst.leadIds || []).length, true);
              if (lastEnteringId && (lst.id === lastEnteringId || (lastEnteringId === "pending" && lst.id.startsWith("temp-")))) {
                btn.classList.add("is-entering");
              }
              bodyEl.appendChild(btn);
            });
            lastEnteringId = null;
            syncSmartDropdownOptions(lists);
            syncActivePanelList();
            const rmBtn = document.getElementById("bulk-remove-list-btn");
            if (rmBtn) {
              rmBtn.hidden = getActiveListId() === "all";
            }
          };
          w.__refreshListsPanel = refreshListsPanel;

          const startInlineRename = (listId) => {
            const btn = bodyEl.querySelector(`[data-panel-list-id="${CSS.escape(listId)}"]`);
            if (!(btn instanceof HTMLElement)) return;
            const lists = Array.isArray(w.__leadLists) ? w.__leadLists : [];
            const current = lists.find((l) => l.id === listId);
            const oldName = current?.name || btn.querySelector(".leads-lists-item-name")?.textContent || "";

            const row = document.createElement("div");
            row.className = "leads-lists-inline-row";
            const input = document.createElement("input");
            input.type = "text";
            input.className = "adaptif-input leads-lists-inline-input";
            input.value = oldName;
            input.maxLength = 80;
            input.setAttribute("aria-label", "Rename list");
            row.appendChild(input);
            btn.replaceWith(row);
            input.focus();
            input.select();

            let done = false;
            const finish = async (save: boolean) => {
              if (done) return;
              done = true;
              const nextName = input.value.trim();
              if (!save || !nextName || nextName === oldName) {
                refreshListsPanel();
                return;
              }
              await renameListOptimistic(listId, nextName, storeHooks);
            };

            input.addEventListener("keydown", (e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                finish(true);
              } else if (e.key === "Escape") {
                e.preventDefault();
                finish(false);
              }
            });
            input.addEventListener("blur", () => finish(true));
          };

          const executeDeleteList = async (listId: string, btnEl: HTMLElement) => {
            const lists: LeadListRecord[] = Array.isArray(w.__leadLists) ? w.__leadLists : [];
            const target = lists.find((l) => l.id === listId);
            const wasActive = getActiveListId() === listId;
            const snapshot = target
              ? { ...target, leadIds: Array.isArray(target.leadIds) ? [...target.leadIds] : [] }
              : null;

            btnEl.classList.add("is-leaving");
            window.setTimeout(async () => {
              if (snapshot) {
                showUndoDeleteToast(snapshot, wasActive);
              }
              const result = await deleteListOptimistic(listId, storeHooks);
              if (!result.ok) {
                if (undoTimer) window.clearTimeout(undoTimer);
                undoToastEl?.classList.remove("is-open");
              }
            }, 150);
          };

          const handleDeleteList = async (listId: string, btnEl: HTMLElement) => {
            if (btnEl.classList.contains("is-deleting")) return;
            const lists: LeadListRecord[] = Array.isArray(w.__leadLists) ? w.__leadLists : [];
            const target = lists.find((l) => l.id === listId);
            const count = Array.isArray(target?.leadIds) ? target.leadIds.length : 0;
            const listName = target?.name || "this list";

            if (count > 0 && typeof w.__openDeleteConfirmModal === "function") {
              w.__openDeleteConfirmModal({
                title: "Delete List",
                description: `Delete "${listName}" (${count} lead${count === 1 ? "" : "s"})? Your leads will remain in All Leads.`,
                confirmLabel: "Delete List",
                onConfirm: () => executeDeleteList(listId, btnEl),
              });
              return;
            }
            await executeDeleteList(listId, btnEl);
          };

          // Enable drag-and-drop from People table rows onto any custom list in the left panel
          const bindDraggableRows = () => {
            document.querySelectorAll("#people-tbody .leads-row").forEach((tr) => {
              if (tr.getAttribute("draggable") === "true") return;
              tr.setAttribute("draggable", "true");
              tr.addEventListener("dragstart", (e) => {
                const leadId = tr.getAttribute("data-lead-id") || "";
                if (!leadId) return;
                const checked = Array.from(document.querySelectorAll("#people-tbody .row-check:checked"))
                  .map((cb) => cb.closest(".leads-row")?.getAttribute("data-lead-id"))
                  .filter(Boolean);
                const ids = checked.includes(leadId) && checked.length > 0 ? checked : [leadId];
                e.dataTransfer?.setData("application/x-adaptif-leads", JSON.stringify(ids));
                if (e.dataTransfer) {
                  e.dataTransfer.effectAllowed = "copy";
                  const ghost = document.createElement("div");
                  ghost.className = "leads-drag-ghost";
                  ghost.textContent = `${ids.length} lead${ids.length === 1 ? "" : "s"}`;
                  document.body.appendChild(ghost);
                  e.dataTransfer.setDragImage(ghost, -12, -12);
                  window.setTimeout(() => ghost.remove(), 0);
                }
              });
            });
          };
          bindDraggableRows();

          bodyEl.addEventListener("dragover", (e) => {
            const btn = e.target instanceof Element ? e.target.closest("[data-panel-list-id]") : null;
            if (!(btn instanceof HTMLElement)) return;
            const listId = btn.getAttribute("data-panel-list-id") || "all";
            if (listId === "all") return;
            e.preventDefault();
            if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
            bodyEl.querySelectorAll(".is-drop-target").forEach((el) => {
              if (el !== btn) el.classList.remove("is-drop-target");
            });
            btn.classList.add("is-drop-target");
          });

          bodyEl.addEventListener("dragleave", (e) => {
            const btn = e.target instanceof Element ? e.target.closest("[data-panel-list-id]") : null;
            if (btn instanceof HTMLElement && !btn.contains(e.relatedTarget)) {
              btn.classList.remove("is-drop-target");
            }
          });

          bodyEl.addEventListener("drop", async (e) => {
            const btn = e.target instanceof Element ? e.target.closest("[data-panel-list-id]") : null;
            bodyEl.querySelectorAll(".is-drop-target").forEach((el) => el.classList.remove("is-drop-target"));
            if (!(btn instanceof HTMLElement)) return;
            const listId = btn.getAttribute("data-panel-list-id") || "all";
            if (listId === "all") return;
            e.preventDefault();
            let leadIds = [];
            try {
              const raw = e.dataTransfer?.getData("application/x-adaptif-leads") || "";
              leadIds = JSON.parse(raw);
            } catch {}
            if (!Array.isArray(leadIds) || !leadIds.length) return;
            await addLeadsToListOptimistic(listId, leadIds, storeHooks);
          });

          const selectPanelList = (listId) => {
            const opt = document.querySelector(`#smart-list-menu [data-smart-filter="list"][data-val="${CSS.escape(listId)}"]`);
            if (opt instanceof HTMLElement) {
              opt.click();
            } else {
              const input = document.getElementById("filter-list-id");
              if (input instanceof HTMLInputElement) {
                input.value = listId;
                input.dispatchEvent(new Event("change", { bubbles: true }));
              }
            }
            syncActivePanelList();
          };

          const storeHooks = {
            onChange: refreshListsPanel,
            onSelect: selectPanelList,
            getActiveId: getActiveListId,
            onToast: (msg: string) => w.showToast?.(msg),
          };

          const startInlineListCreation = () => {
            setListsPanelOpen(true);
            const existingInput = bodyEl.querySelector(".leads-lists-inline-input");
            if (existingInput instanceof HTMLInputElement) {
              existingInput.focus();
              existingInput.select();
              return;
            }
            const row = document.createElement("div");
            row.className = "leads-lists-inline-row";
            const input = document.createElement("input");
            input.type = "text";
            input.className = "adaptif-input leads-lists-inline-input";
            input.value = "New List";
            input.maxLength = 80;
            input.setAttribute("aria-label", "New list name");
            row.appendChild(input);
            bodyEl.appendChild(row);
            row.scrollIntoView({ block: "nearest" });
            input.focus();
            input.select();

            let committed = false;
            let dirty = false;
            input.addEventListener("input", () => {
              dirty = true;
            });
            const cancel = () => {
              if (committed) return;
              committed = true;
              row.remove();
            };

            const commit = async (fromBlur = false) => {
              if (committed) return;
              const name = input.value.trim();
              if (!name || (fromBlur && !dirty && name === "New List")) {
                cancel();
                return;
              }
              committed = true;
              row.remove();
              lastEnteringId = "pending";
              await createListOptimistic(name, [], storeHooks);
            };

            input.addEventListener("keydown", (e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commit();
              } else if (e.key === "Escape") {
                e.preventDefault();
                cancel();
              }
            });
            input.addEventListener("blur", () => {
              commit(true);
            });
          };

          bodyEl.addEventListener("click", (e) => {
            const actionEl = e.target instanceof Element ? e.target.closest("[data-list-action]") : null;
            const btn = e.target instanceof Element ? e.target.closest("[data-panel-list-id]") : null;
            if (!(btn instanceof HTMLElement)) return;
            const listId = btn.getAttribute("data-panel-list-id") || "all";
            if (actionEl instanceof HTMLElement && listId !== "all") {
              e.stopPropagation();
              const action = actionEl.getAttribute("data-list-action");
              if (action === "rename") startInlineRename(listId);
              if (action === "delete") handleDeleteList(listId, btn);
              return;
            }
            selectPanelList(listId);
          });

          document.getElementById("smart-list-menu")?.addEventListener("click", () => {
            window.setTimeout(syncActivePanelList, 0);
          });

          newBtn?.addEventListener("click", startInlineListCreation);
          closeBtn?.addEventListener("click", () => setListsPanelOpen(false));

          // Support both click toggle and natural horizontal drag on the left edge handle
          let dragStartX = null;
          let dragged = false;
          handle.addEventListener("pointerdown", (e) => {
            dragStartX = e.clientX;
            dragged = false;
          });
          window.addEventListener("pointermove", (e) => {
            if (dragStartX === null) return;
            const dx = e.clientX - dragStartX;
            if (Math.abs(dx) > 36) {
              dragged = true;
              setListsPanelOpen(dx > 0);
              dragStartX = null;
            }
          });
          window.addEventListener("pointerup", () => {
            dragStartX = null;
          });
          handle.addEventListener("click", () => {
            if (dragged) {
              dragged = false;
              return;
            }
            setListsPanelOpen(true);
          });

          try {
            if (localStorage.getItem(PANEL_KEY) === "1") setListsPanelOpen(true);
          } catch {}
          refreshListsPanel();

        })();
}

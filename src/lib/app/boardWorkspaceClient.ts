import { escapeHtml } from "./html";

export interface BoardWorkspaceConfig {
  mode: "global" | "brand";
  clientId?: number;
  clientSlug?: string;
  clientName?: string;
  initialTickets: any[];
  initialStatuses: any[];
  membersList: any[];
  brandsList?: any[];
  userRole: string;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

const PRIORITY_LABELS: Record<string, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

const ICON_CALENDAR = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`;
const ICON_CHECKLIST = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>`;
const ICON_SUB = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 10 20 15 15 20"/><path d="M4 4v7a4 4 0 0 0 4 4h12"/></svg>`;
const ICON_COMMENT = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;
const ICON_CLIP = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>`;
const TERMINAL_SLUGS = new Set(["done", "completed", "sent", "published", "cancelled"]);

function getAssigneesList(t: any): Array<{ id: number; name: string }> {
  if (Array.isArray(t?.assignees) && t.assignees.length > 0) {
    return t.assignees.filter((a: any) => a && a.name);
  }
  if (t?.assignee_id && t?.assignee_name) {
    return [{ id: Number(t.assignee_id), name: String(t.assignee_name) }];
  }
  return [];
}

function getInitials(name: string): string {
  return String(name || "")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("") || "U";
}

function formatDateWithTime(dateRaw: unknown, timeRaw: unknown): string {
  const d = dateRaw ? String(dateRaw).slice(0, 10) : "";
  if (!d) return "";
  const [y, m, day] = d.split("-").map(Number);
  if (!y || !m || !day) return d;
  const dt = new Date(y, m - 1, day);
  const dateLabel = dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const tStr = String(timeRaw || "").trim();
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(tStr)) return dateLabel;
  const [hh, mm] = tStr.split(":").map(Number);
  const ampm = hh >= 12 ? "PM" : "AM";
  const h12 = hh % 12 || 12;
  return `${dateLabel}, ${h12}:${String(mm).padStart(2, "0")} ${ampm}`;
}

function formatTicketDateLabel(t: any): string {
  const startStr = formatDateWithTime(t?.start_date, t?.start_time);
  const dueStr = formatDateWithTime(t?.due_date, t?.due_time);
  if (startStr && dueStr) return `${startStr} → ${dueStr}`;
  return dueStr || startStr || "";
}

let activeAbort: AbortController | null = null;

function mount(config: BoardWorkspaceConfig) {
  const kanbanBoard = document.getElementById("kanban-board");
  if (!kanbanBoard || kanbanBoard.dataset.bound === "1") return;
  kanbanBoard.dataset.bound = "1";

  activeAbort?.abort();
  activeAbort = new AbortController();
  const signal = activeAbort.signal;

  const isGlobal = config.mode === "global";
  const clientId = Number(config.clientId || 0);
  const clientSlug = String(config.clientSlug || "");
  const clientName = String(config.clientName || "");
  const { userRole, canCreate, canEdit, canDelete } = config;
  const membersList = Array.isArray(config.membersList) ? config.membersList : [];
  const brands = Array.isArray(config.brandsList) ? config.brandsList : [];

  let allTickets = [...(config.initialTickets || [])];
  const statuses = [...(config.initialStatuses || [])];

  const uid = document.body?.dataset?.appUserId || "0";
  const uiKey = `adaptif_ui_${uid}`;
  const viewKey = isGlobal ? "view_global" : `view_${clientId}`;
  const calKey = isGlobal ? "cal_global" : `cal_${clientId}`;
  const boardPath = isGlobal ? "/app/views" : `/app/c/${clientSlug}`;

  const readUi = (): Record<string, any> => {
    try {
      return JSON.parse(localStorage.getItem(uiKey) || "{}");
    } catch {
      return {};
    }
  };
  const writeUi = (patch: Record<string, any>) => {
    try {
      localStorage.setItem(uiKey, JSON.stringify({ ...readUi(), ...patch }));
    } catch {}
  };

  let currentView: string = readUi()[viewKey] || "kanban";
  let brandFilterId = "";
  const savedCal = readUi()[calKey];
  let calDate = savedCal ? new Date(savedCal) : new Date();
  let activeTicketId: number | null = null;

  // Global mode builds canonical columns deduplicated by status slug
  const canonicalCols: Array<{ slug: string; name: string; color: string }> = [];
  if (isGlobal) {
    const seenSlugs = new Set<string>();
    statuses.forEach((s) => {
      const key = String(s.slug || s.name || "").toLowerCase();
      if (!key || seenSlugs.has(key)) return;
      seenSlugs.add(key);
      canonicalCols.push({ slug: key, name: s.name, color: s.color || "#48C8FF" });
    });
  }

  const statusById = new Map<number, any>(statuses.map((s) => [Number(s.id), s]));
  const brandById = new Map<number, any>(brands.map((b) => [Number(b.id), b]));

  const getStatusById = (id: any) =>
    statusById.get(Number(id)) || statuses[0];

  const getTicketSlug = (t: any): string => {
    const st = statusById.get(Number(t.status_id));
    if (st?.slug) return String(st.slug).toLowerCase();
    if (t.status_slug) return String(t.status_slug).toLowerCase();
    return canonicalCols[0]?.slug || "backlog";
  };

  const getParentTickets = () =>
    allTickets.filter((t) => {
      if (t.parent_ticket_id) return false;
      if (isGlobal && brandFilterId && Number(t.client_id) !== Number(brandFilterId)) return false;
      return true;
    });

  const getSubTickets = (parentId: any) =>
    allTickets.filter((t) => Number(t.parent_ticket_id) === Number(parentId));

  const renderBrandChip = (t: any) => {
    if (!isGlobal) return "";
    const b = brandById.get(Number(t.client_id));
    const bName = t.client_name || b?.name || "";
    const bColor = t.client_color || b?.brand_color || "#48C8FF";
    const initials = String(bName).slice(0, 2).toUpperCase();
    return `<span class="v-brand-chip"><span class="v-brand-dot" style="background:${bColor}22;border-color:${bColor}66;color:${bColor}">${escapeHtml(initials)}</span><span>${escapeHtml(bName)}</span></span>`;
  };

  const listBoard = document.getElementById("list-board");
  const calGrid = document.getElementById("calendar-grid");
  const calLabel = document.getElementById("cal-month-label");
  const viewPanels: Record<string, HTMLElement | null> = {
    kanban: document.getElementById("view-kanban"),
    list: document.getElementById("view-list"),
    calendar: document.getElementById("view-calendar"),
  };

  function setView(view: string) {
    const normalized = view === "board" ? "kanban" : view;
    currentView = ["kanban", "list", "calendar"].includes(normalized) ? normalized : "kanban";
    writeUi({ [viewKey]: currentView });
    document.querySelectorAll<HTMLElement>(".view-tab").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.view === currentView);
    });
    Object.entries(viewPanels).forEach(([k, el]) => {
      if (el) el.hidden = k !== currentView;
    });
    renderActiveView();
  }

  function renderActiveView() {
    if (currentView === "kanban") renderKanban();
    else if (currentView === "list") renderList();
    else renderCalendar();
  }

  function renderKanbanCard(t: any): string {
    const subs = getSubTickets(t.id);
    const doneSubs = subs.filter((s) => {
      const st = getStatusById(s.status_id);
      return TERMINAL_SLUGS.has(String(st?.slug || "").toLowerCase());
    }).length;
    const clTotal = Number(t.checklist_total || 0);
    const clDone = Number(t.checklist_done || 0);
    const commentCnt = Number(t.comment_count || 0);
    const attCnt = Number(t.attachment_count || 0);

    const progressTotal = clTotal > 0 ? clTotal : subs.length;
    const progressDone = clTotal > 0 ? clDone : doneSubs;
    const pct = progressTotal > 0 ? Math.round((progressDone / progressTotal) * 100) : 0;

    const dateLabel = formatTicketDateLabel(t);
    const assignees = getAssigneesList(t);
    const namesTitle = assignees.length ? assignees.map((a) => a.name).join(", ") : "Unassigned";
    const avatarsHtml =
      assignees.length > 0
        ? assignees
            .slice(0, 3)
            .map((a) => `<span class="k-card-avatar">${escapeHtml(getInitials(a.name))}</span>`)
            .join("") +
          (assignees.length > 3 ? `<span class="k-card-avatar is-extra">+${assignees.length - 3}</span>` : "")
        : `<span class="k-card-avatar">—</span>`;
    const assigneeLabel =
      assignees.length === 0
        ? "Unassigned"
        : assignees.length === 1
          ? assignees[0].name
          : `${assignees[0].name.split(/\s+/)[0]} +${assignees.length - 1}`;

    const metaChips: string[] = [];
    if (subs.length > 0) metaChips.push(`<span class="k-card-chip" title="Sub-tickets">${ICON_SUB} ${doneSubs}/${subs.length}</span>`);
    if (clTotal > 0) metaChips.push(`<span class="k-card-chip ${clDone === clTotal ? "is-done" : ""}" title="Checklist">${ICON_CHECKLIST} ${clDone}/${clTotal}</span>`);
    if (commentCnt > 0) metaChips.push(`<span class="k-card-chip" title="Comments">${ICON_COMMENT} ${commentCnt}</span>`);
    if (attCnt > 0) metaChips.push(`<span class="k-card-chip" title="Attachments">${ICON_CLIP} ${attCnt}</span>`);

    const topLeft = isGlobal
      ? renderBrandChip(t)
      : `<span class="prio-badge prio-${t.priority}">${PRIORITY_LABELS[t.priority] || t.priority}</span>`;

    const topRight = isGlobal
      ? `${t.is_internal_only ? `<span class="internal-badge">Internal</span>` : ""}<span class="prio-badge prio-${t.priority}">${PRIORITY_LABELS[t.priority] || t.priority}</span>`
      : `${t.is_internal_only ? `<span class="internal-badge">Internal</span>` : ""}`;

    return `
      <div class="k-card" draggable="${canEdit ? "true" : "false"}" data-ticket-id="${t.id}">
        <div class="k-card-top">
          ${topLeft}
          <div class="k-card-top-right">${topRight}</div>
        </div>
        <div class="k-card-title">${escapeHtml(t.title)}</div>
        ${
          progressTotal > 0
            ? `<div class="k-card-subbar"><div class="k-card-subtrack"><div class="k-card-subfill" style="width:${pct}%"></div></div><span class="k-card-subcount">${progressDone}/${progressTotal}</span></div>`
            : ""
        }
        ${metaChips.length > 0 ? `<div class="k-card-chips">${metaChips.join("")}</div>` : ""}
        <div class="k-card-foot">
          <span class="k-card-assignee" title="${escapeHtml(namesTitle)}">
            <span class="k-card-avatars">${avatarsHtml}</span>
            <span>${escapeHtml(assigneeLabel)}</span>
          </span>
          ${dateLabel ? `<span class="k-card-due">${ICON_CALENDAR} ${escapeHtml(dateLabel)}</span>` : ""}
        </div>
      </div>
    `;
  }

  function renderKanban() {
    if (!kanbanBoard) return;
    const parents = getParentTickets();

    const colsHtml = isGlobal
      ? canonicalCols
          .map((col) => {
            const colTickets = parents.filter((t) => getTicketSlug(t) === col.slug);
            return `
              <div class="k-col" data-status-slug="${col.slug}">
                <div class="k-col-head">
                  <span class="k-col-dot ${canEdit ? "is-editable" : ""}" data-status-slug="${col.slug}" style="background:${col.color}" ${canEdit ? 'title="Change status color"' : ""}></span>
                  <span class="k-col-name">${escapeHtml(col.name)}</span>
                  <span class="k-col-count">${colTickets.length}</span>
                </div>
                <div class="k-col-cards" data-status-slug="${col.slug}">
                  ${colTickets.map((t) => renderKanbanCard(t)).join("")}
                </div>
              </div>
            `;
          })
          .join("")
      : statuses
          .map((st) => {
            const colTickets = parents.filter((t) => Number(t.status_id) === Number(st.id));
            return `
              <div class="k-col" data-status-id="${st.id}">
                <div class="k-col-head">
                  <span class="k-col-dot ${canEdit ? "is-editable" : ""}" data-status-id="${st.id}" style="background:${st.color}" ${canEdit ? 'title="Change status color"' : ""}></span>
                  <span class="k-col-name">${escapeHtml(st.name)}</span>
                  <span class="k-col-count">${colTickets.length}</span>
                </div>
                <div class="k-col-cards" data-status-id="${st.id}">
                  ${colTickets.map((t) => renderKanbanCard(t)).join("")}
                </div>
              </div>
            `;
          })
          .join("");

    const addColHtml = canEdit
      ? `
        <div class="k-add-col">
          <button type="button" id="k-add-col-trigger" class="k-add-col-trigger">+ Add status</button>
          <div id="k-add-col-form" class="k-add-col-form" hidden>
            <input id="k-add-col-name" type="text" class="app-input" placeholder="Status name..." maxlength="40" />
            <div class="k-color-swatches" style="grid-template-columns:repeat(8,18px);gap:6px;">
              ${["#64748b", "#48C8FF", "#818cf8", "#a78bfa", "#34d399", "#fbbf24", "#fb7185", "#22d3ee"]
                .map(
                  (hex, idx) =>
                    `<button type="button" class="k-color-swatch ${idx === 1 ? "is-active" : ""}" data-new-color="${hex}" style="width:18px;height:18px;background:${hex}" aria-label="Color ${hex}"></button>`
                )
                .join("")}
            </div>
            <div class="k-add-col-actions">
              <button type="button" id="k-add-col-cancel" class="app-btn-ghost" style="padding:5px 10px;font-size:0.74rem;">Cancel</button>
              <button type="button" id="k-add-col-save" class="app-btn-primary" style="padding:5px 12px;font-size:0.74rem;">Add</button>
            </div>
          </div>
        </div>
      `
      : "";

    kanbanBoard.innerHTML = colsHtml + addColHtml;

    if (!canEdit) return;

    kanbanBoard.querySelectorAll<HTMLElement>(".k-col-dot.is-editable").forEach((dot) => {
      dot.addEventListener("click", (e) => {
        e.stopPropagation();
        const statusUi = (window as any).AdaptifBoardStatusUi;
        if (!statusUi) return;

        if (isGlobal) {
          const slug = dot.dataset.statusSlug;
          const colObj = canonicalCols.find((c) => c.slug === slug);
          const matching = statuses.filter((s) => String(s.slug).toLowerCase() === slug);
          if (!colObj || !matching.length) return;
          statusUi.openColorPopover(dot, colObj.color, async (hex: string) => {
            colObj.color = hex;
            matching.forEach((s) => {
              s.color = hex;
            });
            dot.style.background = hex;
            await Promise.all(
              matching.map((s) =>
                fetch(`/api/app/statuses/${s.id}`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ color: hex }),
                })
              )
            );
          });
        } else {
          const sid = Number(dot.dataset.statusId);
          const st = statuses.find((s) => Number(s.id) === sid);
          if (!st) return;
          statusUi.openColorPopover(dot, st.color || "#48C8FF", async (hex: string) => {
            st.color = hex;
            dot.style.background = hex;
            await fetch(`/api/app/statuses/${sid}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ color: hex }),
            });
          });
        }
      });
    });

    const addTrig = document.getElementById("k-add-col-trigger");
    const addForm = document.getElementById("k-add-col-form");
    const addInput = document.getElementById("k-add-col-name") as HTMLInputElement | null;
    let newColColor = "#48C8FF";

    addTrig?.addEventListener("click", () => {
      if (!addForm) return;
      addForm.hidden = !addForm.hidden;
      if (!addForm.hidden) addInput?.focus();
    });
    document.getElementById("k-add-col-cancel")?.addEventListener("click", () => {
      if (addForm) addForm.hidden = true;
    });
    addForm?.querySelectorAll<HTMLElement>("[data-new-color]").forEach((sw) => {
      sw.addEventListener("click", () => {
        newColColor = sw.dataset.newColor || "#48C8FF";
        addForm.querySelectorAll<HTMLElement>("[data-new-color]").forEach((x) =>
          x.classList.toggle("is-active", x === sw)
        );
      });
    });

    const submitNewStatus = async () => {
      const name = String(addInput?.value || "").trim();
      if (!name) return;
      const res = await fetch("/api/app/statuses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, color: newColColor }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.status) {
        statuses.push(data.status);
        statusById.set(Number(data.status.id), data.status);
        if (isGlobal) {
          canonicalCols.push({
            slug: String(data.status.slug).toLowerCase(),
            name: data.status.name,
            color: data.status.color,
          });
          if (ntBrandSel) populateModalStatuses(ntBrandSel.value);
        }
        renderActiveView();
      }
    };

    document.getElementById("k-add-col-save")?.addEventListener("click", () => void submitNewStatus());
    addInput?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        void submitNewStatus();
      }
    });

    // Drag & Drop
    const dropIndicator = document.createElement("div");
    dropIndicator.className = "k-drop-indicator";
    let draggedTicketId = 0;

    const clearDropUi = () => {
      dropIndicator.remove();
      kanbanBoard.querySelectorAll(".k-col-cards.is-drag-over").forEach((c) => c.classList.remove("is-drag-over"));
    };

    const getAfterCard = (col: Element, y: number): HTMLElement | null => {
      const cards = Array.from(col.querySelectorAll<HTMLElement>(".k-card:not(.is-dragging)"));
      let closest: { offset: number; element: HTMLElement | null } = {
        offset: Number.NEGATIVE_INFINITY,
        element: null,
      };
      for (const child of cards) {
        const box = child.getBoundingClientRect();
        const offset = y - (box.top + box.height / 2);
        if (offset < 0 && offset > closest.offset) {
          closest = { offset, element: child };
        }
      }
      return closest.element;
    };

    kanbanBoard.querySelectorAll<HTMLElement>(".k-card").forEach((card) => {
      card.addEventListener("dragstart", (e) => {
        draggedTicketId = Number(card.dataset.ticketId);
        e.dataTransfer?.setData("text/plain", card.dataset.ticketId || "");
        if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
        card.classList.add("is-dragging");
      });
      card.addEventListener("dragend", () => {
        card.classList.remove("is-dragging");
        draggedTicketId = 0;
        clearDropUi();
      });
    });

    kanbanBoard.querySelectorAll<HTMLElement>(".k-col-cards").forEach((col) => {
      col.addEventListener("dragover", (e) => {
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
        col.classList.add("is-drag-over");
        const afterEl = getAfterCard(col, e.clientY);
        if (afterEl) {
          if (dropIndicator.nextElementSibling !== afterEl) {
            col.insertBefore(dropIndicator, afterEl);
          }
        } else if (col.lastElementChild !== dropIndicator) {
          col.appendChild(dropIndicator);
        }
      });

      col.addEventListener("dragleave", (e) => {
        if (e.relatedTarget instanceof Node && col.contains(e.relatedTarget)) return;
        col.classList.remove("is-drag-over");
        if (dropIndicator.parentElement === col) dropIndicator.remove();
      });

      col.addEventListener("drop", async (e) => {
        e.preventDefault();
        const afterEl = getAfterCard(col, e.clientY);
        const afterTicketId = afterEl ? Number(afterEl.dataset.ticketId) : null;
        clearDropUi();

        const ticketId = Number(e.dataTransfer?.getData("text/plain")) || draggedTicketId;
        const ticket = allTickets.find((t) => Number(t.id) === ticketId);
        if (!ticket) return;

        if (isGlobal) {
          const targetSlug = String(col.dataset.statusSlug || "");
          if (!targetSlug) return;
          const targetStatus =
            statuses.find(
              (s) =>
                Number(s.client_id) === Number(ticket.client_id) &&
                String(s.slug).toLowerCase() === targetSlug
            ) ||
            statuses.find((s) => s.client_id == null && String(s.slug).toLowerCase() === targetSlug);
          if (!targetStatus) return;

          ticket.status_id = Number(targetStatus.id);
          ticket.status_slug = targetSlug;
          ticket.status_name = targetStatus.name;
          ticket.status_color = targetStatus.color;
          renderKanban();

          await fetch(`/api/app/tickets/${ticketId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ statusId: Number(targetStatus.id) }),
          });
        } else {
          const newStatusId = Number(col.dataset.statusId);
          const oldStatusId = ticket.status_id;
          const colParents = getParentTickets().filter(
            (t) => Number(t.status_id) === newStatusId && Number(t.id) !== ticketId
          );
          const insertIdx = afterTicketId
            ? colParents.findIndex((t) => Number(t.id) === afterTicketId)
            : colParents.length;
          const targetIdx = insertIdx === -1 ? colParents.length : insertIdx;

          ticket.status_id = newStatusId;
          colParents.splice(targetIdx, 0, ticket);

          const updates: Array<{ id: number; position: number; isMoved: boolean }> = [];
          colParents.forEach((t, idx) => {
            if (Number(t.position) !== idx || Number(t.id) === ticketId) {
              t.position = idx;
              updates.push({ id: Number(t.id), position: idx, isMoved: Number(t.id) === ticketId });
            }
          });
          allTickets.sort(
            (a, b) => Number(a.position || 0) - Number(b.position || 0) || Number(a.id) - Number(b.id)
          );
          renderKanban();

          const results = await Promise.all(
            updates.map((u) =>
              fetch(`/api/app/tickets/${u.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(
                  u.isMoved ? { statusId: newStatusId, position: u.position } : { position: u.position }
                ),
              })
            )
          );
          if (results.some((r) => !r.ok)) {
            ticket.status_id = oldStatusId;
            renderKanban();
          }
        }
      });
    });
  }

  function renderBrandListRow(t: any, isSub: boolean): string {
    const subs = isSub ? [] : getSubTickets(t.id);
    const due = formatTicketDateLabel(t) || "—";
    const st = getStatusById(t.status_id);
    const assignees = getAssigneesList(t);
    const assigneeLabel = assignees.length ? assignees.map((a) => a.name).join(", ") : "Unassigned";

    return `
      <div class="l-row ${isSub ? "is-sub" : ""}">
        <button type="button" class="l-row-title" data-ticket-id="${t.id}">
          ${isSub ? `<span class="sub-arrow">↳</span>` : ""}
          <span>${escapeHtml(t.title)}</span>
          ${t.is_internal_only ? `<span class="internal-badge">Internal</span>` : ""}
        </button>
        <div class="l-row-cols">
          <span class="status-dot-pill" style="border-color:${st?.color || "#48C8FF"}55;color:${st?.color || "#48C8FF"}">${escapeHtml(st?.name || "")}</span>
          <span class="prio-badge prio-${t.priority}">${PRIORITY_LABELS[t.priority] || t.priority}</span>
          <span class="l-assignee">${escapeHtml(assigneeLabel)}</span>
          <span class="l-due">${escapeHtml(due)}</span>
        </div>
      </div>
      ${subs.map((s) => renderBrandListRow(s, true)).join("")}
    `;
  }

  function renderList() {
    if (!listBoard) return;
    const parents = getParentTickets();

    if (isGlobal) {
      listBoard.innerHTML = canonicalCols
        .map((col) => {
          const rows = parents.filter((t) => getTicketSlug(t) === col.slug);
          return `
            <div class="l-group">
              <div class="l-group-head">
                <span class="k-col-dot" style="background:${col.color}"></span>
                <span>${escapeHtml(col.name)}</span>
                <span class="k-col-count">${rows.length}</span>
              </div>
              <div class="l-rows">
                ${
                  rows.length === 0
                    ? `<div class="l-empty">No tickets in ${escapeHtml(col.name)}</div>`
                    : rows
                        .map((t) => {
                          const due = formatTicketDateLabel(t) || "—";
                          const assignees = getAssigneesList(t);
                          const assigneeLabel = assignees.length ? assignees.map((a) => a.name).join(", ") : "Unassigned";
                          return `
                            <button type="button" class="l-row l-row-global" data-ticket-id="${t.id}">
                              <span class="l-title" data-truncate-tip="${escapeHtml(t.title)}">${escapeHtml(t.title)}</span>
                              ${renderBrandChip(t)}
                              <span class="prio-badge prio-${t.priority}">${PRIORITY_LABELS[t.priority] || t.priority}</span>
                              <span class="l-assignee">${escapeHtml(assigneeLabel)}</span>
                              <span class="l-due">${escapeHtml(due)}</span>
                            </button>
                          `;
                        })
                        .join("")
                }
              </div>
            </div>
          `;
        })
        .join("");
    } else {
      listBoard.innerHTML = statuses
        .map((st) => {
          const group = parents.filter((t) => Number(t.status_id) === Number(st.id));
          return `
            <div class="l-group app-card">
              <div class="l-group-head">
                <span class="k-col-dot" style="background:${st.color}"></span>
                <strong>${escapeHtml(st.name)}</strong>
                <span class="k-col-count">${group.length}</span>
              </div>
              ${
                group.length === 0
                  ? `<div class="l-empty">No tickets in this status</div>`
                  : `<div class="l-rows">${group.map((t) => renderBrandListRow(t, false)).join("")}</div>`
              }
            </div>
          `;
        })
        .join("");
    }
  }

  function renderCalendar() {
    if (!calGrid || !calLabel) return;
    const year = calDate.getFullYear();
    const month = calDate.getMonth();
    calLabel.textContent = calDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const sourceTickets = isGlobal ? getParentTickets() : allTickets;

    const dayHeaders = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
      .map((d) => `<div class="${isGlobal ? "cal-dow" : "cal-head"}">${d}</div>`)
      .join("");

    let cells = "";
    for (let i = 0; i < firstDay; i++) {
      cells += `<div class="cal-cell ${isGlobal ? "cal-cell-empty" : "is-empty"}"></div>`;
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const dayTickets = sourceTickets.filter((t) => String(t.due_date || "").slice(0, 10) === iso);
      cells += `
        <div class="cal-cell">
          <div class="cal-day-num">${day}</div>
          <div class="cal-items">
            ${dayTickets
              .map((t) => {
                const color = isGlobal
                  ? t.client_color || "#48C8FF"
                  : getStatusById(t.status_id)?.color || "#48C8FF";
                const prefix = !isGlobal && t.parent_ticket_id ? "↳ " : "";
                return `<button type="button" class="cal-ticket-pill" data-ticket-id="${t.id}" style="border-left:3px solid ${color}">${prefix}${escapeHtml(t.title)}</button>`;
              })
              .join("")}
          </div>
        </div>
      `;
    }
    calGrid.innerHTML = dayHeaders + cells;
  }

  // Unified Ticket Dock
  const ticketDock = document.getElementById("ticket-dock");
  const dockInner = document.getElementById("ticket-dock-inner");
  const ticketDetailCache = new Map<number, any>();
  const urlModeParam = new URLSearchParams(window.location.search).get("mode");
  let dockMode =
    !isGlobal && (urlModeParam === "panel" || urlModeParam === "expanded")
      ? urlModeParam
      : readUi().ticketDockMode === "expanded"
        ? "expanded"
        : "panel";
  if (!isGlobal && (urlModeParam === "panel" || urlModeParam === "expanded")) {
    writeUi({ ticketDockMode: dockMode });
  }
  let dockCloseTimer: number | null = null;

  const closeDock = () => {
    if (!ticketDock) return;
    if (dockCloseTimer) {
      window.clearTimeout(dockCloseTimer);
      dockCloseTimer = null;
    }
    activeTicketId = null;
    ticketDock.classList.remove("is-open");
    if (window.location.pathname.startsWith("/app/t/")) {
      history.replaceState({}, "", isGlobal ? `/app/views?view=${currentView}` : `/app/c/${clientSlug}`);
    }
    dockCloseTimer = window.setTimeout(() => {
      dockCloseTimer = null;
      if (!ticketDock.classList.contains("is-open")) {
        ticketDock.hidden = true;
        ticketDock.classList.remove("is-expanded");
        if (dockInner) dockInner.innerHTML = "";
      }
    }, 220);
  };

  function mountUnifiedView(detail: any) {
    const tv = (window as any).AdaptifTicketView;
    if (!dockInner || !tv) return;
    const tClientId = Number(detail?.ticket?.client_id || 0);
    const brandStatuses = isGlobal
      ? statuses.filter((s) => Number(s.client_id) === tClientId)
      : statuses;

    tv.render({
      container: dockInner,
      detail,
      statuses: brandStatuses.length ? brandStatuses : statuses,
      membersList,
      userRole,
      canCreate,
      canEdit,
      canDelete,
      clientSlug: isGlobal ? detail?.ticket?.client_slug || "" : clientSlug,
      clientName: isGlobal ? detail?.ticket?.client_name || "" : clientName,
      mode: dockMode,
      onClose: closeDock,
      onModeChange: (nextMode: string, tid: number) => {
        dockMode = nextMode;
        writeUi({ ticketDockMode: nextMode });
        ticketDock?.classList.toggle("is-expanded", nextMode === "expanded");
        const panelUrl = isGlobal
          ? `/app/views?view=${currentView}&ticket=${tid}`
          : `/app/c/${clientSlug}?ticket=${tid}`;
        history.replaceState({}, "", nextMode === "expanded" ? `/app/t/${tid}` : panelUrl);
      },
      onTicketUpdated: (updated: any) => {
        const idx = allTickets.findIndex((t) => Number(t.id) === Number(updated.id));
        if (idx === -1) return;
        const prev = allTickets[idx];
        const assignee = membersList.find((m) => Number(m.id) === Number(updated.assignee_id));
        const st = statusById.get(Number(updated.status_id));
        const next = {
          ...prev,
          ...updated,
          assignee_name: assignee?.name || null,
          assignees: Array.isArray(updated.assignees) ? updated.assignees : prev.assignees,
          ...(isGlobal
            ? {
                status_slug: st?.slug || prev.status_slug,
                status_name: st?.name || prev.status_name,
                status_color: st?.color || prev.status_color,
              }
            : {}),
        };
        allTickets[idx] = next;

        const statusChanged = Number(prev.status_id) !== Number(next.status_id);
        const cardVisualChanged =
          statusChanged ||
          prev.title !== next.title ||
          prev.priority !== next.priority ||
          Number(prev.assignee_id || 0) !== Number(next.assignee_id || 0) ||
          JSON.stringify(prev.assignees || []) !== JSON.stringify(next.assignees || []) ||
          String(prev.start_date || "").slice(0, 10) !== String(next.start_date || "").slice(0, 10) ||
          String(prev.start_time || "") !== String(next.start_time || "") ||
          String(prev.due_date || "").slice(0, 10) !== String(next.due_date || "").slice(0, 10) ||
          String(prev.due_time || "") !== String(next.due_time || "");
        if (!cardVisualChanged) return;

        if (currentView === "kanban" && !statusChanged) {
          const cardEl = kanbanBoard?.querySelector(`.k-card[data-ticket-id="${next.id}"]`);
          if (cardEl) {
            const tpl = document.createElement("div");
            tpl.innerHTML = renderKanbanCard(next).trim();
            const nextInner = tpl.firstElementChild?.innerHTML;
            if (nextInner) {
              cardEl.innerHTML = nextInner;
              return;
            }
          }
        }
        renderActiveView();
      },
      onTicketDeleted: (tid: number) => {
        allTickets = allTickets.filter(
          (t) => Number(t.id) !== Number(tid) && Number(t.parent_ticket_id) !== Number(tid)
        );
        closeDock();
        renderActiveView();
      },
      onOpenSubTicket: (subId: number) => openDrawer(subId),
      onInvalidateCache: (tid: number) => ticketDetailCache.delete(Number(tid)),
      onChecklistChanged: (tid: number, done: number, total: number) => {
        const idx = allTickets.findIndex((t) => Number(t.id) === Number(tid));
        if (idx >= 0) {
          allTickets[idx] = { ...allTickets[idx], checklist_done: done, checklist_total: total };
          renderActiveView();
        }
      },
    });
  }

  async function openDrawer(ticketId: number) {
    activeTicketId = ticketId;
    if (ticketDock) {
      if (dockCloseTimer) {
        window.clearTimeout(dockCloseTimer);
        dockCloseTimer = null;
      }
      const wasHidden = ticketDock.hidden;
      ticketDock.hidden = false;
      ticketDock.classList.toggle("is-expanded", dockMode === "expanded");
      if (wasHidden) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => ticketDock.classList.add("is-open"));
        });
      } else {
        ticketDock.classList.add("is-open");
      }
    }

    const localTicket = allTickets.find((t) => Number(t.id) === Number(ticketId));
    const cachedDetail = ticketDetailCache.get(Number(ticketId));
    if (cachedDetail) {
      mountUnifiedView(cachedDetail);
    } else if (localTicket) {
      mountUnifiedView({
        ticket: localTicket,
        subTickets: getSubTickets(ticketId),
        comments: [],
        attachments: [],
        activity: [],
      });
    } else if (dockInner) {
      dockInner.innerHTML = `<p style="padding:20px;color:var(--color-text-secondary)">Loading...</p>`;
    }

    const res = await fetch(`/api/app/tickets/${ticketId}`);
    if (!res.ok) {
      if (!localTicket && !cachedDetail && dockInner) {
        dockInner.innerHTML = `<p style="padding:20px;color:#fca5a5">Could not load ticket.</p>`;
      }
      return;
    }
    const detail = await res.json();
    ticketDetailCache.set(Number(ticketId), detail);
    if (Number(activeTicketId) === Number(ticketId) && ticketDock && !ticketDock.hidden) {
      mountUnifiedView(detail);
    }
  }

  // Global view & ticket hooks
  (window as any).__adaptifBoardPath = boardPath;
  (window as any).__adaptifOpenTicketDrawer = openDrawer;
  (window as any).__adaptifSetBoardView = (v: string) => {
    if (isGlobal || ["kanban", "list", "calendar"].includes(v)) {
      setView(v);
    }
  };

  document.querySelectorAll<HTMLElement>(".view-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.view || "kanban";
      setView(next);
      if (isGlobal) {
        history.replaceState({}, "", `/app/views?view=${next}`);
        window.dispatchEvent(new CustomEvent("adaptif:nav-sync"));
      }
    });
  });

  const brandFilterEl = document.getElementById("views-brand-filter") as HTMLSelectElement | null;
  brandFilterEl?.addEventListener("change", () => {
    brandFilterId = brandFilterEl.value || "";
    renderActiveView();
  });

  document.getElementById("cal-prev")?.addEventListener("click", () => {
    calDate = new Date(calDate.getFullYear(), calDate.getMonth() - 1, 1);
    writeUi({ [calKey]: calDate.toISOString() });
    renderCalendar();
  });
  document.getElementById("cal-next")?.addEventListener("click", () => {
    calDate = new Date(calDate.getFullYear(), calDate.getMonth() + 1, 1);
    writeUi({ [calKey]: calDate.toISOString() });
    renderCalendar();
  });

  // Delegated click for cards, list rows, and calendar pills (cleaned up via AbortSignal on navigation)
  document.addEventListener(
    "click",
    (e) => {
      const target = e.target as Element | null;
      const trigger = target?.closest?.("[data-ticket-id]");
      if (!trigger) return;
      if (!trigger.closest("#view-kanban, #view-list, #view-calendar")) return;
      const tid = Number(trigger.getAttribute("data-ticket-id"));
      if (tid) openDrawer(tid);
    },
    { signal }
  );

  document.addEventListener(
    "pointerdown",
    (e) => {
      if (!ticketDock || !ticketDock.isConnected || ticketDock.hidden || !ticketDock.classList.contains("is-open")) {
        return;
      }
      const target = e.target;
      if (!(target instanceof Element) || !target.isConnected) return;
      if (
        ticketDock.contains(target) ||
        target.closest(".rt-toolbar") ||
        target.closest(".rt-mention-menu") ||
        target.closest(".app-lightbox") ||
        target.closest(".k-card") ||
        target.closest(".l-row") ||
        target.closest(".cal-ticket-pill") ||
        target.closest(".sb-ticket-link") ||
        target.closest(".app-cselect-menu")
      ) {
        return;
      }
      closeDock();
    },
    { signal }
  );

  // New Ticket Modal
  const ntDialog = document.getElementById("new-ticket-dialog") as HTMLDialogElement | null;
  const ntBrandSel = document.getElementById("nt-brand") as HTMLSelectElement | null;
  const ntStatusSel = document.getElementById("nt-status") as HTMLSelectElement | null;
  const ntForm = document.getElementById("new-ticket-form") as HTMLFormElement | null;

  const populateModalStatuses = (cid: any) => {
    if (!ntStatusSel) return;
    const brandList = statuses.filter((s) => Number(s.client_id) === Number(cid));
    const list = brandList.length ? brandList : statuses.filter((s) => s.client_id == null);
    ntStatusSel.innerHTML = list
      .map((s, i) => `<option value="${s.id}" ${i === 0 ? "selected" : ""}>${escapeHtml(s.name)}</option>`)
      .join("");
    ntStatusSel.dispatchEvent(new Event("change"));
  };

  if (isGlobal) {
    ntBrandSel?.addEventListener("change", () => populateModalStatuses(ntBrandSel.value));
    if (ntBrandSel) populateModalStatuses(ntBrandSel.value);
  }

  document.getElementById("btn-new-ticket")?.addEventListener("click", () => {
    if (isGlobal && brandFilterId && ntBrandSel) {
      ntBrandSel.value = brandFilterId;
      ntBrandSel.dispatchEvent(new Event("change"));
    }
    ntDialog?.showModal();
  });
  document.getElementById("close-new-ticket")?.addEventListener("click", () => ntDialog?.close());

  ntForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(ntForm);
    const errEl = document.getElementById("nt-error");
    if (errEl) errEl.hidden = true;

    const chosenClientId = isGlobal ? Number(fd.get("clientId")) : clientId;
    const assigneeIds = fd.getAll("assigneeIds").map((x) => Number(x)).filter((n) => Number.isFinite(n) && n > 0);
    const res = await fetch("/api/app/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId: chosenClientId,
        title: fd.get("title"),
        description: fd.get("description"),
        statusId: fd.get("statusId") ? Number(fd.get("statusId")) : null,
        priority: fd.get("priority"),
        assigneeIds,
        startDate: fd.get("startDate") || null,
        startTime: fd.get("startTime") || "",
        dueDate: fd.get("dueDate") || null,
        dueTime: fd.get("dueTime") || "",
        isInternalOnly: Boolean(fd.get("isInternalOnly")),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ticket) {
      if (errEl) {
        errEl.textContent = data.error || "Error creating ticket";
        errEl.hidden = false;
      }
      return;
    }

    const b = brandById.get(chosenClientId);
    const assignee = membersList.find((m) => Number(m.id) === Number(data.ticket.assignee_id));
    const st = statusById.get(Number(data.ticket.status_id));
    allTickets.unshift({
      ...data.ticket,
      assignee_name: assignee?.name || null,
      ...(isGlobal
        ? {
            client_name: b?.name || "",
            client_slug: b?.slug || "",
            client_color: b?.brand_color || "#48C8FF",
            account_name: b?.account_name || "",
            status_slug: st?.slug || "backlog",
            status_name: st?.name || "",
            status_color: st?.color || "#48C8FF",
          }
        : {}),
    });
    ntForm.reset();
    ntDialog?.close();
    renderActiveView();
  });

  // Initial view & optional ticket drawer from URL
  const params = new URLSearchParams(window.location.search);
  const urlView = params.get("view");
  setView(urlView || currentView);

  const initialTicketId = Number(params.get("ticket") || 0);
  if (initialTicketId && (isGlobal || allTickets.some((t) => Number(t.id) === initialTicketId))) {
    openDrawer(initialTicketId);
  }
}

export function installBoardWorkspaceGlobal() {
  (window as any).AdaptifBoardWorkspace = { mount };
  const pending = (window as any).__adaptifPendingBoardConfig;
  if (pending) {
    (window as any).__adaptifPendingBoardConfig = null;
    mount(pending);
  }
}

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

  const isTicketMine = (t: any) =>
    Number(t?.assignee_id) === Number(uid) ||
    getAssigneesList(t).some((a) => Number(a.id) === Number(uid));

  const getParentTickets = () => {
    const meOnly = Boolean(readUi()[isGlobal ? "cal_prefs_global" : `cal_prefs_${clientId}`]?.meMode);
    return allTickets.filter((t) => {
      if (t.parent_ticket_id) return false;
      if (isGlobal && brandFilterId && Number(t.client_id) !== Number(brandFilterId)) return false;
      if (meOnly && !isTicketMine(t)) return false;
      return true;
    });
  };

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
    kanbanBoard?.classList.remove("is-no-stagger");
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
    if (currentView === "calendar") {
      requestAnimationFrame(() => syncCalControlsUi());
    } else if (currentView === "list") {
      requestAnimationFrame(() => syncListControlsUi());
    }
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
        <div class="k-card-title" data-truncate-tip="${escapeHtml(t.title)}">${escapeHtml(t.title)}</div>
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

  const expandedEmptyCols = new Set<string>();
  const collapsedNonEmptyCols = new Set<string>();

  function renderKanban() {
    if (!kanbanBoard) return;
    const parents = getParentTickets();

    const colsHtml = isGlobal
      ? canonicalCols
          .map((col) => {
            const colTickets = parents.filter((t) => getTicketSlug(t) === col.slug);
            const isEmpty = colTickets.length === 0;
            const isCollapsed = isEmpty ? !expandedEmptyCols.has(col.slug) : collapsedNonEmptyCols.has(col.slug);
            const collapseBtn = `<button type="button" class="k-col-collapse-btn" data-col-collapse="${col.slug}" title="Collapse column" aria-label="Collapse column"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="11 17 6 12 11 7"/><polyline points="18 17 13 12 18 7"/></svg></button>`;
            return `
              <div class="k-col ${isCollapsed ? "is-collapsed" : ""}" data-status-slug="${col.slug}" data-col-key="${col.slug}" data-col-empty="${isEmpty ? "1" : "0"}" ${isCollapsed ? 'title="Click to expand"' : ""}>
                <div class="k-col-head">
                  <span class="k-col-dot ${canEdit ? "is-editable" : ""}" data-status-slug="${col.slug}" style="background:${col.color}" ${canEdit ? 'title="Change status color"' : ""}></span>
                  <span class="k-col-name ${canEdit ? "is-editable" : ""}" data-status-slug="${col.slug}" ${canEdit ? 'title="Click to rename status"' : ""}>${escapeHtml(col.name)}</span>
                  ${collapseBtn}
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
            const colKey = String(st.id);
            const isEmpty = colTickets.length === 0;
            const isCollapsed = isEmpty ? !expandedEmptyCols.has(colKey) : collapsedNonEmptyCols.has(colKey);
            const collapseBtn = `<button type="button" class="k-col-collapse-btn" data-col-collapse="${colKey}" title="Collapse column" aria-label="Collapse column"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="11 17 6 12 11 7"/><polyline points="18 17 13 12 18 7"/></svg></button>`;
            return `
              <div class="k-col ${isCollapsed ? "is-collapsed" : ""}" data-status-id="${st.id}" data-col-key="${colKey}" data-col-empty="${isEmpty ? "1" : "0"}" ${isCollapsed ? 'title="Click to expand"' : ""}>
                <div class="k-col-head">
                  <span class="k-col-dot ${canEdit ? "is-editable" : ""}" data-status-id="${st.id}" style="background:${st.color}" ${canEdit ? 'title="Change status color"' : ""}></span>
                  <span class="k-col-name ${canEdit ? "is-editable" : ""}" data-status-id="${st.id}" ${canEdit ? 'title="Click to rename status"' : ""}>${escapeHtml(st.name)}</span>
                  ${collapseBtn}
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

    kanbanBoard.querySelectorAll<HTMLElement>(".k-col-name.is-editable").forEach((nameEl) => {
      nameEl.addEventListener("click", (e) => {
        const colEl = nameEl.closest<HTMLElement>(".k-col");
        if (!colEl || colEl.classList.contains("is-collapsed")) return;
        e.stopPropagation();
        if (nameEl.querySelector("input")) return;

        const currentName = (nameEl.textContent || "").trim();
        const input = document.createElement("input");
        input.type = "text";
        input.className = "k-col-name-input";
        input.maxLength = 40;
        input.value = currentName;
        nameEl.replaceWith(input);
        input.focus();
        input.select();

        let done = false;
        const finish = async (commit: boolean) => {
          if (done) return;
          done = true;
          const nextName = commit ? input.value.trim().slice(0, 40) : "";
          const finalName = nextName || currentName;
          nameEl.textContent = finalName;
          input.replaceWith(nameEl);
          if (!commit || !nextName || nextName === currentName) return;

          if (isGlobal) {
            const slug = nameEl.dataset.statusSlug;
            const colObj = canonicalCols.find((c) => c.slug === slug);
            const matching = statuses.filter((s) => String(s.slug).toLowerCase() === slug);
            if (colObj) colObj.name = finalName;
            matching.forEach((s) => {
              s.name = finalName;
            });
            allTickets.forEach((t) => {
              if (getTicketSlug(t) === slug) t.status_name = finalName;
            });
            await Promise.all(
              matching.map((s) =>
                fetch(`/api/app/statuses/${s.id}`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ name: finalName }),
                })
              )
            );
          } else {
            const sid = Number(nameEl.dataset.statusId);
            const st = statuses.find((s) => Number(s.id) === sid);
            if (st) st.name = finalName;
            allTickets.forEach((t) => {
              if (Number(t.status_id) === sid) t.status_name = finalName;
            });
            if (sid) {
              await fetch(`/api/app/statuses/${sid}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: finalName }),
              });
            }
          }
        };

        input.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter") {
            ev.preventDefault();
            finish(true);
          } else if (ev.key === "Escape") {
            ev.preventDefault();
            finish(false);
          }
        });
        input.addEventListener("blur", () => finish(true));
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

    // Collapse / Expand columns with smooth morph & zero DOM rebuild
    const morphKanbanCol = (colEl: HTMLElement, nextCollapsed: boolean) => {
      const key = colEl.dataset.colKey;
      if (!key) return;
      const isEmpty = colEl.dataset.colEmpty === "1";
      if (isEmpty) {
        if (nextCollapsed) expandedEmptyCols.delete(key);
        else expandedEmptyCols.add(key);
      } else {
        if (nextCollapsed) collapsedNonEmptyCols.add(key);
        else collapsedNonEmptyCols.delete(key);
      }

      const dot = colEl.querySelector<HTMLElement>(".k-col-dot");
      const name = colEl.querySelector<HTMLElement>(".k-col-name");
      const count = colEl.querySelector<HTMLElement>(".k-col-count");
      const colHead = colEl.querySelector<HTMLElement>(".k-col-head");
      const collapseBtn = colEl.querySelector<HTMLElement>(".k-col-collapse-btn");
      const cardsEl = colEl.querySelector<HTMLElement>(".k-col-cards");
      const parts = [dot, name, count].filter((el): el is HTMLElement => Boolean(el));

      // Clear any previous in-flight morph styles
      colEl.style.transition = "none";
      colEl.style.width = "";
      colEl.style.flex = "";
      colEl.style.flexBasis = "";
      colEl.style.minWidth = "";
      colEl.style.minHeight = "";
      colEl.style.height = "";
      if (colHead) {
        colHead.style.transition = "none";
        colHead.style.height = "";
      }
      if (collapseBtn) {
        collapseBtn.style.transition = "none";
        collapseBtn.style.position = "";
        collapseBtn.style.left = "";
        collapseBtn.style.top = "";
        collapseBtn.style.margin = "";
        collapseBtn.style.opacity = "";
      }
      parts.forEach((el) => {
        el.style.transition = "none";
        el.style.position = "";
        el.style.left = "";
        el.style.top = "";
        el.style.margin = "";
        el.style.transform = "";
      });
      void colEl.offsetWidth;

      // Measure FIRST state (relative to colEl)
      const firstColRect = colEl.getBoundingClientRect();
      const firstRel = new Map<HTMLElement, { cx: number; cy: number }>();
      parts.forEach((el) => {
        const r = el.getBoundingClientRect();
        firstRel.set(el, {
          cx: r.left - firstColRect.left + r.width / 2,
          cy: r.top - firstColRect.top + r.height / 2,
        });
      });

      // Measure LAST state (relative to colEl padding-box) without transition
      colEl.classList.toggle("is-collapsed", nextCollapsed);
      void colEl.offsetWidth;
      const lastColRect = colEl.getBoundingClientRect();
      const lastHeadHeight = colHead ? colHead.getBoundingClientRect().height : 0;
      const padLeft = colEl.clientLeft;
      const padTop = colEl.clientTop;
      const collapseBtnLast =
        collapseBtn && !nextCollapsed
          ? (() => {
              const r = collapseBtn.getBoundingClientRect();
              return {
                left: r.left - lastColRect.left - padLeft,
                top: r.top - lastColRect.top - padTop,
              };
            })()
          : null;
      const lastRel = new Map<HTMLElement, { left: number; top: number; cx: number; cy: number }>();
      parts.forEach((el) => {
        const r = el.getBoundingClientRect();
        lastRel.set(el, {
          left: r.left - lastColRect.left - padLeft,
          top: r.top - lastColRect.top - padTop,
          cx: r.left - lastColRect.left + r.width / 2,
          cy: r.top - lastColRect.top + r.height / 2,
        });
      });

      // Lock colEl at FIRST size while already in target collapsed class, and pin parts at FIRST coords
      colEl.style.flex = "0 0 auto";
      colEl.style.width = `${firstColRect.width}px`;
      colEl.style.minWidth = `${firstColRect.width}px`;
      colEl.style.minHeight = `${firstColRect.height}px`;
      colEl.style.height = `${firstColRect.height}px`;
      if (colHead && !nextCollapsed && lastHeadHeight > 0) {
        colHead.style.height = `${lastHeadHeight}px`;
      }
      if (collapseBtn && !nextCollapsed && collapseBtnLast) {
        collapseBtn.style.position = "absolute";
        collapseBtn.style.left = `${collapseBtnLast.left}px`;
        collapseBtn.style.top = `${collapseBtnLast.top}px`;
        collapseBtn.style.margin = "0";
        collapseBtn.style.opacity = "0";
      }
      if (cardsEl && !nextCollapsed && !isEmpty) {
        cardsEl.style.transition = "none";
        cardsEl.style.opacity = "0";
      }
      if (nextCollapsed) colEl.setAttribute("title", "Click to expand");
      else colEl.removeAttribute("title");

      parts.forEach((el) => {
        const f = firstRel.get(el)!;
        const l = lastRel.get(el)!;
        el.style.position = "absolute";
        el.style.left = `${l.left}px`;
        el.style.top = `${l.top}px`;
        el.style.margin = "0";
        const dx = f.cx - l.cx;
        const dy = f.cy - l.cy;
        const rot = el === name ? ` rotate(${nextCollapsed ? -90 : 90}deg)` : "";
        el.style.transform = `translate3d(${dx}px, ${dy}px, 0)${rot}`;
      });
      void colEl.offsetWidth;

      let cleaned = false;
      const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        colEl.removeEventListener("transitionend", onEnd);
        colEl.style.transition = "";
        colEl.style.flex = "";
        colEl.style.width = "";
        colEl.style.minWidth = "";
        colEl.style.minHeight = "";
        colEl.style.height = "";
        if (colHead) {
          colHead.style.transition = "";
          colHead.style.height = "";
        }
        if (collapseBtn) {
          collapseBtn.style.transition = "";
          collapseBtn.style.position = "";
          collapseBtn.style.left = "";
          collapseBtn.style.top = "";
          collapseBtn.style.margin = "";
          collapseBtn.style.opacity = "";
        }
        if (cardsEl) {
          cardsEl.style.transition = "";
          cardsEl.style.opacity = "";
        }
        parts.forEach((el) => {
          el.style.transition = "";
          el.style.position = "";
          el.style.left = "";
          el.style.top = "";
          el.style.margin = "";
          el.style.transform = "";
        });
      };
      const onEnd = (ev: TransitionEvent) => {
        if (ev.target === colEl && ev.propertyName === "width") cleanup();
      };
      colEl.addEventListener("transitionend", onEnd);

      // Start column & parts morph on the exact same animation frame
      requestAnimationFrame(() => {
        const ease = "300ms cubic-bezier(0.22, 1, 0.36, 1)";
        colEl.style.transition = `width ${ease}, min-width ${ease}, min-height ${ease}, height ${ease}, padding ${ease}, background 0.18s ease, border-color 0.18s ease`;
        colEl.style.width = `${lastColRect.width}px`;
        colEl.style.minWidth = `${lastColRect.width}px`;
        colEl.style.minHeight = `${lastColRect.height}px`;
        colEl.style.height = `${lastColRect.height}px`;

        if (collapseBtn && !nextCollapsed) {
          collapseBtn.style.transition = "opacity 160ms ease 140ms";
          collapseBtn.style.opacity = "1";
        }
        if (cardsEl && !nextCollapsed && !isEmpty) {
          cardsEl.style.transition = "opacity 180ms ease 110ms";
          cardsEl.style.opacity = "1";
        }

        parts.forEach((el) => {
          el.style.transition = `transform ${ease}`;
          el.style.transform = "translate3d(0, 0, 0) rotate(0deg)";
        });

        window.setTimeout(cleanup, 380);
      });
    };

    kanbanBoard.querySelectorAll<HTMLElement>(".k-col").forEach((colEl) => {
      colEl.addEventListener("click", (e) => {
        if (!colEl.classList.contains("is-collapsed")) return;
        if ((e.target as Element | null)?.closest(".k-col-dot.is-editable")) return;
        morphKanbanCol(colEl, false);
      });
      colEl.addEventListener("dragover", (e) => {
        if (!colEl.classList.contains("is-collapsed")) return;
        e.preventDefault();
        colEl.classList.add("is-drag-over");
      });
      colEl.addEventListener("dragleave", () => {
        colEl.classList.remove("is-drag-over");
      });
      colEl.addEventListener("drop", (e) => {
        if (!colEl.classList.contains("is-collapsed")) return;
        e.preventDefault();
        colEl.classList.remove("is-drag-over");
        const key = colEl.dataset.colKey;
        if (key) {
          if (colEl.dataset.colEmpty === "1") expandedEmptyCols.add(key);
          else collapsedNonEmptyCols.delete(key);
        }
        const cardsDrop = colEl.querySelector<HTMLElement>(".k-col-cards");
        if (cardsDrop) {
          cardsDrop.dispatchEvent(new DragEvent("drop", { bubbles: true, dataTransfer: e.dataTransfer }));
        }
      });
    });

    kanbanBoard.querySelectorAll<HTMLElement>("[data-col-collapse]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const colEl = btn.closest<HTMLElement>(".k-col");
        if (!colEl) return;
        morphKanbanCol(colEl, true);
      });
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

  const listPrefsKey = isGlobal ? "list_prefs_global" : `list_prefs_${clientId}`;
  const defaultListPrefs = {
    groupBy: "status" as "status" | "priority" | "assignee" | "brand",
    showClosed: true,
    sortBy: "position" as "position" | "title" | "priority" | "assignee" | "due",
    sortDir: "asc" as "asc" | "desc",
  };
  let listPrefs = { ...defaultListPrefs, ...(readUi()[listPrefsKey] || {}) };
  let listSearchQuery = "";
  const expandedListSubs = new Set<number>();
  const collapsedListGroups = new Set<string>();
  const expandedEmptyListGroups = new Set<string>();

  const saveListPrefs = (patch: Partial<typeof defaultListPrefs>) => {
    listPrefs = { ...listPrefs, ...patch };
    writeUi({ [listPrefsKey]: listPrefs });
  };

  function renderListRow(t: any, isSub: boolean): string {
    const subs = isSub ? [] : getSubTickets(t.id);
    const isSubOpen = expandedListSubs.has(Number(t.id));
    const st = getStatusById(t.status_id);
    const stColor = st?.color || t.status_color || "#48C8FF";
    const stName = st?.name || t.status_name || "Status";
    const due = formatTicketDateLabel(t) || "Set date";
    const assignees = getAssigneesList(t);
    const assigneeLabel = assignees.length ? assignees.map((a) => a.name).join(", ") : "Unassigned";

    const ckDone = Number(t.checklist_done || 0);
    const ckTotal = Number(t.checklist_total || 0);
    const commentCount = Number(t.comment_count || 0);
    const attCount = Number(t.attachment_count || 0);
    const doneSubs = subs.filter((s) => TERMINAL_SLUGS.has(String(getStatusById(s.status_id)?.slug || "").toLowerCase())).length;

    const badges: string[] = [];
    if (!isSub && subs.length > 0) {
      badges.push(`<span class="l-meta-pill ${doneSubs === subs.length ? "is-done" : ""}" title="Sub-tickets">${ICON_SUB} ${doneSubs}/${subs.length}</span>`);
    }
    if (ckTotal > 0) {
      badges.push(`<span class="l-meta-pill ${ckDone === ckTotal ? "is-done" : ""}" title="Checklist">${ICON_CHECKLIST} ${ckDone}/${ckTotal}</span>`);
    }
    if (commentCount > 0) {
      badges.push(`<span class="l-meta-pill" title="Comments">${ICON_COMMENT} ${commentCount}</span>`);
    }
    if (attCount > 0) {
      badges.push(`<span class="l-meta-pill" title="Attachments">${ICON_CLIP} ${attCount}</span>`);
    }

    const chevHtml = isSub
      ? `<span class="sub-arrow" style="color:var(--color-text-muted);flex-shrink:0;">↳</span>`
      : subs.length > 0
        ? `<button type="button" class="l-sub-chev ${isSubOpen ? "is-open" : ""}" data-list-sub-toggle="${t.id}" title="${isSubOpen ? "Collapse subtasks" : "Expand subtasks"}" aria-label="Toggle subtasks"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg></button>`
        : `<span class="l-sub-spacer"></span>`;

    const rowHtml = `
      <div class="l-row ${isSub ? "is-sub" : ""} ${isGlobal ? "" : "is-brand-mode"}" data-ticket-id="${t.id}">
        <div class="l-row-main">
          ${chevHtml}
          <span class="cal-status-dot" data-cal-status-ticket="${t.id}" style="background:${stColor}" title="${escapeHtml(stName)} — Click to change status" role="button" tabindex="0"></span>
          <span class="l-title" data-truncate-tip="${escapeHtml(t.title)}">${escapeHtml(t.title)}</span>
          ${t.is_internal_only ? `<span class="internal-badge">Internal</span>` : ""}
          ${badges.length ? `<span class="l-row-badges">${badges.join("")}</span>` : ""}
        </div>
        ${isGlobal ? `<div>${renderBrandChip(t)}</div>` : ""}
        <div>
          <button type="button" class="l-inline-btn" data-list-prio-ticket="${t.id}" title="Change priority">
            <span class="prio-badge prio-${t.priority}">${PRIORITY_LABELS[t.priority] || t.priority}</span>
          </button>
        </div>
        <div class="l-assignee" title="${escapeHtml(assigneeLabel)}">${escapeHtml(assigneeLabel)}</div>
        <div>
          <button type="button" class="l-inline-btn l-due" data-list-due-ticket="${t.id}" title="Change due date">
            ${ICON_CALENDAR} <span>${escapeHtml(due)}</span>
          </button>
        </div>
      </div>
    `;

    if (!isSub && subs.length > 0) {
      return (
        rowHtml +
        `<div class="l-sub-wrap ${isSubOpen ? "is-open" : ""}" data-list-sub-wrap="${t.id}">
          <div class="l-sub-wrap-inner">
            ${subs.map((s) => renderListRow(s, true)).join("")}
          </div>
        </div>`
      );
    }
    return rowHtml;
  }

  function renderList() {
    if (!listBoard) return;
    const q = listSearchQuery.trim().toLowerCase();
    let parents = getParentTickets().filter((t) => {
      if (!listPrefs.showClosed && TERMINAL_SLUGS.has(getTicketSlug(t))) return false;
      if (q) {
        const hay = `${t.title || ""} ${t.client_name || ""} ${getAssigneesList(t).map((a) => a.name).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const PRIO_ORDER: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 };
    const sortDirMul = listPrefs.sortDir === "desc" ? -1 : 1;
    parents = [...parents].sort((a, b) => {
      let cmp = 0;
      if (listPrefs.sortBy === "title") {
        cmp = String(a.title || "").localeCompare(String(b.title || ""));
      } else if (listPrefs.sortBy === "priority") {
        cmp = (PRIO_ORDER[String(a.priority || "medium")] ?? 2) - (PRIO_ORDER[String(b.priority || "medium")] ?? 2);
      } else if (listPrefs.sortBy === "assignee") {
        const an = getAssigneesList(a)[0]?.name || "zzz";
        const bn = getAssigneesList(b)[0]?.name || "zzz";
        cmp = an.localeCompare(bn);
      } else if (listPrefs.sortBy === "due") {
        const ad = String(a.due_date || "9999-12-31").slice(0, 10);
        const bd = String(b.due_date || "9999-12-31").slice(0, 10);
        cmp = ad.localeCompare(bd);
      } else {
        cmp = Number(a.position || 0) - Number(b.position || 0) || Number(a.id) - Number(b.id);
      }
      return cmp * sortDirMul;
    });

    const groups: Array<{ key: string; name: string; color: string; statusId?: number; rows: any[] }> = [];
    if (listPrefs.groupBy === "priority") {
      const prios: Array<{ key: string; name: string; color: string }> = [
        { key: "urgent", name: "Urgent", color: "#fb7185" },
        { key: "high", name: "High", color: "#fbbf24" },
        { key: "medium", name: "Medium", color: "#48c8ff" },
        { key: "low", name: "Low", color: "#64748b" },
      ];
      prios.forEach((p) => {
        groups.push({ ...p, rows: parents.filter((t) => String(t.priority || "medium") === p.key) });
      });
    } else if (listPrefs.groupBy === "assignee") {
      const map = new Map<string, { key: string; name: string; color: string; rows: any[] }>();
      parents.forEach((t) => {
        const assignees = getAssigneesList(t);
        const key = assignees[0] ? String(assignees[0].id) : "unassigned";
        const name = assignees[0] ? assignees[0].name : "Unassigned";
        if (!map.has(key)) map.set(key, { key, name, color: key === "unassigned" ? "#64748b" : "#48C8FF", rows: [] });
        map.get(key)!.rows.push(t);
      });
      groups.push(...Array.from(map.values()));
    } else if (listPrefs.groupBy === "brand" && isGlobal) {
      const map = new Map<string, { key: string; name: string; color: string; rows: any[] }>();
      parents.forEach((t) => {
        const key = String(t.client_id || "0");
        const name = t.client_name || brandById.get(Number(t.client_id))?.name || "Brand";
        const color = t.client_color || "#48C8FF";
        if (!map.has(key)) map.set(key, { key, name, color, rows: [] });
        map.get(key)!.rows.push(t);
      });
      groups.push(...Array.from(map.values()));
    } else if (isGlobal) {
      canonicalCols.forEach((col) => {
        if (!listPrefs.showClosed && TERMINAL_SLUGS.has(col.slug)) return;
        const stMatch = statuses.find((s) => String(s.slug || "").toLowerCase() === col.slug);
        groups.push({
          key: col.slug,
          name: col.name,
          color: col.color,
          statusId: stMatch ? Number(stMatch.id) : undefined,
          rows: parents.filter((t) => getTicketSlug(t) === col.slug),
        });
      });
    } else {
      statuses.forEach((st) => {
        const slug = String(st.slug || "").toLowerCase();
        if (!listPrefs.showClosed && TERMINAL_SLUGS.has(slug)) return;
        groups.push({
          key: String(st.id),
          name: st.name,
          color: st.color || "#48C8FF",
          statusId: Number(st.id),
          rows: parents.filter((t) => Number(t.status_id) === Number(st.id)),
        });
      });
    }

    const canQuickCreate = listBoard.dataset.canCreate === "1";
    const sortArrow = (col: string) =>
      listPrefs.sortBy === col ? (listPrefs.sortDir === "asc" ? " ↑" : " ↓") : "";
    const sortHeadersHtml = `
      <div class="l-col-headers ${isGlobal ? "" : "is-brand-mode"}">
        <button type="button" class="l-sort-btn ${listPrefs.sortBy === "title" ? "is-active" : ""}" data-list-sort="title">Name${sortArrow("title")}</button>
        ${isGlobal ? `<span class="l-toolbar-label">Brand</span>` : ""}
        <button type="button" class="l-sort-btn ${listPrefs.sortBy === "priority" ? "is-active" : ""}" data-list-sort="priority">Priority${sortArrow("priority")}</button>
        <button type="button" class="l-sort-btn ${listPrefs.sortBy === "assignee" ? "is-active" : ""}" data-list-sort="assignee">Assignee${sortArrow("assignee")}</button>
        <button type="button" class="l-sort-btn ${listPrefs.sortBy === "due" ? "is-active" : ""}" data-list-sort="due">Due Date${sortArrow("due")}</button>
      </div>
    `;

    listBoard.innerHTML = groups
      .map((g) => {
        const isEmpty = g.rows.length === 0;
        const isCollapsed = isEmpty
          ? !expandedEmptyListGroups.has(g.key)
          : collapsedListGroups.has(g.key);
        const addBtn =
          canQuickCreate && g.statusId
            ? `<button type="button" class="l-group-add" data-list-add-status="${g.statusId}" title="Add ticket in ${escapeHtml(g.name)}" aria-label="Add ticket in ${escapeHtml(g.name)}"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg></button>`
            : "";
        return `
          <div class="l-group ${isCollapsed ? "is-collapsed" : ""}" data-list-group-key="${escapeHtml(g.key)}" data-list-empty="${isEmpty ? "1" : "0"}">
            <div class="l-group-head">
              <button type="button" class="l-group-toggle" data-list-group-toggle="${escapeHtml(g.key)}" data-list-empty="${isEmpty ? "1" : "0"}">
                <svg class="l-group-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
                <span class="k-col-dot" style="background:${g.color}"></span>
                <span>${escapeHtml(g.name)}</span>
              </button>
              <span class="k-col-count">${g.rows.length}</span>
              ${addBtn}
            </div>
            <div class="l-group-body">
              <div class="l-group-body-inner">
                ${
                  isEmpty
                    ? `<div class="l-empty">No tickets in ${escapeHtml(g.name)}</div>`
                    : `${sortHeadersHtml}<div class="l-rows">${g.rows.map((t) => renderListRow(t, false)).join("")}</div>`
                }
              </div>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function toIsoDate(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function parseIsoDate(iso: string): Date {
    const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  }

  function addDays(d: Date, delta: number): Date {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + delta);
  }

  function getIsoWeekNumber(d: Date): number {
    const tmp = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dayNum = tmp.getUTCDay() || 7;
    tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
    return Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  }

  function formatCalTime(timeRaw: unknown, fmt: "12h" | "24h"): string {
    const tStr = String(timeRaw || "").trim();
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(tStr)) return "";
    if (fmt === "24h") return tStr;
    const [hh, mm] = tStr.split(":").map(Number);
    const ampm = hh >= 12 ? "pm" : "am";
    const h12 = hh % 12 || 12;
    return `${h12}:${String(mm).padStart(2, "0")}${ampm}`;
  }

  const calPrefsKey = isGlobal ? "cal_prefs_global" : `cal_prefs_${clientId}`;
  const defaultCalPrefs = {
    period: "month" as "day" | "4days" | "week" | "month",
    colorBy: "status" as "status" | "brand" | "priority",
    timeFmt: "12h" as "12h" | "24h",
    showWeekends: true,
    showWeekNums: false,
    showSubtasks: true,
    showTime: true,
    showAssignees: true,
    meMode: false,
    drawerOpen: false,
    drawerTab: "unscheduled" as "unscheduled" | "overdue",
  };
  let calPrefs = { ...defaultCalPrefs, ...(readUi()[calPrefsKey] || {}) };
  let calSearchQuery = "";

  const saveCalPrefs = (patch: Partial<typeof defaultCalPrefs>) => {
    calPrefs = { ...calPrefs, ...patch };
    writeUi({ [calPrefsKey]: calPrefs });
  };

  function getCalTicketColor(t: any): string {
    if (calPrefs.colorBy === "brand" && isGlobal) {
      return t.client_color || "#48C8FF";
    }
    if (calPrefs.colorBy === "priority") {
      const p = String(t.priority || "medium").toLowerCase();
      if (p === "urgent") return "#ff5c7c";
      if (p === "high") return "#f5a623";
      if (p === "low") return "#7c8db5";
      return "#48c8ff";
    }
    return getStatusById(t.status_id)?.color || t.status_color || "#48C8FF";
  }

  function renderCalPillHtml(t: any, extraClass = ""): string {
    const color = getCalTicketColor(t);
    const statusColor = getStatusById(t.status_id)?.color || t.status_color || "#48C8FF";
    const statusName = getStatusById(t.status_id)?.name || t.status_name || "Status";
    const prefix = t.parent_ticket_id ? "↳ " : "";
    const timeStr = calPrefs.showTime
      ? formatCalTime(t.due_time || t.start_time, calPrefs.timeFmt)
      : "";
    const assignees = calPrefs.showAssignees ? getAssigneesList(t).slice(0, 2) : [];
    const avatarsHtml = assignees.length
      ? `<span class="cal-pill-avatars">${assignees
          .map((a) => `<span class="cal-pill-avatar" title="${escapeHtml(a.name)}">${escapeHtml(getInitials(a.name))}</span>`)
          .join("")}</span>`
      : "";
    const dragAttr = canEdit ? `draggable="true"` : "";
    return `
      <div class="cal-ticket-pill ${extraClass}" data-ticket-id="${t.id}" ${dragAttr} style="border-left-color:${color};background:${color}18">
        <span class="cal-status-dot" data-cal-status-ticket="${t.id}" style="background:${statusColor}" title="${escapeHtml(statusName)} — Click to change status" role="button" tabindex="0"></span>
        <span class="cal-pill-title">${prefix}${escapeHtml(t.title)}</span>
        ${timeStr ? `<span class="cal-pill-time">${escapeHtml(timeStr)}</span>` : ""}
        ${avatarsHtml}
      </div>
    `;
  }

  function renderCalendar() {
    if (!calGrid || !calLabel) return;
    const todayIso = toIsoDate(new Date());
    const q = calSearchQuery.trim().toLowerCase();

    // Base filtered tickets for Calendar
    const baseTickets = allTickets.filter((t) => {
      if (!calPrefs.showSubtasks && t.parent_ticket_id) return false;
      if (isGlobal && brandFilterId && Number(t.client_id) !== Number(brandFilterId)) return false;
      if (calPrefs.meMode) {
        const isMine =
          Number(t.assignee_id) === Number(uid) ||
          getAssigneesList(t).some((a) => Number(a.id) === Number(uid));
        if (!isMine) return false;
      }
      if (q) {
        const hay = `${t.title || ""} ${t.client_name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // Separate scheduled vs unscheduled & overdue
    const scheduled: Array<{ ticket: any; startIso: string; endIso: string }> = [];
    const unscheduled: any[] = [];
    const overdue: any[] = [];

    for (const t of baseTickets) {
      const sIso = t.start_date ? String(t.start_date).slice(0, 10) : "";
      const dIso = t.due_date ? String(t.due_date).slice(0, 10) : "";
      if (!sIso && !dIso) {
        unscheduled.push(t);
        continue;
      }
      const startIso = sIso && dIso ? (sIso <= dIso ? sIso : dIso) : dIso || sIso;
      const endIso = sIso && dIso ? (sIso <= dIso ? dIso : sIso) : dIso || sIso;
      scheduled.push({ ticket: t, startIso, endIso });

      const slug = getTicketSlug(t);
      if (dIso && dIso < todayIso && !TERMINAL_SLUGS.has(slug)) {
        overdue.push(t);
      }
    }

    // Update sidebar counts & drawer list
    const countsEl = document.getElementById("cal-drawer-counts");
    if (countsEl) {
      countsEl.textContent = `${overdue.length} Overdue · ${unscheduled.length} Unscheduled`;
    }
    const unsBadge = document.getElementById("cal-sd-unscheduled-badge");
    const ovdBadge = document.getElementById("cal-sd-overdue-badge");
    if (unsBadge) unsBadge.textContent = String(unscheduled.length);
    if (ovdBadge) ovdBadge.textContent = String(overdue.length);

    const sdList = document.getElementById("cal-sd-list");
    if (sdList) {
      const drawerItems = calPrefs.drawerTab === "overdue" ? overdue : unscheduled;
      if (!drawerItems.length) {
        sdList.innerHTML = `<div class="cal-sd-sub" style="padding:12px 4px;">No ${calPrefs.drawerTab} tasks.</div>`;
      } else {
        sdList.innerHTML = drawerItems
          .map((t) => {
            const color = getCalTicketColor(t);
            const stName = getStatusById(t.status_id)?.name || t.status_name || "";
            const dueLabel = t.due_date ? formatDateWithTime(t.due_date, t.due_time) : "No date";
            return `
              <div class="cal-sd-card" data-ticket-id="${t.id}" ${canEdit ? 'draggable="true"' : ""} style="border-left-color:${color}">
                <div class="cal-sd-card-title">${t.parent_ticket_id ? "↳ " : ""}${escapeHtml(t.title)}</div>
                <div class="cal-sd-card-meta">
                  <span>${escapeHtml(stName)}</span>
                  <span>${escapeHtml(dueLabel)}</span>
                </div>
              </div>
            `;
          })
          .join("");
      }
    }

    // Build visible weeks
    const period = calPrefs.period;
    const weeks: Date[][] = [];
    const curYear = calDate.getFullYear();
    const curMonth = calDate.getMonth();

    if (period === "day") {
      calLabel.textContent = calDate.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      });
      weeks.push([new Date(curYear, curMonth, calDate.getDate())]);
    } else if (period === "4days") {
      const start = new Date(curYear, curMonth, calDate.getDate());
      const end = addDays(start, 3);
      calLabel.textContent = `${start.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${end.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;
      weeks.push([start, addDays(start, 1), addDays(start, 2), end]);
    } else if (period === "week") {
      const sun = addDays(calDate, -calDate.getDay());
      const cols: Date[] = [];
      for (let i = 0; i < 7; i++) {
        const d = addDays(sun, i);
        if (!calPrefs.showWeekends && (d.getDay() === 0 || d.getDay() === 6)) continue;
        cols.push(d);
      }
      const first = cols[0];
      const last = cols[cols.length - 1];
      calLabel.textContent = `${first.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${last.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;
      weeks.push(cols);
    } else {
      calLabel.textContent = calDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });
      const firstOfMonth = new Date(curYear, curMonth, 1);
      const lastOfMonth = new Date(curYear, curMonth + 1, 0);
      let cursor = addDays(firstOfMonth, -firstOfMonth.getDay());
      while (cursor <= lastOfMonth || weeks.length < 5) {
        const row: Date[] = [];
        for (let i = 0; i < 7; i++) {
          const d = addDays(cursor, i);
          if (calPrefs.showWeekends || (d.getDay() !== 0 && d.getDay() !== 6)) {
            row.push(d);
          }
        }
        weeks.push(row);
        cursor = addDays(cursor, 7);
        if (cursor > lastOfMonth && weeks.length >= 5) break;
      }
    }

    const colCount = weeks[0]?.length || 7;
    calGrid.style.setProperty("--cal-cols", String(colCount));
    const showWkNum = calPrefs.showWeekNums && (period === "month" || period === "week");

    const headersHtml =
      period === "day" || period === "4days"
        ? weeks[0]
            .map((d) => `<div class="cal-head">${d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</div>`)
            .join("")
        : weeks[0]
            .map((d) => `<div class="cal-head">${d.toLocaleDateString("en-US", { weekday: "short" })}</div>`)
            .join("");

    const headerRow = `
      <div class="cal-header-row ${showWkNum ? "has-week-nums" : ""}">
        ${showWkNum ? `<div class="cal-head">W</div>` : ""}
        ${headersHtml}
      </div>
    `;

    const canQuickCreate = calGrid.dataset.canCreate === "1";

    const weekRowsHtml = weeks
      .map((weekCols) => {
        const colIsos = weekCols.map(toIsoDate);
        const rowStartIso = colIsos[0];
        const rowEndIso = colIsos[colIsos.length - 1];

        // Multi-day spans vs single-day pills
        const spanItems: Array<{ ticket: any; startCol: number; endCol: number; contLeft: boolean; contRight: boolean }> = [];
        const singleByIso = new Map<string, any[]>();
        colIsos.forEach((iso) => singleByIso.set(iso, []));

        for (const item of scheduled) {
          if (item.endIso < rowStartIso || item.startIso > rowEndIso) continue;
          const isSingleDay = item.startIso === item.endIso;
          if (isSingleDay && singleByIso.has(item.startIso)) {
            singleByIso.get(item.startIso)!.push(item.ticket);
            continue;
          }
          const startCol = colIsos.findIndex((iso) => iso >= item.startIso);
          let endCol = -1;
          for (let i = colIsos.length - 1; i >= 0; i--) {
            if (colIsos[i] <= item.endIso) {
              endCol = i;
              break;
            }
          }
          if (startCol !== -1 && endCol !== -1 && startCol <= endCol) {
            spanItems.push({
              ticket: item.ticket,
              startCol,
              endCol,
              contLeft: item.startIso < rowStartIso,
              contRight: item.endIso > rowEndIso,
            });
          }
        }

        // Pack spans into non-overlapping lanes
        const lanes: Array<Array<{ ticket: any; startCol: number; endCol: number; contLeft: boolean; contRight: boolean }>> = [];
        for (const sp of spanItems) {
          let placed = false;
          for (const lane of lanes) {
            if (lane.every((other) => sp.endCol < other.startCol || sp.startCol > other.endCol)) {
              lane.push(sp);
              placed = true;
              break;
            }
          }
          if (!placed) lanes.push([sp]);
        }

        const spanLayerHtml = lanes.length
          ? `<div class="cal-span-wrap">
              ${lanes
                .map(
                  (lane) => `
                  <div class="cal-span-row">
                    ${lane
                      .map((sp) => {
                        const cls = `${sp.contLeft ? "is-span-cont-left" : ""} ${sp.contRight ? "is-span-cont-right" : ""}`.trim();
                        return `<div style="grid-column:${sp.startCol + 1} / ${sp.endCol + 2};min-width:0;">${renderCalPillHtml(sp.ticket, cls)}</div>`;
                      })
                      .join("")}
                  </div>`
                )
                .join("")}
            </div>`
          : "";

        const cellsHtml = weekCols
          .map((d, idx) => {
            const iso = colIsos[idx];
            const isOutside = period === "month" && d.getMonth() !== curMonth;
            const isToday = iso === todayIso;
            const dayTickets = singleByIso.get(iso) || [];
            const dayLabel = period === "day" || period === "4days" ? d.getDate() : d.getDate() === 1 && period === "month" && isOutside ? `${d.toLocaleDateString("en-US", { month: "short" })} 1` : String(d.getDate());
            return `
              <div class="cal-cell ${isOutside ? "is-outside" : ""} ${isToday ? "is-today" : ""}" data-cal-date="${iso}">
                <div class="cal-cell-top">
                  <span class="cal-day-num">${dayLabel}</span>
                  ${
                    canQuickCreate
                      ? `<button type="button" class="cal-quick-add" data-cal-quick-date="${iso}" title="Create ticket on ${iso}" aria-label="Create ticket on ${iso}">
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                        </button>`
                      : ""
                  }
                </div>
                <div class="cal-items">
                  ${dayTickets.map((t) => renderCalPillHtml(t)).join("")}
                </div>
              </div>
            `;
          })
          .join("");

        const wkNum = showWkNum ? `<div class="cal-week-num-cell">W${getIsoWeekNumber(weekCols[0])}</div>` : "";
        const isTall = period !== "month" ? "is-tall" : "";
        return `
          <div class="cal-week-row ${showWkNum ? "has-week-nums" : ""} ${isTall}">
            ${wkNum}
            <div style="grid-column:${showWkNum ? "2 / -1" : "1 / -1"};display:flex;flex-direction:column;min-width:0;">
              <div class="cal-week-body">${cellsHtml}</div>
              ${spanLayerHtml}
            </div>
          </div>
        `;
      })
      .join("");

    calGrid.innerHTML = headerRow + weekRowsHtml;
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
    dockInner?.querySelector<HTMLFormElement>("#utv-edit-form")?.dispatchEvent(new Event("utv:flush"));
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

  function openNewTicketDock(prefill?: { startDate?: string; dueDate?: string; statusId?: number }) {
    if (!canCreate) return;
    activeTicketId = 0;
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

    const tv = (window as any).AdaptifTicketView;
    if (!dockInner || !tv) return;

    const chosenClientId = isGlobal
      ? Number(brandFilterId || brands[0]?.id || 0)
      : clientId;
    const brandObj = brandById.get(chosenClientId);
    const brandStatuses = statuses.filter((s) => Number(s.client_id) === chosenClientId);
    const defaultStatuses = brandStatuses.length
      ? brandStatuses
      : statuses.filter((s) => s.client_id == null);
    const defaultStatusId = prefill?.statusId || Number(defaultStatuses[0]?.id || 0);

    const draftTicket = {
      id: 0,
      client_id: chosenClientId,
      client_name: isGlobal ? brandObj?.name || "" : clientName,
      client_slug: isGlobal ? brandObj?.slug || "" : clientSlug,
      account_name: isGlobal ? brandObj?.account_name || "" : "",
      title: "",
      description: "",
      status_id: defaultStatusId,
      priority: "medium",
      assignees: [],
      start_date: prefill?.startDate || null,
      start_time: "",
      due_date: prefill?.dueDate || null,
      due_time: "",
      links: [],
    };

    tv.render({
      container: dockInner,
      detail: {
        ticket: draftTicket,
        subTickets: [],
        comments: [],
        attachments: [],
        activity: [],
        checklistItems: [],
      },
      statuses: defaultStatuses.length ? defaultStatuses : statuses,
      allStatuses: statuses,
      brandsList: isGlobal ? brands : undefined,
      isNew: true,
      membersList,
      userRole,
      canCreate,
      canEdit,
      canDelete: false,
      clientSlug: draftTicket.client_slug,
      clientName: draftTicket.client_name,
      mode: dockMode,
      onClose: closeDock,
      onModeChange: (nextMode: string) => {
        dockMode = nextMode;
        writeUi({ ticketDockMode: nextMode });
        ticketDock?.classList.toggle("is-expanded", nextMode === "expanded");
      },
      onTicketCreated: (created: any) => {
        const cid = Number(created.client_id || chosenClientId);
        const b = brandById.get(cid);
        const assignee = membersList.find((m) => Number(m.id) === Number(created.assignee_id));
        const st = statusById.get(Number(created.status_id));
        const enriched = {
          ...created,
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
        };
        allTickets.unshift(enriched);
        activeTicketId = Number(created.id);
        renderActiveView();
      },
      onTicketUpdated: (updated: any) => {
        const idx = allTickets.findIndex((t) => Number(t.id) === Number(updated.id));
        if (idx === -1) return;
        allTickets[idx] = { ...allTickets[idx], ...updated };
        renderActiveView();
      },
      onInvalidateCache: (tid: number) => ticketDetailCache.delete(Number(tid)),
    });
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

  // Calendar controls sync & listeners
  const syncCalControlsUi = () => {
    const periodBtns = Array.from(document.querySelectorAll<HTMLButtonElement>(".cal-period-btn"));
    let activeBtn: HTMLButtonElement | null = null;
    periodBtns.forEach((b) => {
      const act = b.dataset.calPeriod === calPrefs.period;
      b.classList.toggle("is-active", act);
      if (act) activeBtn = b;
    });
    const indicator = document.querySelector<HTMLElement>(".cal-period-indicator");
    if (indicator && activeBtn && (activeBtn as HTMLButtonElement).offsetWidth > 0) {
      const btn = activeBtn as HTMLButtonElement;
      indicator.style.width = `${btn.offsetWidth}px`;
      indicator.style.transform = `translateX(${btn.offsetLeft}px)`;
      indicator.classList.add("is-ready");
    }
    const meBtn = document.getElementById("global-me-mode");
    if (meBtn) {
      meBtn.classList.toggle("is-active", Boolean(calPrefs.meMode));
      meBtn.setAttribute("aria-pressed", calPrefs.meMode ? "true" : "false");
    }
    document.querySelectorAll<HTMLButtonElement>("[data-cal-color]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.calColor === calPrefs.colorBy);
    });
    document.querySelectorAll<HTMLButtonElement>("[data-cal-timefmt]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.calTimefmt === calPrefs.timeFmt);
    });
    const wknds = document.getElementById("cal-opt-weekends") as HTMLInputElement | null;
    if (wknds) wknds.checked = Boolean(calPrefs.showWeekends);
    const wknums = document.getElementById("cal-opt-weeknums") as HTMLInputElement | null;
    if (wknums) wknums.checked = Boolean(calPrefs.showWeekNums);
    const subs = document.getElementById("cal-opt-subtasks") as HTMLInputElement | null;
    if (subs) subs.checked = Boolean(calPrefs.showSubtasks);
    const stime = document.getElementById("cal-opt-show-time") as HTMLInputElement | null;
    if (stime) stime.checked = Boolean(calPrefs.showTime);
    const sassign = document.getElementById("cal-opt-show-assignees") as HTMLInputElement | null;
    if (sassign) sassign.checked = Boolean(calPrefs.showAssignees);

    const sd = document.getElementById("cal-side-drawer");
    const sdBtn = document.getElementById("cal-drawer-toggle");
    if (sd) {
      sd.classList.toggle("is-open", Boolean(calPrefs.drawerOpen));
      sd.setAttribute("aria-hidden", calPrefs.drawerOpen ? "false" : "true");
    }
    if (sdBtn) {
      sdBtn.classList.toggle("is-active", Boolean(calPrefs.drawerOpen));
      sdBtn.setAttribute("aria-expanded", calPrefs.drawerOpen ? "true" : "false");
    }
    let activeSdTab: HTMLButtonElement | null = null;
    document.querySelectorAll<HTMLButtonElement>("[data-cal-drawer-tab]").forEach((b) => {
      const act = b.dataset.calDrawerTab === calPrefs.drawerTab;
      b.classList.toggle("is-active", act);
      b.setAttribute("aria-selected", act ? "true" : "false");
      if (act) activeSdTab = b;
    });
    const sdIndicator = document.querySelector<HTMLElement>(".cal-sd-indicator");
    if (sdIndicator && activeSdTab && (activeSdTab as HTMLButtonElement).offsetWidth > 0) {
      const tabBtn = activeSdTab as HTMLButtonElement;
      sdIndicator.style.width = `${tabBtn.offsetWidth}px`;
      sdIndicator.style.transform = `translateX(${tabBtn.offsetLeft}px)`;
      sdIndicator.classList.add("is-ready");
    }
  };
  syncCalControlsUi();

  const animateCalTransition = (dir: "next" | "prev" | "fade") => {
    const cls = dir === "next" ? "cal-anim-next" : dir === "prev" ? "cal-anim-prev" : "cal-anim-fade";
    [calLabel, calGrid].forEach((el) => {
      if (!el) return;
      el.classList.remove("cal-anim-next", "cal-anim-prev", "cal-anim-fade");
      void el.offsetWidth;
      el.classList.add(cls);
    });
  };

  const shiftCalPeriod = (dir: -1 | 1) => {
    if (calPrefs.period === "day") calDate = addDays(calDate, dir);
    else if (calPrefs.period === "4days") calDate = addDays(calDate, dir * 4);
    else if (calPrefs.period === "week") calDate = addDays(calDate, dir * 7);
    else calDate = new Date(calDate.getFullYear(), calDate.getMonth() + dir, 1);
    writeUi({ [calKey]: calDate.toISOString() });
    renderCalendar();
    animateCalTransition(dir > 0 ? "next" : "prev");
  };

  document.getElementById("cal-today")?.addEventListener("click", () => {
    calDate = new Date();
    writeUi({ [calKey]: calDate.toISOString() });
    renderCalendar();
    animateCalTransition("fade");
  });
  document.getElementById("cal-prev")?.addEventListener("click", () => shiftCalPeriod(-1));
  document.getElementById("cal-next")?.addEventListener("click", () => shiftCalPeriod(1));

  document.querySelectorAll<HTMLButtonElement>(".cal-period-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = btn.dataset.calPeriod as "day" | "4days" | "week" | "month" | undefined;
      if (!p || p === calPrefs.period) return;
      saveCalPrefs({ period: p });
      syncCalControlsUi();
      renderCalendar();
      animateCalTransition("fade");
    });
  });

  document.getElementById("cal-search")?.addEventListener("input", (e) => {
    calSearchQuery = (e.target as HTMLInputElement).value || "";
    renderCalendar();
  });

  let meModeTimer: number | null = null;
  document.getElementById("global-me-mode")?.addEventListener("click", () => {
    if (meModeTimer) {
      window.clearTimeout(meModeTimer);
      meModeTimer = null;
    }
    const nextMeMode = !calPrefs.meMode;
    saveCalPrefs({ meMode: nextMeMode });
    syncCalControlsUi();

    if (currentView !== "calendar" && currentView !== "list" && currentView !== "kanban") {
      renderActiveView();
      return;
    }

    const isMineById = (tid: number) => {
      const t = allTickets.find((x) => Number(x.id) === tid);
      return t ? isTicketMine(t) : false;
    };

    const isCal = currentView === "calendar";
    const isList = currentView === "list";
    const itemSelector = isCal
      ? "#view-calendar .cal-ticket-pill[data-ticket-id], #view-calendar .cal-sd-card[data-ticket-id]"
      : isList
        ? "#view-list .l-row[data-ticket-id]"
        : "#view-kanban .k-card[data-ticket-id]";
    const getItemKey = (el: HTMLElement) =>
      isCal
        ? `${el.classList.contains("cal-sd-card") ? "sd" : "cal"}:${el.getAttribute("data-ticket-id")}`
        : `${currentView}:${el.getAttribute("data-ticket-id")}`;
    const renderCurrent = () => {
      if (isCal) renderCalendar();
      else if (isList) renderList();
      else {
        kanbanBoard?.classList.add("is-no-stagger");
        renderKanban();
      }
    };

    const captureRects = () => {
      const map = new Map<string, DOMRect>();
      document.querySelectorAll<HTMLElement>(itemSelector).forEach((el) => {
        map.set(getItemKey(el), el.getBoundingClientRect());
      });
      return map;
    };

    const playFlip = (oldRects: Map<string, DOMRect>) => {
      const moved: Array<{ el: HTMLElement; targetWidth: string }> = [];
      document.querySelectorAll<HTMLElement>(itemSelector).forEach((el) => {
        const prev = oldRects.get(getItemKey(el));
        if (!prev) return;
        const cur = el.getBoundingClientRect();
        const dx = prev.left - cur.left;
        const dy = prev.top - cur.top;
        const dw = Math.abs(prev.width - cur.width);
        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5 || dw > 0.5) {
          el.style.transition = "none";
          el.style.transform = `translate(${dx}px, ${dy}px)`;
          if (dw > 0.5) {
            el.style.width = `${prev.width}px`;
          }
          moved.push({ el, targetWidth: dw > 0.5 ? `${cur.width}px` : "" });
        }
      });
      if (moved.length > 0) {
        const flipCols =
          currentView === "kanban"
            ? Array.from(kanbanBoard?.querySelectorAll<HTMLElement>(".k-col-cards") || [])
            : [];
        flipCols.forEach((c) => c.classList.add("is-flipping"));
        requestAnimationFrame(() => {
          moved.forEach(({ el, targetWidth }) => {
            void el.offsetHeight;
            el.style.transition =
              "transform 200ms cubic-bezier(0.22, 1, 0.36, 1), width 200ms cubic-bezier(0.22, 1, 0.36, 1)";
            el.style.transform = "translate(0, 0)";
            if (targetWidth) {
              el.style.width = targetWidth;
            }
          });
          window.setTimeout(() => {
            flipCols.forEach((c) => c.classList.remove("is-flipping"));
            moved.forEach(({ el, targetWidth }) => {
              if (targetWidth) el.style.width = "";
            });
          }, 220);
        });
      }
    };

    if (nextMeMode) {
      // Phase 1: Fade out non-user tasks and column scrollbars in place (no layout shift yet)
      let hasExiting = false;
      document.querySelectorAll<HTMLElement>(itemSelector).forEach((el) => {
        const tid = Number(el.getAttribute("data-ticket-id"));
        if (!isMineById(tid)) {
          el.classList.add("is-cal-exiting");
          hasExiting = true;
        }
      });
      if (currentView === "kanban") {
        kanbanBoard?.querySelectorAll<HTMLElement>(".k-col-cards").forEach((col) => {
          if (col.scrollHeight > col.clientHeight + 2) {
            col.classList.add("is-sb-fading");
          }
        });
      }
      if (hasExiting) {
        // Phase 2: After cards & scrollbar fade completely to 0, re-render and FLIP-rearrange
        meModeTimer = window.setTimeout(() => {
          meModeTimer = null;
          const oldRects = captureRects();
          renderCurrent();
          playFlip(oldRects);
        }, 180);
        return;
      }
      renderCurrent();
    } else {
      // Phase 1: Re-render with new tasks hidden, FLIP existing tasks into new positions first
      const oldRects = captureRects();
      renderCurrent();
      if (currentView === "kanban") {
        const sbCols = Array.from(kanbanBoard?.querySelectorAll<HTMLElement>(".k-col-cards") || []);
        sbCols.forEach((col) => col.classList.add("is-sb-fading"));
        requestAnimationFrame(() => {
          sbCols.forEach((col) => {
            void col.offsetHeight;
            col.classList.remove("is-sb-fading");
          });
        });
      }
      const enteringEls: HTMLElement[] = [];
      document.querySelectorAll<HTMLElement>(itemSelector).forEach((el) => {
        if (!oldRects.has(getItemKey(el))) {
          el.classList.add("is-cal-hidden-init");
          enteringEls.push(el);
        }
      });
      playFlip(oldRects);

      // Phase 2: After existing tasks settle, fade in newly appearing tasks
      if (enteringEls.length > 0) {
        meModeTimer = window.setTimeout(() => {
          meModeTimer = null;
          enteringEls.forEach((el) => {
            el.classList.remove("is-cal-hidden-init");
            el.classList.add("is-cal-entering");
          });
        }, 175);
      }
    }
  });

  const calCustBtn = document.getElementById("cal-customize-btn");
  const calCustPop = document.getElementById("cal-customize-popover");
  calCustBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!calCustPop) return;
    const nextHidden = !calCustPop.hidden;
    calCustPop.hidden = nextHidden;
    calCustBtn.setAttribute("aria-expanded", nextHidden ? "false" : "true");
  });

  document.querySelectorAll<HTMLButtonElement>("[data-cal-color]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const c = btn.dataset.calColor as "status" | "brand" | "priority" | undefined;
      if (!c) return;
      saveCalPrefs({ colorBy: c });
      syncCalControlsUi();
      renderCalendar();
    });
  });

  document.querySelectorAll<HTMLButtonElement>("[data-cal-timefmt]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const fmt = btn.dataset.calTimefmt as "12h" | "24h" | undefined;
      if (!fmt) return;
      saveCalPrefs({ timeFmt: fmt });
      syncCalControlsUi();
      renderCalendar();
    });
  });

  const bindCalSwitch = (id: string, key: keyof typeof defaultCalPrefs) => {
    document.getElementById(id)?.addEventListener("change", (e) => {
      saveCalPrefs({ [key]: (e.target as HTMLInputElement).checked } as any);
      renderCalendar();
    });
  };
  bindCalSwitch("cal-opt-weekends", "showWeekends");
  bindCalSwitch("cal-opt-weeknums", "showWeekNums");
  bindCalSwitch("cal-opt-subtasks", "showSubtasks");
  bindCalSwitch("cal-opt-show-time", "showTime");
  bindCalSwitch("cal-opt-show-assignees", "showAssignees");

  document.getElementById("cal-drawer-toggle")?.addEventListener("click", () => {
    saveCalPrefs({ drawerOpen: !calPrefs.drawerOpen });
    syncCalControlsUi();
  });
  document.getElementById("cal-sd-close")?.addEventListener("click", () => {
    saveCalPrefs({ drawerOpen: false });
    syncCalControlsUi();
  });
  document.querySelectorAll<HTMLButtonElement>("[data-cal-drawer-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.calDrawerTab as "unscheduled" | "overdue" | undefined;
      if (!tab || tab === calPrefs.drawerTab) return;
      saveCalPrefs({ drawerTab: tab });
      syncCalControlsUi();
      renderCalendar();
      const sdList = document.getElementById("cal-sd-list");
      if (sdList) {
        sdList.classList.remove("cal-anim-fade");
        void sdList.offsetWidth;
        sdList.classList.add("cal-anim-fade");
      }
    });
  });

  // List view toolbar controls
  function syncListControlsUi() {
    const groupBtns = document.querySelectorAll<HTMLButtonElement>("[data-list-group]");
    groupBtns.forEach((b) => {
      const active = b.dataset.listGroup === listPrefs.groupBy;
      b.classList.toggle("is-active", active);
    });
    const ind = document.querySelector<HTMLElement>(".l-group-indicator");
    const activeBtn = document.querySelector<HTMLButtonElement>("[data-list-group].is-active");
    if (ind && activeBtn && activeBtn.offsetWidth > 0) {
      ind.style.width = `${activeBtn.offsetWidth}px`;
      ind.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
      ind.classList.add("is-ready");
    }
    const showClosedBtn = document.getElementById("list-show-closed");
    if (showClosedBtn) {
      showClosedBtn.classList.toggle("is-active", listPrefs.showClosed);
      showClosedBtn.setAttribute("aria-pressed", String(listPrefs.showClosed));
    }
  }
  syncListControlsUi();

  document.querySelectorAll<HTMLButtonElement>("[data-list-group]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const g = btn.dataset.listGroup as "status" | "priority" | "assignee" | "brand" | undefined;
      if (!g || g === listPrefs.groupBy) return;
      saveListPrefs({ groupBy: g });
      syncListControlsUi();
      renderList();
    });
  });

  const listSearchEl = document.getElementById("list-search") as HTMLInputElement | null;
  listSearchEl?.addEventListener("input", () => {
    listSearchQuery = listSearchEl.value.trim();
    renderList();
  });

  document.getElementById("list-show-closed")?.addEventListener("click", () => {
    saveListPrefs({ showClosed: !listPrefs.showClosed });
    syncListControlsUi();
    renderList();
  });

  // Calendar Drag-and-Drop rescheduling
  let calDraggedTicketId: number | null = null;
  const viewCalPanel = document.getElementById("view-calendar");
  viewCalPanel?.addEventListener("dragstart", (e) => {
    if (!canEdit) return;
    const item = (e.target as Element | null)?.closest?.("[data-ticket-id]");
    if (!item) return;
    const tid = Number(item.getAttribute("data-ticket-id"));
    if (!tid) return;
    calDraggedTicketId = tid;
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", String(tid));
    }
  });
  viewCalPanel?.addEventListener("dragend", () => {
    calDraggedTicketId = null;
    calGrid?.querySelectorAll(".cal-cell.is-drag-over").forEach((c) => c.classList.remove("is-drag-over"));
  });
  calGrid?.addEventListener("dragover", (e) => {
    if (!canEdit || !calDraggedTicketId) return;
    const cell = (e.target as Element | null)?.closest?.(".cal-cell[data-cal-date]");
    if (!cell) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
    calGrid.querySelectorAll(".cal-cell.is-drag-over").forEach((c) => {
      if (c !== cell) c.classList.remove("is-drag-over");
    });
    cell.classList.add("is-drag-over");
  });
  calGrid?.addEventListener("dragleave", (e) => {
    const cell = (e.target as Element | null)?.closest?.(".cal-cell[data-cal-date]");
    if (cell && !cell.contains(e.relatedTarget as Node)) {
      cell.classList.remove("is-drag-over");
    }
  });
  calGrid?.addEventListener("drop", async (e) => {
    if (!canEdit) return;
    const cell = (e.target as Element | null)?.closest?.(".cal-cell[data-cal-date]");
    if (!cell) return;
    e.preventDefault();
    cell.classList.remove("is-drag-over");
    const targetIso = cell.getAttribute("data-cal-date");
    const tid = calDraggedTicketId || Number(e.dataTransfer?.getData("text/plain") || 0);
    calDraggedTicketId = null;
    if (!targetIso || !tid) return;

    const ticket = allTickets.find((t) => Number(t.id) === tid);
    if (!ticket) return;

    const oldStart = ticket.start_date ? String(ticket.start_date).slice(0, 10) : "";
    const oldDue = ticket.due_date ? String(ticket.due_date).slice(0, 10) : "";
    let newStart: string | null = oldStart ? targetIso : null;
    let newDue: string | null = targetIso;
    if (oldStart && oldDue) {
      const spanDays = Math.max(
        0,
        Math.round((parseIsoDate(oldDue).getTime() - parseIsoDate(oldStart).getTime()) / 86400000)
      );
      newStart = targetIso;
      newDue = toIsoDate(addDays(parseIsoDate(targetIso), spanDays));
    }

    ticket.start_date = newStart;
    ticket.due_date = newDue;
    renderCalendar();

    await fetch(`/api/app/tickets/${tid}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ startDate: newStart, dueDate: newDue }),
    });
  });

  // Inline status picker for Calendar pills
  let activeCalStatusMenu: HTMLElement | null = null;
  const closeCalStatusMenu = () => {
    activeCalStatusMenu?.remove();
    activeCalStatusMenu = null;
  };

  // Delegated click for cards, list rows, calendar pills, quick-create, and inline status dot
  document.addEventListener(
    "click",
    (e) => {
      const target = e.target as Element | null;
      if (!target) return;

      if (calCustPop && !calCustPop.hidden && !target.closest(".cal-customize-wrap")) {
        calCustPop.hidden = true;
        calCustBtn?.setAttribute("aria-expanded", "false");
      }
      if (activeCalStatusMenu && !target.closest(".cal-status-menu") && !target.closest("[data-cal-status-ticket]")) {
        closeCalStatusMenu();
      }

      const quickBtn = target.closest?.("[data-cal-quick-date]");
      if (quickBtn) {
        e.stopPropagation();
        const iso = quickBtn.getAttribute("data-cal-quick-date") || "";
        openNewTicketDock({ startDate: iso, dueDate: iso });
        return;
      }

      const dotBtn = target.closest?.("[data-cal-status-ticket]");
      if (dotBtn && canEdit) {
        e.stopPropagation();
        const tid = Number(dotBtn.getAttribute("data-cal-status-ticket"));
        const ticket = allTickets.find((t) => Number(t.id) === tid);
        if (!ticket) return;
        closeCalStatusMenu();

        const brandStatuses = statuses.filter((s) => Number(s.client_id) === Number(ticket.client_id));
        const opts = brandStatuses.length ? brandStatuses : statuses.filter((s) => s.client_id == null);
        if (!opts.length) return;

        const rect = dotBtn.getBoundingClientRect();
        const menu = document.createElement("div");
        menu.className = "cal-status-menu";
        menu.style.top = `${Math.min(window.innerHeight - 240, rect.bottom + 6)}px`;
        menu.style.left = `${Math.min(window.innerWidth - 190, rect.left)}px`;
        menu.innerHTML = opts
          .map(
            (s) => `
            <button type="button" class="cal-status-opt ${Number(s.id) === Number(ticket.status_id) ? "is-current" : ""}" data-status-pick="${s.id}">
              <span class="cal-status-dot" style="background:${s.color || "#48C8FF"}"></span>
              <span>${escapeHtml(s.name)}</span>
            </button>
          `
          )
          .join("");
        menu.addEventListener("click", async (ev) => {
          const optBtn = (ev.target as Element | null)?.closest?.("[data-status-pick]");
          if (!optBtn) return;
          const nextStatusId = Number(optBtn.getAttribute("data-status-pick"));
          const nextSt = statusById.get(nextStatusId);
          closeCalStatusMenu();
          if (!nextSt) return;
          ticket.status_id = nextStatusId;
          ticket.status_name = nextSt.name;
          ticket.status_color = nextSt.color;
          ticket.status_slug = nextSt.slug;
          renderActiveView();
          await fetch(`/api/app/tickets/${tid}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ statusId: nextStatusId }),
          });
        });
        document.body.appendChild(menu);
        activeCalStatusMenu = menu;
        return;
      }

      const subToggle = target.closest?.("[data-list-sub-toggle]");
      if (subToggle) {
        e.stopPropagation();
        const tid = Number(subToggle.getAttribute("data-list-sub-toggle"));
        if (tid) {
          const nextOpen = !expandedListSubs.has(tid);
          if (nextOpen) expandedListSubs.add(tid);
          else expandedListSubs.delete(tid);
          subToggle.classList.toggle("is-open", nextOpen);
          subToggle.setAttribute("title", nextOpen ? "Collapse subtasks" : "Expand subtasks");
          const wrap = listBoard?.querySelector(`[data-list-sub-wrap="${tid}"]`);
          wrap?.classList.toggle("is-open", nextOpen);
        }
        return;
      }

      const groupToggle = target.closest?.("[data-list-group-toggle]");
      if (groupToggle) {
        const key = groupToggle.getAttribute("data-list-group-toggle") || "";
        const groupEl = groupToggle.closest(".l-group");
        const isEmpty = groupEl?.getAttribute("data-list-empty") === "1";
        if (key && groupEl) {
          let nextCollapsed = false;
          if (isEmpty) {
            const nextExpanded = !expandedEmptyListGroups.has(key);
            if (nextExpanded) expandedEmptyListGroups.add(key);
            else expandedEmptyListGroups.delete(key);
            nextCollapsed = !nextExpanded;
          } else {
            nextCollapsed = !collapsedListGroups.has(key);
            if (nextCollapsed) collapsedListGroups.add(key);
            else collapsedListGroups.delete(key);
          }
          groupEl.classList.toggle("is-collapsed", nextCollapsed);
        }
        return;
      }

      const sortBtn = target.closest?.("[data-list-sort]");
      if (sortBtn) {
        const col = sortBtn.getAttribute("data-list-sort") as "title" | "priority" | "assignee" | "due" | null;
        if (col) {
          if (listPrefs.sortBy === col) {
            if (listPrefs.sortDir === "asc") saveListPrefs({ sortDir: "desc" });
            else saveListPrefs({ sortBy: "position", sortDir: "asc" });
          } else {
            saveListPrefs({ sortBy: col, sortDir: "asc" });
          }
          renderList();
        }
        return;
      }

      const listAddBtn = target.closest?.("[data-list-add-status]");
      if (listAddBtn && canCreate) {
        e.stopPropagation();
        const statusId = Number(listAddBtn.getAttribute("data-list-add-status"));
        if (statusId) openNewTicketDock({ statusId });
        return;
      }

      const prioBtn = target.closest?.("[data-list-prio-ticket]");
      if (prioBtn && canEdit) {
        e.stopPropagation();
        const tid = Number(prioBtn.getAttribute("data-list-prio-ticket"));
        const ticket = allTickets.find((t) => Number(t.id) === tid);
        if (!ticket) return;
        closeCalStatusMenu();

        const rect = prioBtn.getBoundingClientRect();
        const menu = document.createElement("div");
        menu.className = "cal-status-menu";
        menu.style.top = `${Math.min(window.innerHeight - 180, rect.bottom + 6)}px`;
        menu.style.left = `${Math.min(window.innerWidth - 170, rect.left)}px`;
        const prioOpts: Array<{ key: "urgent" | "high" | "medium" | "low"; label: string; color: string }> = [
          { key: "urgent", label: "Urgent", color: "#ef4444" },
          { key: "high", label: "High", color: "#f97316" },
          { key: "medium", label: "Medium", color: "#eab308" },
          { key: "low", label: "Low", color: "#64748b" },
        ];
        menu.innerHTML = prioOpts
          .map(
            (p) => `
            <button type="button" class="cal-status-opt ${String(ticket.priority || "medium").toLowerCase() === p.key ? "is-current" : ""}" data-prio-pick="${p.key}">
              <span class="cal-status-dot" style="background:${p.color}"></span>
              <span>${p.label}</span>
            </button>
          `
          )
          .join("");
        menu.addEventListener("click", async (ev) => {
          const optBtn = (ev.target as Element | null)?.closest?.("[data-prio-pick]");
          if (!optBtn) return;
          const nextPrio = optBtn.getAttribute("data-prio-pick") as "urgent" | "high" | "medium" | "low";
          closeCalStatusMenu();
          if (!nextPrio) return;
          ticket.priority = nextPrio;
          renderActiveView();
          await fetch(`/api/app/tickets/${tid}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ priority: nextPrio }),
          });
        });
        document.body.appendChild(menu);
        activeCalStatusMenu = menu;
        return;
      }

      const dueBtn = target.closest?.("[data-list-due-ticket]");
      if (dueBtn && canEdit) {
        e.stopPropagation();
        const tid = Number(dueBtn.getAttribute("data-list-due-ticket"));
        const ticket = allTickets.find((t) => Number(t.id) === tid);
        if (!ticket) return;
        closeCalStatusMenu();

        const rect = dueBtn.getBoundingClientRect();
        const menu = document.createElement("div");
        menu.className = "cal-status-menu";
        menu.style.padding = "8px";
        menu.style.top = `${Math.min(window.innerHeight - 100, rect.bottom + 6)}px`;
        menu.style.left = `${Math.min(window.innerWidth - 190, rect.left)}px`;
        const curDate = ticket.due_date ? String(ticket.due_date).slice(0, 10) : "";
        menu.innerHTML = `
          <div style="display:flex;align-items:center;gap:6px;">
            <input type="date" class="l-inline-date-input" value="${escapeHtml(curDate)}" style="background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.14);border-radius:6px;color:#fff;padding:4px 6px;font-size:12px;" />
            <button type="button" class="cal-status-opt" data-due-clear="1" style="width:auto;padding:4px 8px;">Clear</button>
          </div>
        `;
        const input = menu.querySelector<HTMLInputElement>(".l-inline-date-input");
        const applyDue = async (val: string | null) => {
          closeCalStatusMenu();
          ticket.due_date = val;
          renderActiveView();
          await fetch(`/api/app/tickets/${tid}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ dueDate: val }),
          });
        };
        input?.addEventListener("change", () => applyDue(input.value || null));
        menu.querySelector("[data-due-clear]")?.addEventListener("click", () => applyDue(null));
        document.body.appendChild(menu);
        activeCalStatusMenu = menu;
        input?.focus();
        return;
      }

      const trigger = target.closest?.("[data-ticket-id]");
      if (!trigger) return;
      if (!trigger.closest("#view-kanban, #view-list, #view-calendar")) return;
      const tid = Number(trigger.getAttribute("data-ticket-id"));
      if (tid) openDrawer(tid);
    },
    { signal }
  );

  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && activeCalStatusMenu) {
        closeCalStatusMenu();
      }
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
        target.closest(".cal-sd-card") ||
        target.closest(".cal-status-menu") ||
        target.closest(".cal-quick-add") ||
        target.closest(".l-group-add") ||
        target.closest("#btn-new-ticket") ||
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
    openNewTicketDock();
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

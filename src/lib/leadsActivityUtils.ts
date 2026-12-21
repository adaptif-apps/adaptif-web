export interface ActivityLogEntry {
  id: string;
  channel: string;
  subject?: string;
  body?: string;
  status?: string;
  authorName?: string;
  createdAt: string;
}

export interface RenderActivityParams {
  logs: ActivityLogEntry[];
  activeFilter: string;
  query: string;
  statusLabels: Record<string, string>;
  listEl: HTMLElement | null;
  countEl: HTMLElement | null;
  filtersWrap: HTMLElement | null;
  clearBtn: HTMLElement | null;
}

const esc = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Returns true if raw HTML or plain text contains non-whitespace visible content.
 */
export function hasRichTextContent(raw: unknown): boolean {
  const plain = String(raw ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .trim();
  return plain.length > 0;
}

function stripHtmlForSearch(raw: unknown): string {
  return String(raw ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatActivityBodyHtml(raw: unknown): string {
  const str = String(raw ?? "");
  const rt = typeof window !== "undefined" ? (window as any).AdaptifRichText : null;
  if (rt && typeof rt.sanitize === "function") {
    return rt.sanitize(str);
  }
  return esc(str).replace(/\n/g, "<br>");
}

const chLabel = (ch: string) =>
  ch === "whatsapp"
    ? "WhatsApp"
    : ch === "sms"
    ? "SMS"
    : ch === "status"
    ? "Pipeline"
    : ch === "call"
    ? "Call Log"
    : ch === "note"
    ? "Note"
    : "Email";

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

/**
 * Renders the filtered and grouped lead activity timeline inside the drawer.
 */
export function renderActivityHistory({
  logs,
  activeFilter,
  query,
  statusLabels,
  listEl,
  countEl,
  filtersWrap,
  clearBtn,
}: RenderActivityParams): void {
  if (!listEl) return;
  if (filtersWrap) {
    filtersWrap.classList.toggle("is-empty", logs.length === 0);
  }
  const q = (query || "").trim().toLowerCase();
  if (clearBtn) {
    clearBtn.hidden = !q;
  }
  const filtered = logs.filter((log) => {
    if (activeFilter === "note") {
      if (log.channel !== "note" && log.channel !== "call") return false;
    } else if (activeFilter !== "all" && log.channel !== activeFilter) {
      return false;
    }
    if (!q) return true;
    const hay = `${log.channel} ${log.subject || ""} ${stripHtmlForSearch(log.body || "")} ${log.status || ""}`.toLowerCase();
    return hay.includes(q);
  });

  if (countEl) {
    countEl.textContent = logs.length > 0 ? `${filtered.length} of ${logs.length} events` : "";
  }

  if (filtered.length === 0) {
    const isFilteredEmpty = logs.length > 0;
    const msg = isFilteredEmpty
      ? "No activity matches your filter."
      : "No outreach activity logged yet.";
    const resetBtn = isFilteredEmpty
      ? `<button type="button" class="cms-btn drawer-activity-reset-btn" data-activity-reset style="white-space: nowrap;">Show all activity</button>`
      : "";
    listEl.innerHTML = `<div class="drawer-activity-empty-card">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <polyline points="12 7 12 12 15 14" />
      </svg>
      <p class="drawer-activity-empty">${msg}</p>
      ${resetBtn}
    </div>`;
    return;
  }

  const groups: Array<{
    groupKey: string;
    log: ActivityLogEntry;
    summary: string;
    items: Array<{ log: ActivityLogEntry; summary: string }>;
  }> = [];

  for (const log of filtered) {
    const summary =
      log.channel === "status"
        ? `Marked as ${statusLabels[log.body || ""] || log.body || log.status || ""}`
        : log.subject || log.body || "Sent message";
    const groupKey = `${log.channel}::${summary}`;
    const prev = groups[groups.length - 1];
    if (prev && prev.groupKey === groupKey) {
      prev.items.push({ log, summary });
    } else {
      groups.push({ groupKey, log, summary, items: [{ log, summary }] });
    }
  }

  const chevronSvg = `<svg class="lead-act-group-chevron" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`;

  listEl.innerHTML = groups
    .map((grp) => {
      const { log, summary, items } = grp;
      const count = items.length;
      const dt = fmtTime(log.createdAt);

      if (log.channel === "status") {
        const subItemsHtml =
          count > 1
            ? `<div class="lead-act-group-drawer">
                <div class="lead-act-group-drawer-inner">
                  <div class="lead-act-group-list">
                    ${items
                      .map(
                        (sub) => `<div class="lead-act-group-item">
                          <span>${esc(sub.summary)}</span>
                          <time class="lead-act-time">${esc(fmtTime(sub.log.createdAt))}</time>
                        </div>`
                      )
                      .join("")}
                  </div>
                </div>
              </div>`
            : "";

        return `<div class="lead-act-event ${count > 1 ? "is-group" : ""}">
          <span class="lead-act-dot" aria-hidden="true"></span>
          <div class="lead-act-event-body">
            ${
              count > 1
                ? `<button type="button" class="lead-act-group-toggle" aria-expanded="false">
                    <strong>Pipeline</strong> ${esc(summary)}
                    <span class="lead-act-repeat">×${count} ${chevronSvg}</span>
                  </button>`
                : `<span><strong>Pipeline</strong> ${esc(summary)}</span>`
            }
            <time class="lead-act-time">${esc(dt)}</time>
            ${subItemsHtml}
          </div>
        </div>`;
      }

      const snippet =
        log.subject && log.body
          ? `<p class="lead-act-snippet">${esc(log.body.slice(0, 140))}${log.body.length > 140 ? "..." : ""}</p>`
          : "";
      const reuseBtn =
        log.body && log.channel !== "note" && log.channel !== "call"
          ? `<button type="button" class="drawer-activity-reuse-btn" data-reuse-log-id="${esc(log.id)}">Reuse</button>`
          : "";
      const tagClass =
        log.channel === "call"
          ? "adaptif-tag--green"
          : log.channel === "note"
          ? "adaptif-tag--muted"
          : "adaptif-tag--cyan";
      const repeatToggle =
        count > 1
          ? `<button type="button" class="lead-act-group-toggle" aria-expanded="false"><span class="lead-act-repeat">×${count} ${chevronSvg}</span></button>`
          : "";
      const isRichNote = log.channel === "note" || log.channel === "call";
      const noteActionBtns = isRichNote && count === 1
        ? `<span class="lead-act-note-actions">
            <button type="button" class="lead-act-icon-btn" data-edit-note-id="${esc(log.id)}" aria-label="Edit note" title="Edit note">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
            </button>
            <button type="button" class="lead-act-icon-btn lead-act-icon-btn--danger" data-delete-note-id="${esc(log.id)}" aria-label="Delete note" title="Delete note">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
              </svg>
            </button>
          </span>`
        : "";
      const renderSummaryHtml = (text: string) =>
        isRichNote ? formatActivityBodyHtml(text) : esc(text);
      const subMsgsHtml =
        count > 1
          ? `<div class="lead-act-group-drawer">
              <div class="lead-act-group-drawer-inner">
                <div class="lead-act-group-list">
                  ${items
                    .map(
                      (sub) => `<div class="lead-act-group-item">
                        <span class="${isRichNote ? "rt-view" : ""}">${renderSummaryHtml(sub.summary)}</span>
                        <time class="lead-act-time">${esc(fmtTime(sub.log.createdAt))}</time>
                      </div>`
                    )
                    .join("")}
                </div>
              </div>
            </div>`
          : "";

      return `<div class="lead-act-comment ${count > 1 ? "is-group" : ""}" data-log-id="${esc(log.id)}">
        <div class="lead-act-comment-head">
          <div class="lead-act-comment-left">
            <span class="adaptif-tag ${tagClass}">${chLabel(log.channel)}</span>
            ${repeatToggle}
          </div>
          <div class="lead-act-comment-meta">
            ${reuseBtn}
            ${noteActionBtns}
            ${log.authorName ? `<span class="lead-act-author">${esc(log.authorName)}</span>` : ""}
            <time class="lead-act-time">${esc(dt)}</time>
          </div>
        </div>
        <div class="lead-act-comment-body${isRichNote ? " rt-view" : ""}">${renderSummaryHtml(summary)}</div>
        ${snippet}
        ${subMsgsHtml}
      </div>`;
    })
    .join("");
}

/**
 * Posts a new internal note or call log for a lead and returns the created entry.
 */
export async function submitLeadActivityNote(
  leadId: string,
  noteType: "note" | "call",
  body: string
): Promise<ActivityLogEntry | null> {
  const res = await fetch("/api/leads/outreach", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "note", leadId, noteType, body }),
  });
  const data = await res.json();
  return data?.ok && data?.log ? (data.log as ActivityLogEntry) : null;
}

export interface ActivityControllerParams {
  getActiveLead: () => { id: string } | null;
  getLogs: () => ActivityLogEntry[];
  setLogs: (next: ActivityLogEntry[]) => void;
  getActiveFilter: () => string;
  setActiveFilter: (next: string) => void;
  renderList: () => void;
  setAnimatedDropdownState: (
    menu: Element | null,
    dd: Element | null,
    trigger: Element | null,
    open: boolean
  ) => void;
  bindDropdownKeyboard: (opts: {
    trigger: Element | null;
    menu: Element | null;
    isOpen: () => boolean;
    toggleOpen: (open: boolean) => void;
  }) => void;
  panelEl: Element | null;
}

const FILTER_LABELS: Record<string, string> = {
  all: "All",
  email: "Email",
  whatsapp: "WhatsApp",
  sms: "SMS",
  note: "Notes",
  status: "Pipeline",
};

/**
 * Initializes Activity History search, Escape clear, icon filter dropdown with dynamic tooltip,
 * rich-text note submission, Cmd/Ctrl+Enter shortcut, and inline Saved feedback.
 */
export function initActivityHistoryController(params: ActivityControllerParams): {
  syncFilterTooltip: () => void;
  closeFilterMenu: () => void;
} {
  const searchInput = document.getElementById("drawer-activity-search") as HTMLInputElement | null;
  const searchClear = document.getElementById("drawer-activity-search-clear");
  const filtersWrap = document.getElementById("drawer-activity-filters");
  const filterTrigger = document.getElementById("drawer-activity-filter-trigger");
  const filterMenu = document.getElementById("drawer-activity-filter-menu");
  const noteForm = document.getElementById("drawer-activity-note-form") as HTMLFormElement | null;
  const noteInput = document.getElementById("drawer-activity-note-input") as HTMLTextAreaElement | null;
  const noteTypeInput = document.getElementById("drawer-activity-note-type") as HTMLInputElement | null;
  const noteSubmit = document.getElementById("drawer-activity-note-submit") as HTMLButtonElement | null;
  const noteSaved = document.getElementById("drawer-activity-note-saved");

  let noteSavedTimer = 0;
  const flashNoteSaved = () => {
    if (!noteSaved) return;
    window.clearTimeout(noteSavedTimer);
    noteSaved.classList.add("is-visible");
    noteSavedTimer = window.setTimeout(() => {
      noteSaved.classList.remove("is-visible");
    }, 1800);
  };

  const syncFilterTooltip = () => {
    if (!filterTrigger) return;
    const active = params.getActiveFilter();
    const label = active && active !== "all"
      ? `Filter activity: ${FILTER_LABELS[active] || active}`
      : "Filter activity";
    filterTrigger.setAttribute("title", label);
    filterTrigger.setAttribute("aria-label", label);
    filterTrigger.classList.toggle("is-filtered", Boolean(active && active !== "all"));
  };

  const closeFilterMenu = () => {
    if (filterMenu?.classList.contains("is-open")) {
      params.setAnimatedDropdownState(filterMenu, filtersWrap, filterTrigger, false);
    }
  };

  const syncSubmitState = () => {
    if (!noteSubmit || !noteInput) return;
    if (noteSubmit.getAttribute("aria-busy") === "true") return;
    noteSubmit.disabled = !hasRichTextContent(noteInput.value);
  };

  const searchWrap = searchInput?.closest(".drawer-activity-search-wrap") as HTMLElement | null;
  const searchToggle = document.getElementById("drawer-activity-search-toggle");

  const setSearchExpanded = (expanded: boolean, focusInput = false) => {
    if (!searchWrap) return;
    searchWrap.classList.toggle("is-expanded", expanded);
    if (searchToggle) {
      searchToggle.setAttribute("aria-expanded", String(expanded));
    }
    if (expanded && focusInput && searchInput) {
      setTimeout(() => searchInput.focus(), 40);
    } else if (!expanded && searchInput && document.activeElement === searchInput) {
      searchInput.blur();
    }
  };

  searchToggle?.addEventListener("click", (e) => {
    e.stopPropagation();
    const isExpanded = Boolean(searchWrap?.classList.contains("is-expanded"));
    if (!isExpanded) {
      setSearchExpanded(true, true);
    } else if (!searchInput?.value) {
      setSearchExpanded(false, false);
    } else {
      searchInput.focus();
    }
  });

  searchClear?.addEventListener("click", () => {
    if (searchInput) {
      searchInput.value = "";
      searchInput.focus();
    }
    params.renderList();
  });

  searchInput?.addEventListener("input", params.renderList);
  searchInput?.addEventListener("blur", () => {
    setTimeout(() => {
      if (searchInput && !searchInput.value.trim() && document.activeElement !== searchClear) {
        setSearchExpanded(false, false);
      }
    }, 120);
  });
  searchInput?.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (searchInput.value) {
        searchInput.value = "";
        params.renderList();
      } else {
        setSearchExpanded(false, false);
        searchToggle?.focus();
      }
    }
  });

  const rt = typeof window !== "undefined" ? (window as any).AdaptifRichText : null;
  if (rt && typeof rt.initAll === "function") {
    rt.initAll(params.panelEl || document);
  }
  syncSubmitState();
  syncFilterTooltip();

  noteForm?.addEventListener("input", syncSubmitState);
  noteForm?.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      if (noteSubmit && !noteSubmit.disabled) {
        noteForm.requestSubmit();
      }
    }
  });

  noteForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const lead = params.getActiveLead();
    if (!lead || !noteInput) return;
    const body = noteInput.value.trim();
    if (!hasRichTextContent(body)) return;
    const noteType: "note" | "call" = noteTypeInput?.value === "call" ? "call" : "note";
    if (noteSubmit) {
      noteSubmit.disabled = true;
      noteSubmit.setAttribute("aria-busy", "true");
    }
    try {
      const createdLog = await submitLeadActivityNote(lead.id, noteType, body);
      if (createdLog) {
        params.setLogs([createdLog, ...params.getLogs()]);
        const winRt = (window as any).AdaptifRichText;
        if (winRt && typeof winRt.clearField === "function") {
          winRt.clearField(noteInput);
        } else {
          noteInput.value = "";
        }
        params.renderList();
        flashNoteSaved();
      }
    } catch {
      // keep input text if failed
    } finally {
      if (noteSubmit) {
        noteSubmit.removeAttribute("aria-busy");
        syncSubmitState();
      }
    }
  });

  filterTrigger?.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!filterMenu || !filtersWrap) return;
    const willOpen = !filterMenu.classList.contains("is-open");
    params.setAnimatedDropdownState(filterMenu, filtersWrap, filterTrigger, willOpen);
  });

  params.bindDropdownKeyboard({
    trigger: filterTrigger,
    menu: filterMenu,
    isOpen: () => Boolean(filterMenu?.classList.contains("is-open")),
    toggleOpen: (open) => params.setAnimatedDropdownState(filterMenu, filtersWrap, filterTrigger, open),
  });

  filterMenu?.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    const btn = target.closest("[data-activity-filter]");
    if (!btn) return;
    const nextFilter = btn.getAttribute("data-activity-filter") || "all";
    params.setActiveFilter(nextFilter);
    filterMenu.querySelectorAll("[data-activity-filter]").forEach((b) => {
      const match = b === btn;
      b.classList.toggle("is-active", match);
      b.classList.toggle("is-selected", match);
    });
    syncFilterTooltip();
    params.setAnimatedDropdownState(filterMenu, filtersWrap, filterTrigger, false);
    params.renderList();
  });

  document.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (!target.closest("#drawer-activity-filters")) {
      closeFilterMenu();
    }
  });

  const listEl = document.getElementById("drawer-activity-list");
  listEl?.addEventListener("click", async (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;

    const resetBtn = target.closest("[data-activity-reset]");
    if (resetBtn) {
      if (searchInput) searchInput.value = "";
      params.setActiveFilter("all");
      filterMenu?.querySelectorAll("[data-activity-filter]").forEach((b) => {
        const isAll = b.getAttribute("data-activity-filter") === "all";
        b.classList.toggle("is-active", isAll);
        b.classList.toggle("is-selected", isAll);
      });
      syncFilterTooltip();
      params.renderList();
      return;
    }

    const delBtn = target.closest("[data-delete-note-id]");
    if (delBtn instanceof HTMLButtonElement) {
      const logId = delBtn.getAttribute("data-delete-note-id") || "";
      const lead = params.getActiveLead();
      if (!logId || !lead) return;
      if (delBtn.dataset.confirming !== "1") {
        delBtn.dataset.confirming = "1";
        delBtn.classList.add("is-confirming");
        delBtn.setAttribute("title", "Click again to confirm delete");
        setTimeout(() => {
          if (delBtn.isConnected && delBtn.dataset.confirming === "1") {
            delBtn.dataset.confirming = "0";
            delBtn.classList.remove("is-confirming");
            delBtn.setAttribute("title", "Delete note");
          }
        }, 2800);
        return;
      }
      delBtn.disabled = true;
      try {
        const res = await fetch("/api/leads/outreach", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "note-delete", leadId: lead.id, logId }),
        });
        if (res.ok) {
          params.setLogs(params.getLogs().filter((l) => l.id !== logId));
          params.renderList();
        }
      } finally {
        if (delBtn.isConnected) delBtn.disabled = false;
      }
      return;
    }

    const editBtn = target.closest("[data-edit-note-id]");
    if (editBtn instanceof HTMLButtonElement) {
      const logId = editBtn.getAttribute("data-edit-note-id") || "";
      const log = params.getLogs().find((l) => l.id === logId);
      const card = editBtn.closest(".lead-act-comment");
      const bodyEl = card?.querySelector(".lead-act-comment-body");
      if (!log || !bodyEl || bodyEl.querySelector(".lead-act-inline-edit")) return;
      const initialHtml = formatActivityBodyHtml(log.body || "");
      bodyEl.innerHTML = `<div class="lead-act-inline-edit">
        <div class="adaptif-input lead-act-edit-input rt-editor" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Edit note">${initialHtml}</div>
        <div class="lead-act-edit-actions">
          <button type="button" class="cms-btn lead-act-edit-cancel" style="white-space: nowrap;">Cancel</button>
          <button type="button" class="cms-btn lead-act-edit-save" style="white-space: nowrap;">Save</button>
        </div>
      </div>`;
      const editorEl = bodyEl.querySelector(".lead-act-edit-input") as HTMLElement | null;
      const cancelBtn = bodyEl.querySelector(".lead-act-edit-cancel");
      const saveBtn = bodyEl.querySelector(".lead-act-edit-save") as HTMLButtonElement | null;
      editorEl?.focus();
      const submitEdit = async () => {
        const lead = params.getActiveLead();
        const rawHtml = editorEl?.innerHTML.trim() || "";
        if (!lead || !hasRichTextContent(rawHtml) || !saveBtn || saveBtn.disabled) return;
        const winRt = (window as any).AdaptifRichText;
        const cleanBody = winRt && typeof winRt.sanitize === "function" ? winRt.sanitize(rawHtml) : rawHtml;
        saveBtn.disabled = true;
        try {
          const res = await fetch("/api/leads/outreach", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "note-update", leadId: lead.id, logId, body: cleanBody }),
          });
          const data = await res.json();
          if (res.ok && data?.ok && data?.log) {
            params.setLogs(params.getLogs().map((l) => (l.id === logId ? data.log : l)));
            params.renderList();
            flashNoteSaved();
          }
        } finally {
          if (saveBtn.isConnected) saveBtn.disabled = false;
        }
      };
      editorEl?.addEventListener("keydown", (ke) => {
        if ((ke.metaKey || ke.ctrlKey) && ke.key === "Enter") {
          ke.preventDefault();
          void submitEdit();
        } else if (ke.key === "Escape") {
          ke.preventDefault();
          ke.stopPropagation();
          params.renderList();
        }
      });
      cancelBtn?.addEventListener("click", () => params.renderList());
      saveBtn?.addEventListener("click", () => void submitEdit());
    }
  });

  return { syncFilterTooltip, closeFilterMenu };
}

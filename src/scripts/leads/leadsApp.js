// Adaptif Leads client controller (CleanCut modularized from src/pages/leads.astro)
import {
  extractLeadSignals,
  buildSignalHook,
  resolveFirstName,
  fillVariables,
  getScoreSolidColor,
  applyMeterScoreBar,
  slugifyPipelineValue,
} from "./leadFormatHelpers.js";
import { initSmartCellPopover } from "./smartCellPopover.js";
import { initEmailStats } from "./emailStats.js";
import { detectDuplicateLeads, renderDuplicateBadges } from "./duplicateDetector.js";
import {
  getUnreadLeadIds,
  markAllLeadsOpened,
  markLeadOpened,
  renderUnreadDots,
} from "./recentLeads.js";
import { isGenericEmail, isPersonalEmail } from "../../lib/emailClassifier";
import {
  DEFAULT_REMOTIVE_CATEGORIES,
  DEFAULT_TARGET_ROLE_KEYWORDS,
} from "../../lib/scraper/engineDefaults";

export function initLeadsApp(bootstrap) {
  const {
    leadsData,
    initialSettings,
    initialTemplates,
    initialSignature,
    initialMailboxes,
    initialKlaviyo,
    initialClickUp,
    initialLeadLists,
  } = bootstrap;

const bootLeads = () => {
  if (window.__adaptifLeadsBooted || !window.__adaptifDropdowns) return;
  window.__adaptifLeadsBooted = true;
  const viewTabs = Array.from(document.querySelectorAll(".leads-view-tab"));
  const peopleWrap = document.getElementById("people-table-wrap");
  const companiesWrap = document.getElementById("companies-table-wrap");
  const searchInput = document.getElementById("leads-search");
  const searchClearBtn = document.getElementById("leads-search-clear");
  const {
    bindDropdownKeyboard,
    focusMenuOption,
    getMenuOptions,
    handleMenuArrowKeys,
    setAnimatedDropdownState,
    toggleDropdownAnimated,
  } = window.__adaptifDropdowns || {};
  searchClearBtn?.addEventListener("click", () => {
    if (searchInput instanceof HTMLInputElement) {
      searchInput.value = "";
      searchInput.focus();
    }
    applyFilters();
  });
  searchInput?.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || currentView !== "people") return;
    const firstRow = document.querySelector("#people-tbody .leads-row:not([hidden])");
    const leadId = firstRow?.getAttribute("data-lead-id");
    if (!leadId) return;
    const lead = leadsData.find((l) => l.id === leadId);
    if (lead && drawerBackdrop) {
      e.preventDefault();
      openLeadDrawer(lead, "sheet", "email");
    }
  });
  const minFitSelect = document.getElementById("filter-min-fit");
  const sourceSelect = document.getElementById("filter-source");
  const emailStatusSelect = document.getElementById("filter-email-status");
  const pipelineStatusSelect = document.getElementById("filter-pipeline-status");
  const coMinFitSelect = document.getElementById("filter-co-min-fit");
  const coSourceSelect = document.getElementById("filter-co-source");
  const coIndustrySelect = document.getElementById("filter-co-industry");
  const coSignalSelect = document.getElementById("filter-co-signal");
  const peopleCountLabel = document.getElementById("people-count-label");
  const companiesCountLabel = document.getElementById("companies-count-label");

  const selectAllCheckbox = document.getElementById("select-all-people");
  const rowCheckboxes = Array.from(document.querySelectorAll(".row-checkbox"));
  const bulkBar = document.getElementById("leads-bulk-bar");
  const bulkCount = document.getElementById("leads-bulk-count");

  const drawerBackdrop = document.getElementById("lead-drawer-backdrop");
  const closeDrawerBtn = document.getElementById("close-drawer-btn");

  const {
    LEADS_STORAGE_KEYS,
    loadActiveView,
    loadHiddenCols,
    loadPerPage,
    loadSessionDrawerLead,
    loadSessionPages,
    loadSessionSearch,
    loadSmartFilters,
    saveActiveView,
    saveSmartFilters,
    saveHiddenCols,
    savePerPage,
    saveSessionDrawerLead,
    saveSessionPages,
    saveSessionSearch,
  } = window.__adaptifLeadsStorage || {};
  const {
    closeModalById,
    createDeleteConfirmController,
    openModalById,
  } = window.__adaptifModals || {};
  const {
    exportLeadsArrayToCsv,
    initBulkSelection,
  } = window.__adaptifBulk || {};
  const {
    createLeadHistoryController,
  } = window.__adaptifHistory || {};
  const {
    renderActivityHistory,
    submitLeadActivityNote,
    hasRichTextContent,
    initActivityHistoryController,
  } = window.__adaptifActivity || {};
  const {
    initClickUpSyncController,
    initKlaviyoSyncController,
  } = window.__adaptifCrmSync || {};
  const {
    initLeadListsController,
  } = window.__adaptifLists || {};
  const {
    executeDeleteLeadsHelper,
  } = window.__adaptifDelete || {};
  const {
    initCsvImportController,
  } = window.__adaptifCsvImport || {};
  const {
    initScrapeAndScanController,
  } = window.__adaptifScrape || {};
  const {
    initSettingsModalController,
  } = window.__adaptifSettingsModal || {};
  const {
    initSmartFilterBar,
  } = window.__adaptifSmartFilters || {};
  const {
    canSendOutreachMessage,
    clearOutreachDraftSession,
    copyOutreachMessageText,
    discardAndStashOutreachDraft,
    hasDiscardedOutreachDraft,
    loadOutreachDraftSession,
    restoreDiscardedOutreachDraft,
    saveOutreachDraftSession,
    formatOutreachCharCounter,
    syncRecipientEmailBadge,
  } = window.__adaptifOutreach || {};

  let currentView = typeof loadActiveView === "function" ? loadActiveView() : "people";

  function saveSmartFiltersState() {
    saveSmartFilters?.({
      list: document.getElementById("filter-list-id")?.value || "all",
      reach: document.getElementById("filter-reachability")?.value || "all",
      size: document.getElementById("filter-company-size")?.value || "all",
    });
  }

  function restoreSmartFiltersState() {
    const parsed = loadSmartFilters?.();
    if (!parsed) return;
    const entries = [
      { ddId: "smart-list-dropdown", inputId: "filter-list-id", prefix: "List: ", val: parsed.list },
      { ddId: "smart-reach-dropdown", inputId: "filter-reachability", prefix: "Contact: ", val: parsed.reach },
      { ddId: "smart-size-dropdown", inputId: "filter-company-size", prefix: "Size: ", val: parsed.size },
    ];
    entries.forEach(({ ddId, inputId, prefix, val }) => {
      if (!val || val === "all") return;
      const dd = document.getElementById(ddId);
      const input = document.getElementById(inputId);
      const opt = dd?.querySelector(`.outreach-dropdown-option[data-val="${CSS.escape(String(val))}"]`);
      if (!dd || !(input instanceof HTMLInputElement) || !opt) return;
      input.value = String(val);
      const lbl = dd.querySelector(".outreach-dropdown-label");
      if (lbl) {
        const txt = (opt.textContent || "").trim();
        lbl.textContent = txt.startsWith(prefix) ? txt : `${prefix}${txt}`;
      }
      dd.querySelectorAll(".outreach-dropdown-option").forEach((o) => o.classList.toggle("is-selected", o === opt));
    });
  }

  if (currentView === "companies") {
    viewTabs.forEach((t) => {
      const active = (t.getAttribute("data-view") || "people") === currentView;
      t.classList.toggle("is-active", active);
      t.setAttribute("aria-selected", active ? "true" : "false");
    });
    if (peopleWrap) peopleWrap.hidden = true;
    if (companiesWrap) companiesWrap.hidden = false;
  }
  restoreSmartFiltersState();
  const savedSearch = typeof loadSessionSearch === "function" ? loadSessionSearch() : "";
  if (savedSearch && searchInput instanceof HTMLInputElement) {
    searchInput.value = savedSearch;
  }
  const savedPages = typeof loadSessionPages === "function" ? loadSessionPages() : { people: 1, companies: 1 };
  let peoplePage = savedPages.people || 1;
  let companiesPage = savedPages.companies || 1;
  const perPageInput = document.getElementById("people-per-page-input");
  const companiesPerPageInput = document.getElementById("companies-per-page-input");
  const PER_PAGE_STORAGE_KEY = LEADS_STORAGE_KEYS?.perPagePeople || "adaptif_leads_per_page";
  const CO_PER_PAGE_STORAGE_KEY = LEADS_STORAGE_KEYS?.perPageCompanies || "adaptif_companies_per_page";
  const savedPerPage = loadPerPage?.(PER_PAGE_STORAGE_KEY);
  if (savedPerPage && perPageInput instanceof HTMLInputElement) {
    perPageInput.value = savedPerPage;
  }
  const savedCoPerPage = loadPerPage?.(CO_PER_PAGE_STORAGE_KEY);
  if (savedCoPerPage && companiesPerPageInput instanceof HTMLInputElement) {
    companiesPerPageInput.value = savedCoPerPage;
  }

  function readCustomPerPage(inputEl) {
    if (!(inputEl instanceof HTMLInputElement)) return null;
    const raw = inputEl.value.trim();
    if (!raw) return null;
    const parsed = Math.floor(Number(raw));
    if (!Number.isFinite(parsed) || parsed < 1) return null;
    return Math.min(200, parsed);
  }

  perPageInput?.addEventListener("input", () => {
    const custom = readCustomPerPage(perPageInput);
    savePerPage?.(PER_PAGE_STORAGE_KEY, custom);
    applyFilters(true);
  });

  companiesPerPageInput?.addEventListener("input", () => {
    const custom = readCustomPerPage(companiesPerPageInput);
    savePerPage?.(CO_PER_PAGE_STORAGE_KEY, custom);
    applyFilters(true);
  });

  const MIN_ROW_H = 65;
  const MAX_ROW_H = 82;
  const IDEAL_ROW_H = 72;

  function computeSlotMetrics() {
    const isPeople = currentView === "people";
    const wrap = document.querySelector(
      isPeople ? "#people-table-wrap .leads-table-scroll" : "#companies-table-wrap .leads-table-scroll"
    );
    const thead = wrap?.querySelector(".leads-table thead");
    const wrapH = wrap?.clientHeight || 0;
    const theadH = thead?.getBoundingClientRect().height || 38;
    const availableH = wrapH > theadH ? wrapH - theadH : Math.max(240, (window.innerHeight || 900) - 420);

    let slots = Math.max(2, Math.round(availableH / IDEAL_ROW_H));
    while (slots > 2 && availableH / slots < MIN_ROW_H) {
      slots -= 1;
    }
    while (availableH / slots > MAX_ROW_H) {
      slots += 1;
    }
    let slotH = (availableH - 1) / slots;
    return { slots, slotH, availableH, wrap };
  }

  function enforceNoInternalOverflow(rows, page, countLabel, pageInfoEl, prevBtn, nextBtn, noun, slots, availableH, wrap) {
    const table = wrap?.querySelector(".leads-table");
    if (!wrap || !table) return page;
    let currentSlots = slots;
    while (currentSlots > 2 && table.getBoundingClientRect().height > wrap.clientHeight + 0.5) {
      currentSlots -= 1;
      const nextSlotH = (availableH - 1) / currentSlots;
      page = paginateRows(rows, page, countLabel, pageInfoEl, prevBtn, nextBtn, noun, currentSlots, nextSlotH);
    }
    return page;
  }

  function paginateRows(rows, page, countLabel, pageInfoEl, prevBtn, nextBtn, noun, slots, slotH) {
    const matching = rows.filter((r) => r.getAttribute("data-match") !== "0");
    const totalPages = Math.max(1, Math.ceil(matching.length / slots));
    const safePage = Math.max(1, Math.min(page, totalPages));
    const start = (safePage - 1) * slots;
    const end = start + slots;

    const visibleSlice = matching.slice(start, end);
    const prevVisibleSet = new Set(rows.filter((r) => !r.hidden));
    const nextVisibleSet = new Set(visibleSlice);

    rows.forEach((r) => {
      r.hidden = true;
      r.style.height = "";
      r.classList.remove("is-cascade-in");
      r.style.removeProperty("--row-delay");
    });

    let enterIdx = 0;
    visibleSlice.forEach((r) => {
      const newlyShown = !prevVisibleSet.has(r);
      r.hidden = false;
      r.style.height = `${slotH.toFixed(2)}px`;
      if (newlyShown) {
        r.style.setProperty("--row-delay", `${Math.min(enterIdx, 10) * 18}ms`);
        void r.offsetWidth;
        r.classList.add("is-cascade-in");
        enterIdx += 1;
      }
    });

    // If the entire visible set changed (e.g., switching page/list/filter quickly), cascade all rows gently
    if (enterIdx === 0 && nextVisibleSet.size > 0 && prevVisibleSet.size !== nextVisibleSet.size) {
      visibleSlice.forEach((r, idx) => {
        r.style.setProperty("--row-delay", `${Math.min(idx, 10) * 16}ms`);
        void r.offsetWidth;
        r.classList.add("is-cascade-in");
      });
    }

    const visibleCount = matching.slice(start, end).length;
    if (countLabel) {
      const shownStart = matching.length === 0 ? 0 : start + 1;
      const shownEnd = Math.min(end, matching.length);
      countLabel.textContent = `Showing ${shownStart}–${shownEnd} of ${matching.length} ${noun}`;
    }
    if (pageInfoEl) {
      const unit = visibleCount === 1 ? (noun === "companies" ? "company" : "lead") : noun;
      const prefixEl = pageInfoEl.querySelector(".leads-page-prefix");
      const unitEl = pageInfoEl.querySelector(".leads-page-unit");
      const inlineInputEl = pageInfoEl.querySelector(".leads-per-page-input--inline");
      if (prefixEl && unitEl && inlineInputEl instanceof HTMLInputElement) {
        prefixEl.textContent = `Page ${safePage} of ${totalPages} shows`;
        inlineInputEl.placeholder = String(visibleCount);
        unitEl.textContent = unit;
      } else {
        pageInfoEl.textContent = `Page ${safePage} of ${totalPages} shows ${visibleCount} ${unit}`;
      }
    }
    if (prevBtn) prevBtn.disabled = safePage <= 1;
    if (nextBtn) nextBtn.disabled = safePage >= totalPages;

    return safePage;
  }

  let activeStatCardFilter = null;
  let clearEmailStatFilter = () => {};
  let showDuplicatesOnly = false;
  let dupState = { duplicateIds: new Set(), extraIds: [], groupCount: 0 };
  const dupFilterBtn = document.getElementById("duplicates-filter-btn");
  const dupFilterLabel = document.getElementById("duplicates-filter-label");
  const removeDupsBtn = document.getElementById("remove-duplicates-btn");

  function refreshDuplicatesState() {
    dupState = detectDuplicateLeads(leadsData);
    renderDuplicateBadges(dupState.duplicateIds);
    const hasDups = dupState.duplicateIds.size > 0;
    if (dupFilterBtn) {
      dupFilterBtn.hidden = !hasDups;
      dupFilterBtn.classList.toggle("is-active", showDuplicatesOnly && hasDups);
      dupFilterBtn.setAttribute("aria-pressed", showDuplicatesOnly && hasDups ? "true" : "false");
    }
    if (dupFilterLabel) {
      dupFilterLabel.textContent = `${dupState.duplicateIds.size} Duplicates`;
    }
    if (!hasDups) showDuplicatesOnly = false;
    if (removeDupsBtn) {
      removeDupsBtn.hidden = !(showDuplicatesOnly && dupState.extraIds.length > 0);
      removeDupsBtn.textContent = `Remove ${dupState.extraIds.length} ${dupState.extraIds.length === 1 ? "Copy" : "Copies"}`;
    }
  }

  dupFilterBtn?.addEventListener("click", () => {
    showDuplicatesOnly = !showDuplicatesOnly;
    if (showDuplicatesOnly && currentView !== "people") {
      viewTabs.find((t) => t.getAttribute("data-view") === "people")?.click();
    }
    refreshDuplicatesState();
    applyFilters(true);
  });

  removeDupsBtn?.addEventListener("click", () => {
    if (!dupState.extraIds.length) return;
    const count = dupState.extraIds.length;
    openDeleteConfirmModal({
      title: `Remove ${count} duplicate ${count === 1 ? "copy" : "copies"}?`,
      body: `This keeps the most complete record in each of the ${dupState.groupCount} duplicate ${dupState.groupCount === 1 ? "group" : "groups"} and deletes only the redundant ${count === 1 ? "copy" : "copies"}.`,
      confirmLabel: `Remove ${count} ${count === 1 ? "Copy" : "Copies"}`,
      onConfirm: async () => {
        await executeDeleteLeads([...dupState.extraIds]);
        refreshDuplicatesState();
        applyFilters(true);
      },
    });
  });

  refreshDuplicatesState();

  let showRecentOnly = false;
  let recentIds = new Set();
  const recentFilterBtn = document.getElementById("recent-filter-btn");
  const recentFilterLabel = document.getElementById("recent-filter-label");
  const clearRecentBtn = document.getElementById("clear-recent-btn");

  function refreshRecentState() {
    recentIds = getUnreadLeadIds(leadsData);
    renderUnreadDots(recentIds);
    const hasUnread = recentIds.size > 0;
    if (!hasUnread) showRecentOnly = false;
    if (recentFilterBtn) {
      recentFilterBtn.hidden = !hasUnread;
      recentFilterBtn.classList.toggle("is-active", showRecentOnly && hasUnread);
      recentFilterBtn.setAttribute("aria-pressed", showRecentOnly && hasUnread ? "true" : "false");
    }
    if (recentFilterLabel) {
      recentFilterLabel.textContent = `${recentIds.size} New`;
    }
    if (clearRecentBtn) {
      clearRecentBtn.hidden = !(showRecentOnly && hasUnread);
    }
  }

  recentFilterBtn?.addEventListener("click", () => {
    showRecentOnly = !showRecentOnly;
    if (showRecentOnly && currentView !== "people") {
      viewTabs.find((t) => t.getAttribute("data-view") === "people")?.click();
    }
    refreshRecentState();
    applyFilters(true);
  });

  clearRecentBtn?.addEventListener("click", () => {
    markAllLeadsOpened(leadsData);
    showRecentOnly = false;
    refreshRecentState();
    applyFilters(true);
  });

  refreshRecentState();

  function applyFilters(resetPage = true) {
    if (resetPage) {
      peoplePage = 1;
      companiesPage = 1;
    }
    const sortLead =
      document.getElementById("filter-sort-lead")?.value || "default";
    const sortFirstSync =
      document.getElementById("filter-sort-first-sync")?.value || "default";
    const rawQ = searchInput?.value || "";
    const q = rawQ.trim().toLowerCase();
    if (searchClearBtn) searchClearBtn.hidden = !q;
    saveSessionSearch?.(rawQ);
    const minFit = Number(minFitSelect?.value || 0);
    const source = sourceSelect?.value || "all";
    const emailStatus = emailStatusSelect?.value || "all";
    const pipelineStatus = pipelineStatusSelect?.value || "all";
    const syncStatus = document.getElementById("filter-sync-status")?.value || "all";
    const activeListId = document.getElementById("filter-list-id")?.value || "all";
    const reachFilter = document.getElementById("filter-reachability")?.value || "all";
    const sizeFilter = document.getElementById("filter-company-size")?.value || "all";
    const activeListObj = activeListId !== "all"
      ? (window.__leadLists || initialLeadLists || []).find((l) => l.id === activeListId)
      : null;
    const activeListSet = activeListObj ? new Set(activeListObj.leadIds || []) : null;
    const { slots: autoSlots, slotH: autoSlotH, availableH, wrap } = computeSlotMetrics();
    const customPerPage = readCustomPerPage(perPageInput);
    const customCoPerPage = readCustomPerPage(companiesPerPageInput);
    const slots = customPerPage ?? autoSlots;
    const slotH = customPerPage ? IDEAL_ROW_H : autoSlotH;
    if (wrap instanceof HTMLElement) {
      const activeCustom = currentView === "people" ? customPerPage : customCoPerPage;
      wrap.style.overflowY = activeCustom ? "auto" : "";
    }

    const peopleRows = Array.from(document.querySelectorAll("#people-tbody .leads-row"));
    const peopleTbody = document.getElementById("people-tbody");
    if (peopleTbody && peopleRows.length > 1) {
      peopleRows.forEach((row, i) => {
        if (!row.hasAttribute("data-orig-idx")) {
          row.setAttribute("data-orig-idx", String(i));
        }
      });
      peopleRows.sort((a, b) => {
        if (sortLead === "unopened") {
          const ua = recentIds.has(a.getAttribute("data-lead-id") || "") ? 0 : 1;
          const ub = recentIds.has(b.getAttribute("data-lead-id") || "") ? 0 : 1;
          if (ua !== ub) return ua - ub;
          const ta = Date.parse(a.getAttribute("data-created-at") || "") || 0;
          const tb = Date.parse(b.getAttribute("data-created-at") || "") || 0;
          if (ta !== tb) return tb - ta;
        } else if (sortLead === "az" || sortLead === "za") {
          const na = (a.querySelector(".lead-name-btn")?.textContent || "").trim().toLowerCase();
          const nb = (b.querySelector(".lead-name-btn")?.textContent || "").trim().toLowerCase();
          const cmp = na.localeCompare(nb);
          if (cmp !== 0) return sortLead === "az" ? cmp : -cmp;
        } else if (sortFirstSync === "newest" || sortFirstSync === "oldest") {
          const ta = Date.parse(a.getAttribute("data-created-at") || "") || 0;
          const tb = Date.parse(b.getAttribute("data-created-at") || "") || 0;
          if (ta !== tb) {
            return sortFirstSync === "newest" ? tb - ta : ta - tb;
          }
        }
        const ia = Number(a.getAttribute("data-orig-idx") || 0);
        const ib = Number(b.getAttribute("data-orig-idx") || 0);
        return ia - ib;
      });
      peopleRows.forEach((r) => peopleTbody.appendChild(r));
    }
    peopleRows.forEach((row) => {
      const hay = row.getAttribute("data-search") || "";
      const fit = Number(row.getAttribute("data-fit") || 0);
      const rowSource = row.getAttribute("data-source") || "";
      const rowEmailStatus = row.getAttribute("data-email-status") || "";
      const rowPipelineStatus = row.getAttribute("data-pipeline-status") || "new";
      const rowKlaviyoSynced = row.getAttribute("data-klaviyo-synced") === "1";
      const rowClickUpSynced = row.getAttribute("data-clickup-synced") === "1";

      const matchesPipeline =
        pipelineStatus === "all" || rowPipelineStatus === pipelineStatus;

      const matchesSync =
        syncStatus === "all" ||
        (syncStatus === "klaviyo-synced"
          ? rowKlaviyoSynced
          : syncStatus === "klaviyo-unsynced"
          ? !rowKlaviyoSynced
          : syncStatus === "clickup-synced"
          ? rowClickUpSynced
          : syncStatus === "clickup-unsynced"
          ? !rowClickUpSynced
          : true);

      const leadObj = leadsData.find((l) => l.id === row.getAttribute("data-lead-id"));
      const matchesList = !activeListSet || (leadObj && activeListSet.has(leadObj.id));
      const matchesReach =
        reachFilter === "all" ||
        (reachFilter === "personal-email"
          ? isPersonalEmail(leadObj?.email || "")
          : reachFilter === "verified-email"
          ? rowEmailStatus === "verified" && Boolean(leadObj?.email)
          : reachFilter === "has-email"
          ? Boolean(leadObj?.email && leadObj.email.includes("@"))
          : reachFilter === "has-phone"
          ? Boolean(leadObj?.phone && leadObj.phone.trim())
          : reachFilter === "missing-email"
          ? !leadObj?.email || !leadObj.email.includes("@")
          : true);
      const emp = Number(leadObj?.employees || 0);
      const matchesSize =
        sizeFilter === "all" ||
        (sizeFilter === "small"
          ? emp >= 1 && emp <= 20
          : sizeFilter === "medium"
          ? emp >= 21 && emp <= 100
          : sizeFilter === "growth"
          ? emp >= 101 && emp <= 500
          : sizeFilter === "enterprise"
          ? emp > 500
          : true);

      const matchesStatCard =
        !activeStatCardFilter ||
        (activeStatCardFilter === "sent"
          ? rowPipelineStatus !== "new" || Boolean(leadObj?.lastContactedAt)
          : activeStatCardFilter === "delivered"
          ? (rowPipelineStatus !== "new" || Boolean(leadObj?.lastContactedAt)) && rowPipelineStatus !== "bounced"
          : activeStatCardFilter === "opened"
          ? Boolean(leadObj?.emailOpenedAt) || rowPipelineStatus === "replied" || rowPipelineStatus === "interested"
          : activeStatCardFilter === "replied"
          ? rowPipelineStatus === "replied"
          : activeStatCardFilter === "interested"
          ? rowPipelineStatus === "interested"
          : activeStatCardFilter === "bounced"
          ? rowPipelineStatus === "bounced"
          : true);

      const matchesDuplicate = !showDuplicatesOnly || dupState.duplicateIds.has(leadObj?.id || "");
      const matchesRecent = !showRecentOnly || recentIds.has(leadObj?.id || "");

      const match =
        (!q || hay.includes(q)) &&
        fit >= minFit &&
        (source === "all" || rowSource === source) &&
        (emailStatus === "all" || rowEmailStatus === emailStatus) &&
        matchesPipeline &&
        matchesSync &&
        matchesList &&
        matchesReach &&
        matchesSize &&
        matchesStatCard &&
        matchesDuplicate &&
        matchesRecent;

      row.setAttribute("data-match", match ? "1" : "0");
    });

    const clearBtn = document.getElementById("clear-all-filters-btn");
    const toolbarEl = document.querySelector(".leads-toolbar");
    toolbarEl?.classList.toggle("is-duplicates-mode", showDuplicatesOnly && dupState.duplicateIds.size > 0);
    toolbarEl?.classList.toggle("is-recent-mode", showRecentOnly && recentIds.size > 0);
    if (clearBtn) {
      const otherFiltersActive =
        Boolean(q) ||
        minFit > 0 ||
        source !== "all" ||
        emailStatus !== "all" ||
        pipelineStatus !== "all" ||
        syncStatus !== "all" ||
        activeListId !== "all" ||
        reachFilter !== "all" ||
        sizeFilter !== "all" ||
        sortLead !== "default" ||
        sortFirstSync !== "default" ||
        Boolean(activeStatCardFilter);
      // When only Duplicates mode is active, the active Duplicates pill itself toggles it off (keeps toolbar 1 line)
      clearBtn.hidden = !otherFiltersActive;
    }

    peoplePage = paginateRows(
      peopleRows,
      peoplePage,
      peopleCountLabel,
      document.getElementById("people-page-info"),
      document.getElementById("people-prev-btn"),
      document.getElementById("people-next-btn"),
      "leads",
      slots,
      slotH
    );

    if (currentView === "people" && !customPerPage) {
      peoplePage = enforceNoInternalOverflow(
        peopleRows,
        peoplePage,
        peopleCountLabel,
        document.getElementById("people-page-info"),
        document.getElementById("people-prev-btn"),
        document.getElementById("people-next-btn"),
        "leads",
        slots,
        availableH,
        wrap
      );
      const activeTable = wrap?.querySelector(".leads-table");
      if (wrap && activeTable) {
        const delta = activeTable.getBoundingClientRect().height - wrap.clientHeight;
        if (delta > 0.5) {
          const vis = peopleRows.filter((r) => !r.hidden);
          const adjusted = Math.max(MIN_ROW_H, slotH - delta / Math.max(1, vis.length) - 0.25);
          vis.forEach((r) => {
            r.style.height = `${adjusted.toFixed(2)}px`;
          });
        }
      }
    }

    const coMinFit = Number(coMinFitSelect?.value || 0);
    const coSource = coSourceSelect?.value || "all";
    const coIndustry = coIndustrySelect?.value || "all";
    const coSignal = coSignalSelect?.value || "all";
    const companyRows = Array.from(document.querySelectorAll("#companies-tbody .leads-row"));
    companyRows.forEach((row) => {
      const hay = row.getAttribute("data-search") || "";
      const fit = Number(row.getAttribute("data-fit") || 0);
      const rowSource = row.getAttribute("data-source") || "";
      const rowIndustry = row.getAttribute("data-industry") || "";
      const rowSignals = row.getAttribute("data-signals") || "";
      const match =
        (!q || hay.includes(q)) &&
        fit >= coMinFit &&
        (coSource === "all" || rowSource === coSource) &&
        (coIndustry === "all" || rowIndustry === coIndustry) &&
        (coSignal === "all" || rowSignals.split(/\s+/).includes(coSignal));
      row.setAttribute("data-match", match ? "1" : "0");
    });

    const filteredCountEl = document.getElementById("leads-filtered-count");
    if (filteredCountEl) {
      const isCo = currentView === "companies";
      const activeRows = isCo ? companyRows : peopleRows;
      const total = activeRows.length;
      const matched = activeRows.filter((r) => r.getAttribute("data-match") === "1").length;
      const noun = isCo ? (total === 1 ? "company" : "companies") : (total === 1 ? "lead" : "leads");
      filteredCountEl.textContent = matched < total ? `${matched} / ${total} ${noun}` : `${total} ${noun}`;
    }

    const coSlots = customCoPerPage ?? autoSlots;
    const coSlotH = customCoPerPage ? IDEAL_ROW_H : autoSlotH;
    companiesPage = paginateRows(
      companyRows,
      companiesPage,
      companiesCountLabel,
      document.getElementById("companies-page-info"),
      document.getElementById("companies-prev-btn"),
      document.getElementById("companies-next-btn"),
      "companies",
      coSlots,
      coSlotH
    );
  }

  // Horizontal drag-to-scroll for SIGNAL / REASON & SIGNAL / STACK tag lists
  let dragReasonsEl = null;
  let dragReasonsStartX = 0;
  let dragReasonsStartScroll = 0;
  let dragReasonsMoved = false;

  document.addEventListener("mousedown", (e) => {
    const target = e.target;
    if (!(target instanceof Element) || e.button !== 0) return;
    const el = target.closest(".lead-reasons");
    if (!(el instanceof HTMLElement)) return;
    if (el.scrollWidth <= el.clientWidth) return;
    dragReasonsEl = el;
    dragReasonsStartX = e.pageX;
    dragReasonsStartScroll = el.scrollLeft;
    dragReasonsMoved = false;
  });

  document.addEventListener("mousemove", (e) => {
    if (!dragReasonsEl) return;
    const dx = e.pageX - dragReasonsStartX;
    if (Math.abs(dx) > 3) {
      dragReasonsMoved = true;
      dragReasonsEl.classList.add("is-dragging");
    }
    if (dragReasonsMoved) {
      e.preventDefault();
      dragReasonsEl.scrollLeft = dragReasonsStartScroll - dx;
    }
  });

  const endReasonsDrag = () => {
    if (!dragReasonsEl) return;
    dragReasonsEl.classList.remove("is-dragging");
    dragReasonsEl = null;
    if (dragReasonsMoved) {
      const suppress = (ev) => {
        ev.stopPropagation();
        ev.preventDefault();
      };
      document.addEventListener("click", suppress, { capture: true, once: true });
      setTimeout(() => document.removeEventListener("click", suppress, { capture: true }), 50);
    }
    dragReasonsMoved = false;
  };

  document.addEventListener("mouseup", endReasonsDrag);
  window.addEventListener("blur", endReasonsDrag);

  document.getElementById("people-prev-btn")?.addEventListener("click", () => {
    peoplePage -= 1;
    applyFilters(false);
    saveSessionPages?.({ people: peoplePage });
    triggerTableCascade("#people-tbody");
  });
  document.getElementById("people-next-btn")?.addEventListener("click", () => {
    peoplePage += 1;
    applyFilters(false);
    saveSessionPages?.({ people: peoplePage });
    triggerTableCascade("#people-tbody");
  });
  document.getElementById("companies-prev-btn")?.addEventListener("click", () => {
    companiesPage -= 1;
    applyFilters(false);
    saveSessionPages?.({ companies: companiesPage });
    triggerTableCascade("#companies-tbody");
  });
  document.getElementById("companies-next-btn")?.addEventListener("click", () => {
    companiesPage += 1;
    applyFilters(false);
    saveSessionPages?.({ companies: companiesPage });
    triggerTableCascade("#companies-tbody");
  });

  window.addEventListener("resize", () => applyFilters(false), { passive: true });
  applyFilters(false);
  requestAnimationFrame(() => applyFilters(false));
  document.fonts?.ready?.then(() => applyFilters(false));

  function triggerTableCascade(tbodySelector) {
    const tbody = document.querySelector(tbodySelector);
    if (!tbody) return;
    const allRows = Array.from(tbody.querySelectorAll(".leads-row"));
    allRows.forEach((r) => {
      r.classList.remove("is-cascade-in");
      r.style.removeProperty("--row-delay");
    });
    void tbody.offsetWidth;
    const visibleRows = allRows.filter((r) => !r.hidden);
    visibleRows.forEach((r, idx) => {
      r.style.setProperty("--row-delay", `${Math.min(idx * 24, 220)}ms`);
      r.classList.add("is-cascade-in");
      r.addEventListener(
        "animationend",
        () => {
          r.classList.remove("is-cascade-in");
          r.style.removeProperty("--row-delay");
        },
        { once: true }
      );
    });
  }

  viewTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const nextView = tab.getAttribute("data-view") || "people";
      if (nextView === currentView) return;
      currentView = nextView;
      saveActiveView?.(currentView);
      if (typeof syncColumnsMenuForView === "function") {
        syncColumnsMenuForView(currentView);
      }
      viewTabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", active ? "true" : "false");
      });
      if (peopleWrap) peopleWrap.hidden = currentView !== "people";
      if (companiesWrap) companiesWrap.hidden = currentView !== "companies";
      applyFilters(false);
      triggerTableCascade(currentView === "people" ? "#people-tbody" : "#companies-tbody");
    });
  });

  function closeActiveFilterOrColumnMenus(restoreFocus = false) {
    const openMenu =
      document.querySelector("body > .col-filter-menu.is-open") ||
      document.querySelector(".smart-filter-dd .outreach-dropdown-menu.is-open") ||
      document.querySelector(".columns-toggle-menu.is-open") ||
      document.querySelector("#from-mailbox-menu.is-open") ||
      document.querySelector("#outreach-dropdown-menu.is-open") ||
      document.querySelector("#note-type-menu.is-open");
    if (!openMenu) return false;
    const ownerTrigger =
      openMenu._ownerTrigger ||
      openMenu.closest(".smart-filter-dd")?.querySelector(".smart-filter-trigger") ||
      openMenu.closest("#columns-toggle-wrap")?.querySelector("#columns-toggle-btn") ||
      openMenu.closest(".outreach-dropdown")?.querySelector(".outreach-dropdown-trigger") ||
      null;
    closeAllColFilters();
    const colWrap = document.getElementById("columns-toggle-wrap");
    const colBtn = document.getElementById("columns-toggle-btn");
    const colMenu = document.getElementById("columns-toggle-menu");
    if (colMenu?.classList.contains("is-open")) {
      setAnimatedDropdownState(colMenu, colWrap, colBtn, false);
    }
    const mbDd = document.getElementById("from-mailbox-dropdown");
    const mbBtn = document.getElementById("from-mailbox-trigger");
    const mbMenu = document.getElementById("from-mailbox-menu");
    if (mbMenu?.classList.contains("is-open")) {
      setAnimatedDropdownState(mbMenu, mbDd, mbBtn, false);
    }
    const tplDd = document.getElementById("outreach-dropdown");
    const tplBtn = document.getElementById("outreach-dropdown-trigger");
    const tplMenu = document.getElementById("outreach-dropdown-menu");
    if (tplMenu?.classList.contains("is-open")) {
      setAnimatedDropdownState(tplMenu, tplDd, tplBtn, false);
    }
    const actDd = document.getElementById("drawer-activity-filters");
    const actBtn = document.getElementById("drawer-activity-filter-trigger");
    const actMenu = document.getElementById("drawer-activity-filter-menu");
    if (actMenu?.classList.contains("is-open")) {
      setAnimatedDropdownState(actMenu, actDd, actBtn, false);
    }
    if (restoreFocus && ownerTrigger instanceof HTMLElement) {
      ownerTrigger.focus();
    }
    return true;
  }

  const colFilterDropdowns = Array.from(document.querySelectorAll(".col-filter-dropdown"));

  colFilterDropdowns.forEach((dd) => {
    const input = dd.querySelector('input[type="hidden"]');
    const trigger = dd.querySelector(".col-filter-trigger");
    const labelEl = dd.querySelector(".col-filter-label");
    const menu = dd.querySelector(".col-filter-menu");
    const options = Array.from(dd.querySelectorAll(".outreach-dropdown-option"));

    if (menu) {
      if (input?.id) menu.setAttribute("data-filter-menu-for", input.id);
      menu._ownerTrigger = trigger;
      menu._ownerDropdown = dd;
      document.body.appendChild(menu);
    }

    function openColFilterMenu(focusMode = null) {
      if (!menu || !trigger) return;
      if (menu._hideTimer) {
        clearTimeout(menu._hideTimer);
        menu._hideTimer = 0;
      }
      const rect = trigger.getBoundingClientRect();
      menu.hidden = false;
      const menuW = menu.offsetWidth || 180;
      const safeLeft = Math.max(12, Math.min(rect.left, window.innerWidth - menuW - 12));
      menu.style.top = `${Math.round(rect.bottom + 8)}px`;
      menu.style.left = `${Math.round(safeLeft)}px`;
      dd.classList.add("is-open");
      trigger.setAttribute("aria-expanded", "true");
      requestAnimationFrame(() => {
        menu.classList.add("is-open");
        if (focusMode) focusMenuOption(menu, focusMode);
      });
    }

    trigger?.addEventListener("click", (e) => {
      e.stopPropagation();
      const wasOpen = dd.classList.contains("is-open");
      closeAllColFilters();
      if (!wasOpen) {
        openColFilterMenu(null);
      }
    });

    trigger?.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        e.stopPropagation();
        const isOpen = dd.classList.contains("is-open");
        const mode = e.key === "ArrowUp" ? "last" : "selected";
        if (isOpen) {
          focusMenuOption(menu, mode);
        } else {
          closeAllColFilters();
          openColFilterMenu(mode);
        }
      } else if (e.key === "Escape" && dd.classList.contains("is-open")) {
        e.preventDefault();
        e.stopPropagation();
        closeAllColFilters();
        trigger.focus();
      }
    });

    menu?.addEventListener("click", (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      if (target.closest(".dropdown-add-tag-row")) {
        e.stopPropagation();
        if (target.closest("[data-inline-add-tag]")) {
          const inp = menu.querySelector(".dropdown-add-tag-input");
          if (inp instanceof HTMLInputElement) {
            addInlinePipelineTag(inp.value);
            inp.value = "";
          }
        }
        return;
      }
      const opt = target.closest(".outreach-dropdown-option");
      if (!opt) return;
      e.stopPropagation();
      const val = opt.getAttribute("data-filter-val") || "";
      const shortLabel = opt.getAttribute("data-filter-short") || "";
      const baseLabel = labelEl?.getAttribute("data-base-label") || "";
      if (input) input.value = val;
      menu.querySelectorAll(".outreach-dropdown-option").forEach((o) => o.classList.toggle("is-selected", o === opt));
      const isFiltered = val !== "0" && val !== "all" && val !== "";
      trigger?.classList.toggle("is-filtered", isFiltered);
      if (labelEl) {
        labelEl.textContent = isFiltered && shortLabel ? `${baseLabel} · ${shortLabel}` : baseLabel;
      }
      closeAllColFilters();
      applyFilters(true);
    });

    menu?.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeAllColFilters();
        trigger?.focus();
        return;
      }
      if (handleMenuArrowKeys(menu, e)) return;
      const target = e.target;
      if (e.key === "Enter" && target instanceof HTMLInputElement && target.classList.contains("dropdown-add-tag-input")) {
        e.preventDefault();
        e.stopPropagation();
        addInlinePipelineTag(target.value);
        target.value = "";
      }
    });
  });

  function closeAllColFilters() {
    colFilterDropdowns.forEach((dd) => {
      dd.classList.remove("is-open");
      const trig = dd.querySelector(".col-filter-trigger");
      if (trig) trig.setAttribute("aria-expanded", "false");
    });
    document.querySelectorAll("body > .col-filter-menu").forEach((m) => {
      toggleDropdownAnimated(null, m, null, false);
    });
    document.querySelectorAll(".row-status-dropdown.is-open").forEach((dd) => {
      dd.classList.remove("is-open");
      const trig = dd.querySelector(".row-status-trigger");
      if (trig) trig.setAttribute("aria-expanded", "false");
    });
    if (typeof closeSmartFilterMenus === "function") closeSmartFilterMenus();
  }

  window.__adaptifInitListsPanel?.(initialLeadLists);

  const STATUS_LABELS = Object.fromEntries(
    (Array.isArray(initialSettings?.pipelineStatuses) && initialSettings.pipelineStatuses.length > 0
      ? initialSettings.pipelineStatuses
      : [
          { value: "new", label: "New" },
          { value: "contacted", label: "Contacted" },
          { value: "called", label: "Called" },
          { value: "replied", label: "Replied" },
          { value: "interested", label: "Interested" },
          { value: "bounced", label: "Bounced" },
        ]
    ).map((s) => [s.value, s.label])
  );

  const historyController = createLeadHistoryController?.({
    toastEl: document.getElementById("undo-redo-toast"),
    statusLabels: STATUS_LABELS,
    onApplyStatus: async (leadId, targetStatus) => {
      await updateLeadPipelineStatus(leadId, targetStatus, { persist: true, skipHistory: true });
    },
    onApplyLeadPatch: async (leadId, patch) => {
      const res = await fetch("/api/leads/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update", leadId, patch }),
      });
      const data = await res.json();
      if (res.ok && data?.ok && data?.lead) {
        const idx = leadsData.findIndex((l) => l.id === data.lead.id);
        if (idx >= 0) leadsData[idx] = data.lead;
        if (activeLead?.id === data.lead.id) {
          activeLead = data.lead;
          populateEditForm(data.lead);
        }
        if (typeof syncLeadRowInTable === "function") syncLeadRowInTable(data.lead);
        return true;
      }
      return false;
    },
  });
  historyController?.bindGlobalShortcuts();
  const pushHistoryEntry = (entry) => historyController?.push(entry);

  async function updateLeadPipelineStatus(leadId, status, { persist = true, skipHistory = false } = {}) {
    const cleanStatus = STATUS_LABELS[status] ? status : "new";
    const leadObj = leadsData.find((l) => l.id === leadId);
    const prevStatus = leadObj?.outreachStatus || "new";
    if (leadObj) leadObj.outreachStatus = cleanStatus;
    if (persist && !skipHistory && prevStatus !== cleanStatus) {
      pushHistoryEntry({
        type: "pipeline-status",
        leadId,
        beforeStatus: prevStatus,
        afterStatus: cleanStatus,
        label: "Pipeline Status",
      });
    }

    const row = document.querySelector(`#people-tbody .leads-row[data-lead-id="${CSS.escape(leadId)}"]`);
    if (row) {
      row.setAttribute("data-pipeline-status", cleanStatus);
      const trig = row.querySelector(".row-status-trigger");
      const lbl = row.querySelector(".row-status-label");
      if (trig) {
        trig.className = `row-status-trigger row-status-trigger--${cleanStatus}`;
      }
      if (lbl) lbl.textContent = STATUS_LABELS[cleanStatus];
    }

    const rowMenu = document.querySelector(`body > .row-status-menu[data-lead-id="${CSS.escape(leadId)}"]`) ||
      row?.querySelector(".row-status-menu");
    if (rowMenu) {
      rowMenu.querySelectorAll(".outreach-dropdown-option").forEach((opt) => {
        opt.classList.toggle("is-selected", opt.getAttribute("data-status-val") === cleanStatus);
      });
    }

    if (activeLead && activeLead.id === leadId) {
      activeLead.outreachStatus = cleanStatus;
      syncPipelineStatusPills(cleanStatus);
    }

    applyFilters(false);

    if (persist) {
      try {
        const res = await fetch("/api/leads/outreach", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "status", leadId, status: cleanStatus }),
        });
        if (res.ok) {
          const data = await res.json();
          if (activeLead && activeLead.id === leadId) {
            loadLeadActivityHistory(leadId);
            flashDrawerHeadSaved?.("Saved");
          }
          updateEmailStatsUI(data.stats);
        }
      } catch {}
    }
  }

  const rowStatusDropdowns = Array.from(document.querySelectorAll(".row-status-dropdown"));
  rowStatusDropdowns.forEach((dd) => {
    const leadId = dd.getAttribute("data-row-status-dropdown") || "";
    const trigger = dd.querySelector(".row-status-trigger");
    const menu = dd.querySelector(".row-status-menu");
    const options = Array.from(dd.querySelectorAll(".outreach-dropdown-option"));

    if (menu) {
      menu.setAttribute("data-lead-id", leadId);
      menu._ownerTrigger = trigger;
      menu._ownerDropdown = dd;
      document.body.appendChild(menu);
    }

    function openRowStatusMenu(focusMode = null) {
      if (!menu || !trigger) return;
      if (menu._hideTimer) {
        clearTimeout(menu._hideTimer);
        menu._hideTimer = 0;
      }
      const rect = trigger.getBoundingClientRect();
      menu.hidden = false;
      const menuW = menu.offsetWidth || 150;
      const menuH = menu.offsetHeight || 190;
      const safeLeft = Math.max(12, Math.min(rect.left, window.innerWidth - menuW - 12));
      const openUp = rect.bottom + menuH + 16 > window.innerHeight;
      menu.style.top = openUp
        ? `${Math.max(12, Math.round(rect.top - menuH - 6))}px`
        : `${Math.round(rect.bottom + 6)}px`;
      menu.style.left = `${Math.round(safeLeft)}px`;
      dd.classList.add("is-open");
      trigger.setAttribute("aria-expanded", "true");
      requestAnimationFrame(() => {
        menu.classList.add("is-open");
        if (focusMode) focusMenuOption(menu, focusMode);
      });
    }

    trigger?.addEventListener("click", (e) => {
      e.stopPropagation();
      const wasOpen = dd.classList.contains("is-open");
      closeAllColFilters();
      if (!wasOpen) {
        openRowStatusMenu(null);
      }
    });

    trigger?.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        e.stopPropagation();
        const isOpen = dd.classList.contains("is-open");
        const mode = e.key === "ArrowUp" ? "last" : "selected";
        if (isOpen) {
          focusMenuOption(menu, mode);
        } else {
          closeAllColFilters();
          openRowStatusMenu(mode);
        }
      } else if (e.key === "Escape" && dd.classList.contains("is-open")) {
        e.preventDefault();
        e.stopPropagation();
        closeAllColFilters();
        trigger.focus();
      }
    });

    menu?.addEventListener("click", (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      if (target.closest(".dropdown-add-tag-row")) {
        e.stopPropagation();
        if (target.closest("[data-inline-add-tag]")) {
          const inp = menu.querySelector(".dropdown-add-tag-input");
          if (inp instanceof HTMLInputElement) {
            const created = addInlinePipelineTag(inp.value, leadId);
            inp.value = "";
            if (created) closeAllColFilters();
          }
        }
        return;
      }
      const opt = target.closest(".outreach-dropdown-option[data-status-val]");
      if (!opt) return;
      e.stopPropagation();
      const status = opt.getAttribute("data-status-val") || "new";
      closeAllColFilters();
      updateLeadPipelineStatus(leadId, status, { persist: true });
    });

    menu?.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeAllColFilters();
        trigger?.focus();
        return;
      }
      if (handleMenuArrowKeys(menu, e)) return;
      const target = e.target;
      if (e.key === "Enter" && target instanceof HTMLInputElement && target.classList.contains("dropdown-add-tag-input")) {
        e.preventDefault();
        e.stopPropagation();
        const created = addInlinePipelineTag(target.value, leadId);
        target.value = "";
        if (created) closeAllColFilters();
      }
    });
  });

  document.getElementById("people-tbody")?.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (!target.classList.contains("leads-row")) return;
    e.preventDefault();
    const leadId = target.getAttribute("data-lead-id");
    const lead = leadsData.find((l) => l.id === leadId);
    if (lead && drawerBackdrop) {
      openLeadDrawer(lead, "sheet", "email");
    }
  });

  document.addEventListener("keydown", (e) => {
    const activeEl = document.activeElement;
    if (
      e.key === "Escape" &&
      (activeEl === searchInput || activeEl === activitySearchInput) &&
      activeEl instanceof HTMLInputElement &&
      activeEl.value.length > 0
    ) {
      e.preventDefault();
      e.stopPropagation();
      activeEl.value = "";
      if (activeEl === searchInput) applyFilters();
      else renderActivityHistoryList();
      return;
    }
    const openModal = Array.from(document.querySelectorAll(".adaptif-modal-backdrop")).find(
      (m) => m instanceof HTMLElement && !m.hidden
    );
    if (e.key === "Enter" && openModal instanceof HTMLElement) {
      const target = e.target;
      const skipEnter =
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLButtonElement ||
        target instanceof HTMLAnchorElement ||
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLElement && target.isContentEditable);
      if (!skipEnter) {
        const confirmBtn = openModal.querySelector(".adaptif-modal-foot .adaptif-btn:not(:disabled)");
        if (confirmBtn instanceof HTMLElement) {
          e.preventDefault();
          confirmBtn.click();
        }
      }
      return;
    }
    if (e.key !== "Escape") return;
    if (closeActiveFilterOrColumnMenus(true)) return;
    if (openModal instanceof HTMLElement) {
      openModal.hidden = true;
      return;
    }
    if (drawerBackdrop?.classList.contains("is-open")) {
      if (typeof closeDrawer === "function") closeDrawer();
    }
  });

  document.addEventListener("click", (e) => {
    const target = e.target;
    if (
      !(target instanceof Element) ||
      (!target.closest(".col-filter-dropdown") &&
        !target.closest(".row-status-dropdown") &&
        !target.closest(".col-filter-menu") &&
        !target.closest(".row-status-menu"))
    ) {
      closeAllColFilters();
    }
  });

  const dotTooltipEl = document.createElement("div");
  dotTooltipEl.className = "acd-tip-box email-dot-tooltip";
  dotTooltipEl.setAttribute("role", "tooltip");
  document.body.appendChild(dotTooltipEl);

  function showDotTooltip(trigger) {
    const msg = trigger.getAttribute("data-dot-tooltip");
    if (!msg) return;
    dotTooltipEl.textContent = msg;
    const rect = trigger.getBoundingClientRect();
    const left = Math.max(130, Math.min(rect.left + rect.width / 2, window.innerWidth - 130));
    dotTooltipEl.style.left = `${Math.round(left)}px`;
    dotTooltipEl.style.top = `${Math.round(rect.top)}px`;
    dotTooltipEl.classList.add("is-visible");
  }

  function hideDotTooltip() {
    dotTooltipEl.classList.remove("is-visible");
  }

  document.addEventListener("mouseover", (e) => {
    const trigger = e.target instanceof Element ? e.target.closest(".email-dot-trigger") : null;
    if (trigger) showDotTooltip(trigger);
  });
  document.addEventListener("mouseout", (e) => {
    const trigger = e.target instanceof Element ? e.target.closest(".email-dot-trigger") : null;
    if (trigger) hideDotTooltip();
  });
  document.addEventListener("focusin", (e) => {
    const trigger = e.target instanceof Element ? e.target.closest(".email-dot-trigger") : null;
    if (trigger) showDotTooltip(trigger);
  });
  document.addEventListener("focusout", (e) => {
    const trigger = e.target instanceof Element ? e.target.closest(".email-dot-trigger") : null;
    if (trigger) hideDotTooltip();
  });

  searchInput?.addEventListener("input", () => applyFilters(true));

  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const copyBtn = target.closest(".copy-email-btn");
    if (copyBtn) {
      const email = copyBtn.getAttribute("data-copy-email") || "";
      if (email && navigator.clipboard) {
        navigator.clipboard.writeText(email).catch(() => {});
        copyBtn.classList.add("is-copied");
        setTimeout(() => copyBtn.classList.remove("is-copied"), 1200);
      }
      return;
    }

    const outreachTrigger = target.closest("[data-open-outreach]");
    const drawerTrigger = target.closest("[data-open-drawer]");
    if (outreachTrigger || drawerTrigger) {
      const leadId = (outreachTrigger || drawerTrigger).getAttribute(
        outreachTrigger ? "data-open-outreach" : "data-open-drawer"
      );
      const lead = leadsData.find((l) => l.id === leadId);
      if (!lead || !drawerBackdrop) return;
      const preferredTab = outreachTrigger ? "outreach" : "sheet";
      const preferredChannel = outreachTrigger?.getAttribute("data-outreach-channel") || "email";
      openLeadDrawer(lead, preferredTab, preferredChannel);
      return;
    }

    const clickedRow = target.closest("#people-tbody .leads-row");
    if (
      clickedRow &&
      !target.closest(
        "a, button, input, select, textarea, label, .row-status-dropdown, .row-status-menu, .lead-clickup-pill, .copy-email-btn, .email-dot-trigger"
      )
    ) {
      const leadId = clickedRow.getAttribute("data-lead-id");
      const lead = leadsData.find((l) => l.id === leadId);
      if (lead && drawerBackdrop) {
        openLeadDrawer(lead, "sheet", "email");
        return;
      }
    }

    const closeModalId = target.closest("[data-close-modal]")?.getAttribute("data-close-modal");
    if (closeModalId) {
      const modal = document.getElementById(closeModalId);
      if (modal) modal.hidden = true;
    }
  });

  const updateBulkBar = initBulkSelection?.({
    rowCheckboxes,
    selectAllCheckbox,
    bulkBar,
    bulkCount,
    clearBtn: document.getElementById("bulk-clear-btn"),
  }) || (() => {});

  let outreachTemplates = Array.isArray(initialTemplates) ? initialTemplates : [];
  let activeLead = null;
  let activeDrawerTab = "outreach";
  let activeChannel = "email";

  const drawerEyebrow = document.getElementById("drawer-eyebrow");
  const drawerTabBtns = Array.from(document.querySelectorAll("[data-drawer-tab]"));
  const drawerOutreachPanel = document.getElementById("drawer-tab-outreach");
  const drawerSheetPanel = document.getElementById("drawer-tab-sheet");
  window.showLeadsToast = (message, { isError = false, durationMs = 2200 } = {}) => {
    const toast = document.getElementById("undo-redo-toast");
    if (!toast) return;
    toast.textContent = String(message || "");
    toast.classList.toggle("is-error", Boolean(isError));
    toast.classList.add("is-visible");
    window.clearTimeout(toast._hideTimer);
    toast._hideTimer = window.setTimeout(() => {
      toast.classList.remove("is-visible");
    }, durationMs);
  };

  const drawerActivityPanel = document.getElementById("drawer-tab-activity");
  const statusPillBtns = Array.from(document.querySelectorAll("[data-status-val]"));
  const channelBtns = Array.from(document.querySelectorAll("[data-outreach-channel-btn]"));
  const templateSelect = document.getElementById("outreach-template-select");
  const tplDropdown = document.getElementById("outreach-dropdown");
  const tplDropdownTrigger = document.getElementById("outreach-dropdown-trigger");
  const tplDropdownLabel = document.getElementById("outreach-dropdown-label");
  const tplDropdownMenu = document.getElementById("outreach-dropdown-menu");
  const emailUnifiedWrap = document.getElementById("outreach-email-unified");
  const whatsappWrap = document.getElementById("outreach-whatsapp-wrap");
  const fromDropdown = document.getElementById("from-mailbox-dropdown");
  const fromTrigger = document.getElementById("from-mailbox-trigger");
  const fromLabel = document.getElementById("from-mailbox-label");
  const fromMenu = document.getElementById("from-mailbox-menu");
  const mailboxModalBackdrop = document.getElementById("mailbox-modal-backdrop");
  const mailboxModalClose = document.getElementById("mailbox-modal-close");
  const mbProviderTabs = Array.from(document.querySelectorAll("[data-mb-provider]"));
  const mbSectionGmail = document.getElementById("mb-section-gmail");
  const mbSectionResend = document.getElementById("mb-section-resend");
  const mbFieldGmail = document.getElementById("mb-field-gmail");
  const mbFieldResend = document.getElementById("mb-field-resend");
  const mbDisplayName = document.getElementById("mb-display-name");
  const mbEmail = document.getElementById("mb-email");
  const mbAppPassword = document.getElementById("mb-app-password");
  const mbResendKey = document.getElementById("mb-resend-key");
  const mbSaveBtn = document.getElementById("mb-save-btn");
  const mbSaveLabel = document.getElementById("mb-save-label");
  const mbFeedback = document.getElementById("mb-feedback");
  let outreachMailboxes = Array.isArray(initialMailboxes) ? initialMailboxes : [];
  let selectedMailboxId = outreachMailboxes[0]?.id || "";
  let activeMbProvider = "gmail";

  let editingMailboxId = null;

  function renderMailboxDropdown() {
    const active = outreachMailboxes.find((m) => m.id === selectedMailboxId) || outreachMailboxes[0];
    if (active) selectedMailboxId = active.id;
    if (fromLabel) {
      fromLabel.textContent = active
        ? `${active.displayName} <${active.email}>`
        : "No sender account connected (click to add)";
    }
    if (!fromMenu) return;
    const itemsHtml = outreachMailboxes
      .map((m) => {
        if (editingMailboxId === m.id) {
          return `<div class="from-mailbox-edit-row" data-mb-edit-row="${m.id}">
            <input type="text" class="outreach-input from-mailbox-edit-input" data-mb-rename-input="${m.id}" value="${m.displayName.replace(/"/g, "&quot;")}" placeholder="Sender name" />
            <button type="button" class="cms-btn cms-btn--save from-mailbox-edit-save" data-mb-rename-save="${m.id}">Save</button>
            <button type="button" class="cms-btn from-mailbox-edit-cancel" data-mb-rename-cancel="${m.id}">Cancel</button>
          </div>`;
        }
        const isSel = m.id === selectedMailboxId;
        const badge = m.provider === "resend" ? "Resend" : "Gmail";
        return `<div class="from-mailbox-row ${isSel ? "is-selected" : ""}">
          <button type="button" class="outreach-dropdown-option from-mailbox-option ${isSel ? "is-selected" : ""}" data-mb-id="${m.id}" role="option">
            <span class="from-mailbox-option-main">${m.displayName} &lt;${m.email}&gt;</span>
            <span class="from-mailbox-option-badge">${badge}</span>
          </button>
          <div class="from-mailbox-row-actions">
            <button type="button" class="from-mailbox-icon-btn" data-mb-edit="${m.id}" aria-label="Edit sender name">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
            </button>
            <button type="button" class="from-mailbox-icon-btn is-danger" data-mb-del="${m.id}" aria-label="Remove email account">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
            </button>
          </div>
        </div>`;
      })
      .join("");
    fromMenu.innerHTML = `${itemsHtml}
      <div class="from-mailbox-divider"></div>
      <button type="button" class="outreach-dropdown-option from-mailbox-add-btn" id="open-add-mailbox-btn">+ Add Email Account</button>`;

    fromMenu.querySelectorAll("[data-mb-id]").forEach((opt) => {
      opt.addEventListener("click", () => {
        selectedMailboxId = opt.getAttribute("data-mb-id") || "";
        toggleDropdownAnimated(fromDropdown, fromMenu, fromTrigger, false);
        renderMailboxDropdown();
      });
    });

    fromMenu.querySelectorAll("[data-mb-edit]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        editingMailboxId = btn.getAttribute("data-mb-edit") || null;
        renderMailboxDropdown();
        const inp = fromMenu.querySelector(`[data-mb-rename-input="${editingMailboxId}"]`);
        inp?.focus();
        inp?.select();
      });
    });

    fromMenu.querySelectorAll("[data-mb-rename-cancel]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        editingMailboxId = null;
        renderMailboxDropdown();
      });
    });

    fromMenu.querySelectorAll("[data-mb-rename-save]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const id = btn.getAttribute("data-mb-rename-save") || "";
        const inp = fromMenu.querySelector(`[data-mb-rename-input="${id}"]`);
        const displayName = (inp?.value || "").trim();
        if (!id || !displayName) return;
        try {
          const res = await fetch("/api/leads/mailboxes", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id, displayName }),
          });
          const data = await res.json();
          if (res.ok && Array.isArray(data.mailboxes)) {
            outreachMailboxes = data.mailboxes;
          }
        } catch {}
        editingMailboxId = null;
        renderMailboxDropdown();
      });
    });

    fromMenu.querySelectorAll("[data-mb-rename-input]").forEach((inp) => {
      inp.addEventListener("click", (e) => e.stopPropagation());
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          const id = inp.getAttribute("data-mb-rename-input");
          fromMenu.querySelector(`[data-mb-rename-save="${id}"]`)?.click();
        } else if (e.key === "Escape") {
          editingMailboxId = null;
          renderMailboxDropdown();
        }
      });
    });

    fromMenu.querySelectorAll("[data-mb-del]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const id = btn.getAttribute("data-mb-del") || "";
        if (!id) return;
        try {
          const res = await fetch("/api/leads/mailboxes", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id }),
          });
          const data = await res.json();
          if (res.ok && Array.isArray(data.mailboxes)) {
            outreachMailboxes = data.mailboxes;
            if (selectedMailboxId === id) {
              selectedMailboxId = outreachMailboxes[0]?.id || "";
            }
            renderMailboxDropdown();
          }
        } catch {}
      });
    });

    document.getElementById("open-add-mailbox-btn")?.addEventListener("click", () => {
      toggleDropdownAnimated(fromDropdown, fromMenu, fromTrigger, false);
      openMailboxModal();
    });
  }

  function setMbProvider(provider) {
    activeMbProvider = provider === "resend" ? "resend" : "gmail";
    mbProviderTabs.forEach((t) => {
      const match = t.getAttribute("data-mb-provider") === activeMbProvider;
      t.classList.toggle("is-active", match);
      t.setAttribute("aria-selected", match ? "true" : "false");
    });
    mbSectionGmail?.setAttribute("data-open", activeMbProvider === "gmail" ? "true" : "false");
    mbSectionResend?.setAttribute("data-open", activeMbProvider === "resend" ? "true" : "false");
    mbFieldGmail?.setAttribute("data-open", activeMbProvider === "gmail" ? "true" : "false");
    mbFieldResend?.setAttribute("data-open", activeMbProvider === "resend" ? "true" : "false");
  }

  function openMailboxModal() {
    if (!mailboxModalBackdrop) return;
    if (mbFeedback) mbFeedback.textContent = "";
    if (mbAppPassword) mbAppPassword.value = "";
    if (mbResendKey) mbResendKey.value = "";
    setMbProvider("gmail");
    mailboxModalBackdrop.hidden = false;
    requestAnimationFrame(() => {
      const mbBar = mailboxModalBackdrop.querySelector(".mailbox-cms-tabs");
      if (mbBar) delete mbBar.dataset.cmsTabsReady;
      window.__adaptifInitTabs?.();
      window.dispatchEvent(new Event("resize"));
    });
    mbEmail?.focus();
  }

  function closeMailboxModal() {
    if (mailboxModalBackdrop) mailboxModalBackdrop.hidden = true;
  }

  fromTrigger?.addEventListener("click", () => {
    if (!fromMenu) return;
    const nextOpen = fromMenu.hidden || !fromMenu.classList.contains("is-open");
    toggleDropdownAnimated(fromDropdown, fromMenu, fromTrigger, nextOpen);
  });

  bindDropdownKeyboard({
    trigger: fromTrigger,
    menu: fromMenu,
    isOpen: () => Boolean(fromMenu && !fromMenu.hidden && fromMenu.classList.contains("is-open")),
    toggleOpen: (open) => toggleDropdownAnimated(fromDropdown, fromMenu, fromTrigger, open),
  });

  document.getElementById("people-tbody")?.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (!target.classList.contains("leads-row")) return;
    e.preventDefault();
    const leadId = target.getAttribute("data-lead-id");
    const lead = leadsData.find((l) => l.id === leadId);
    if (lead && drawerBackdrop) {
      openLeadDrawer(lead, "sheet", "email");
    }
  });

  document.addEventListener("click", (e) => {
    if (fromDropdown && !fromDropdown.contains(e.target) && fromMenu && !fromMenu.hidden) {
      editingMailboxId = null;
      toggleDropdownAnimated(fromDropdown, fromMenu, fromTrigger, false);
    }
    if (tplDropdown && !tplDropdown.contains(e.target) && tplDropdownMenu && !tplDropdownMenu.hidden) {
      toggleDropdownAnimated(tplDropdown, tplDropdownMenu, tplDropdownTrigger, false);
    }
  });

  mbProviderTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      setMbProvider(tab.getAttribute("data-mb-provider") || "gmail");
    });
  });

  mailboxModalClose?.addEventListener("click", closeMailboxModal);
  mailboxModalBackdrop?.addEventListener("click", (e) => {
    if (e.target === mailboxModalBackdrop) closeMailboxModal();
  });

  mbSaveBtn?.addEventListener("click", async () => {
    const displayName = (mbDisplayName?.value || "").trim() || "Valentina Lugo";
    const email = (mbEmail?.value || "").trim();
    const appPassword = (mbAppPassword?.value || "").trim();
    const resendApiKey = (mbResendKey?.value || "").trim();
    if (mbFeedback) mbFeedback.textContent = "Verifying connection...";
    if (mbSaveLabel) mbSaveLabel.textContent = "Verifying...";
    try {
      const res = await fetch("/api/leads/mailboxes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          email,
          provider: activeMbProvider,
          appPassword,
          resendApiKey,
        }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.mailboxes)) {
        outreachMailboxes = data.mailboxes;
        selectedMailboxId = data.selectedId || outreachMailboxes[0]?.id || "";
        renderMailboxDropdown();
        if (mbFeedback) mbFeedback.textContent = "Connected & verified!";
        setTimeout(() => {
          closeMailboxModal();
        }, 700);
      } else if (mbFeedback) {
        mbFeedback.textContent = data.error || "Verification failed";
      }
    } catch {
      if (mbFeedback) mbFeedback.textContent = "Network error";
    } finally {
      if (mbSaveLabel) mbSaveLabel.textContent = "Verify & Connect Account";
    }
  });

  renderMailboxDropdown();
  const toInput = document.getElementById("outreach-to-input");
  const subjectInput = document.getElementById("outreach-subject-input");
  const bodyInput = document.getElementById("outreach-body-input");
  const emailRteSource = document.getElementById("outreach-email-rte-source");
  const previewSignalEl = document.getElementById("outreach-preview-signal");
  const previewCtaWrap = document.getElementById("outreach-preview-cta-wrap");
  const previewCtaBtn = document.getElementById("outreach-preview-cta-btn");
  const previewCtaText = document.getElementById("outreach-preview-cta-text");
  const ctaPopover = document.getElementById("outreach-cta-popover");
  const ctaDoneBtn = document.getElementById("outreach-cta-done-btn");
  const ctaEnabledInput = document.getElementById("outreach-cta-enabled");
  const ctaLabelInput = document.getElementById("outreach-cta-label");
  const ctaUrlInput = document.getElementById("outreach-cta-url");
  const drawerEl = document.getElementById("lead-drawer");

  previewCtaBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!ctaPopover) return;
    ctaPopover.hidden = !ctaPopover.hidden;
    if (!ctaPopover.hidden) ctaLabelInput?.focus();
  });

  ctaDoneBtn?.addEventListener("click", () => {
    if (ctaPopover) ctaPopover.hidden = true;
  });

  document.getElementById("people-tbody")?.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (!target.classList.contains("leads-row")) return;
    e.preventDefault();
    const leadId = target.getAttribute("data-lead-id");
    const lead = leadsData.find((l) => l.id === leadId);
    if (lead && drawerBackdrop) {
      openLeadDrawer(lead, "sheet", "email");
    }
  });

  document.addEventListener("click", (e) => {
    if (ctaPopover && !ctaPopover.hidden && previewCtaWrap && !previewCtaWrap.contains(e.target)) {
      ctaPopover.hidden = true;
    }
  });

  let outreachSignature = initialSignature || {
    name: "Valentina Lugo",
    website: "adaptif-lab.com",
    role: "CEO",
    instagramUrl: "https://www.instagram.com/adaptif.lab/",
    facebookUrl: "https://www.facebook.com/adaptif.lab/",
    xUrl: "https://x.com/adaptif_lab",
    behanceUrl: "https://www.behance.net/adaptif-lab",
  };
  const sigEditName = document.getElementById("sig-edit-name");
  const sigEditWebsite = document.getElementById("sig-edit-website");
  const sigEditRole = document.getElementById("sig-edit-role");
  const sigSocialBtns = Array.from(document.querySelectorAll("[data-sig-social]"));
  const sigSocialBar = document.getElementById("sig-social-bar");
  const sigSocialBarLabel = document.getElementById("sig-social-bar-label");
  const sigSocialUrlInput = document.getElementById("sig-social-url-input");
  const sigSocialSaveBtn = document.getElementById("sig-social-save-btn");
  const sigSocialCloseBtn = document.getElementById("sig-social-close-btn");
  let activeSigSocialKey = null;

  function renderSignatureCard() {
    if (sigEditName && document.activeElement !== sigEditName) {
      const parts = String(outreachSignature.name || "Valentina Lugo").trim().split(/\s+/);
      const first = parts[0] || "Valentina";
      const rest = parts.slice(1).join(" ");
      sigEditName.innerHTML = `<span class="outreach-email-sig-first"></span>${rest ? ' <span class="outreach-email-sig-last"></span>' : ""}`;
      const fEl = sigEditName.querySelector(".outreach-email-sig-first");
      const lEl = sigEditName.querySelector(".outreach-email-sig-last");
      if (fEl) fEl.textContent = first;
      if (lEl) lEl.textContent = rest;
    }
    if (sigEditWebsite && document.activeElement !== sigEditWebsite) {
      sigEditWebsite.textContent = outreachSignature.website || "adaptif-lab.com";
    }
    if (sigEditRole && document.activeElement !== sigEditRole) {
      sigEditRole.textContent = outreachSignature.role || "CEO";
    }
  }

  async function persistSignature(partial) {
    outreachSignature = { ...outreachSignature, ...partial };
    try {
      const res = await fetch("/api/leads/signature", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ signature: outreachSignature }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.signature) outreachSignature = data.signature;
        if (outreachFeedback) {
          outreachFeedback.textContent = "Signature saved for all emails";
          setTimeout(() => {
            if (outreachFeedback.textContent === "Signature saved for all emails") {
              outreachFeedback.textContent = "";
            }
          }, 2200);
        }
      }
    } catch {}
    renderSignatureCard();
  }

  sigEditName?.addEventListener("blur", () => {
    const val = (sigEditName.textContent || "").replace(/\s+/g, " ").trim();
    if (val && val !== outreachSignature.name) {
      persistSignature({ name: val });
    } else {
      renderSignatureCard();
    }
  });
  sigEditName?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      sigEditName.blur();
    }
  });

  sigEditWebsite?.addEventListener("blur", () => {
    const val = (sigEditWebsite.textContent || "").trim().replace(/^https?:\/\//i, "");
    if (val && val !== outreachSignature.website) {
      persistSignature({ website: val });
    } else {
      renderSignatureCard();
    }
  });
  sigEditWebsite?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      sigEditWebsite.blur();
    }
  });

  sigEditRole?.addEventListener("blur", () => {
    const val = (sigEditRole.textContent || "").trim();
    if (val && val !== outreachSignature.role) {
      persistSignature({ role: val });
    } else {
      renderSignatureCard();
    }
  });
  sigEditRole?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      sigEditRole.blur();
    }
  });

  sigSocialBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-sig-social");
      const label = btn.getAttribute("data-sig-label") || "Social URL";
      if (!key || !sigSocialBar || !sigSocialUrlInput) return;
      activeSigSocialKey = key;
      sigSocialBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
      if (sigSocialBarLabel) sigSocialBarLabel.textContent = label;
      sigSocialUrlInput.value = outreachSignature[key] || "";
      sigSocialBar.hidden = false;
      sigSocialUrlInput.focus();
      sigSocialUrlInput.select();
    });
  });

  sigSocialSaveBtn?.addEventListener("click", () => {
    if (!activeSigSocialKey || !sigSocialUrlInput) return;
    const nextUrl = sigSocialUrlInput.value.trim();
    persistSignature({ [activeSigSocialKey]: nextUrl });
    if (sigSocialBar) sigSocialBar.hidden = true;
    sigSocialBtns.forEach((b) => b.classList.remove("is-active"));
    activeSigSocialKey = null;
  });

  sigSocialCloseBtn?.addEventListener("click", () => {
    if (sigSocialBar) sigSocialBar.hidden = true;
    sigSocialBtns.forEach((b) => b.classList.remove("is-active"));
    activeSigSocialKey = null;
  });

  renderSignatureCard();
  const signalPill = document.getElementById("outreach-signal-pill");
  const sendBtn = document.getElementById("outreach-send-btn");
  const handleComposerSendShortcut = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      sendBtn?.click();
    }
  };
  document.getElementById("outreach-email-unified")?.addEventListener("keydown", handleComposerSendShortcut);
  document.getElementById("outreach-body-input")?.addEventListener("keydown", handleComposerSendShortcut);
  const sendLabel = document.getElementById("outreach-send-label");
  const copyMsgBtn = document.getElementById("outreach-copy-btn");
  const copyMsgLabel = document.getElementById("outreach-copy-label");
  const outreachFeedback = document.getElementById("outreach-feedback");

  const {
    updateEmailStatsUI,
    loadStatsForSelectedPeriod,
    closeAllStatsPeriodDropdowns,
    clearStatFilter,
  } = initEmailStats({
    onStatFilterChange: (key) => {
      activeStatCardFilter = key || null;
      if (key && currentView !== "people") {
        const peopleTab = viewTabs.find((t) => t.getAttribute("data-view") === "people");
        peopleTab?.click();
      }
      applyFilters(true);
      if (key) {
        peopleWrap?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    },
  });
  clearEmailStatFilter = clearStatFilter;

  document.getElementById("people-tbody")?.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (!target.classList.contains("leads-row")) return;
    e.preventDefault();
    const leadId = target.getAttribute("data-lead-id");
    const lead = leadsData.find((l) => l.id === leadId);
    if (lead && drawerBackdrop) {
      openLeadDrawer(lead, "sheet", "email");
    }
  });


  function selectTemplateById(tplId) {
    if (!templateSelect) return;
    templateSelect.value = tplId;
    const chosen = outreachTemplates.find((t) => t.id === tplId);
    if (tplDropdownLabel && chosen) tplDropdownLabel.textContent = chosen.name;
    if (tplDropdownMenu) {
      tplDropdownMenu.querySelectorAll(".outreach-dropdown-option").forEach((opt) => {
        opt.classList.toggle("is-selected", opt.getAttribute("data-tpl-id") === tplId);
      });
    }
    renderOutreachDraft();
  }

  function syncTemplateSelect() {
    if (!templateSelect) return;
    const templateChannel = activeChannel === "sms" ? "whatsapp" : activeChannel;
    const matching = outreachTemplates.filter((t) => t.channel === templateChannel);
    const list = matching.length > 0 ? matching : outreachTemplates;
    const firstId = list[0]?.id || "";
    templateSelect.value = firstId;
    if (tplDropdownLabel) tplDropdownLabel.textContent = list[0]?.name || "Select template";
    if (tplDropdownMenu) {
      tplDropdownMenu.innerHTML = list
        .map(
          (t) =>
            `<button type="button" class="outreach-dropdown-option ${t.id === firstId ? "is-selected" : ""}" data-tpl-id="${t.id}" role="option">${t.name}</button>`
        )
        .join("");
      tplDropdownMenu.querySelectorAll(".outreach-dropdown-option").forEach((opt) => {
          opt.addEventListener("click", () => {
          const id = opt.getAttribute("data-tpl-id") || "";
          selectTemplateById(id);
          toggleDropdownAnimated(tplDropdown, tplDropdownMenu, tplDropdownTrigger, false);
        });
      });
    }
    renderOutreachDraft();
  }

  tplDropdownTrigger?.addEventListener("click", () => {
    if (!tplDropdownMenu) return;
    const nextOpen = tplDropdownMenu.hidden || !tplDropdownMenu.classList.contains("is-open");
    toggleDropdownAnimated(tplDropdown, tplDropdownMenu, tplDropdownTrigger, nextOpen);
  });

  bindDropdownKeyboard({
    trigger: tplDropdownTrigger,
    menu: tplDropdownMenu,
    isOpen: () => Boolean(tplDropdownMenu && !tplDropdownMenu.hidden && tplDropdownMenu.classList.contains("is-open")),
    toggleOpen: (open) => toggleDropdownAnimated(tplDropdown, tplDropdownMenu, tplDropdownTrigger, open),
  });

  function getEmailHelpers() {
    return window.__adaptifEmail || {
      plainTextToRichHtml: (txt) => `<p>${String(txt || "").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>")}</p>`,
      richHtmlToPlainText: (html) => String(html || "").replace(/<[^>]+>/g, ""),
      buildOutreachEmailHtml: ({ bodyHtml }) => bodyHtml,
    };
  }

  let pendingWarningAction = null;

  function updateOutreachChannelWarnings() {
    const box = document.getElementById("outreach-config-warning");
    const textEl = document.getElementById("outreach-config-warning-text");
    const actionBtn = document.getElementById("outreach-config-warning-action");
    if (!box || !textEl || !actionBtn) return;

    const showWarning = (msg, actionLabel = "", onAction = null) => {
      textEl.textContent = msg;
      pendingWarningAction = onAction;
      if (actionLabel && typeof onAction === "function") {
        actionBtn.textContent = actionLabel;
        actionBtn.hidden = false;
      } else {
        actionBtn.hidden = true;
      }
      box.hidden = false;
    };

    const leadEmail = (toInput?.value || activeLead?.email || "").trim();
    const leadPhone = (activeLead?.phone || "").trim();
    const senderPhone = (
      document.getElementById("setting-wa-phone")?.value ||
      initialSettings?.whatsappConfig?.senderPhone ||
      ""
    ).trim();
    const activeMb = outreachMailboxes.find((m) => m.id === selectedMailboxId) || outreachMailboxes[0];
    const hasConfiguredMailbox = outreachMailboxes.some((m) => m.configured !== false) && activeMb?.configured !== false;

    const openWhatsAppSettings = () => {
      const settingsBackdrop = document.getElementById("settings-modal-backdrop");
      if (settingsBackdrop) settingsBackdrop.hidden = false;
      const searchEl = document.getElementById("settings-search-input");
      if (searchEl instanceof HTMLInputElement && searchEl.value) {
        searchEl.value = "";
        searchEl.dispatchEvent(new Event("input"));
      }
      requestAnimationFrame(() => {
        document.querySelector('[data-settings-band="whatsapp"]')?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    };

    if (activeChannel === "email") {
      if (!hasConfiguredMailbox) {
        showWarning(
          "No sending mailbox configured yet.",
          "Add Mailbox",
          () => document.getElementById("mailbox-modal-backdrop")?.removeAttribute("hidden")
        );
        return;
      }
      if (!leadEmail || !leadEmail.includes("@")) {
        showWarning("No email yet. Add one or scan the site.");
        return;
      }
      if (isGenericEmail(leadEmail)) {
        showWarning(
          "Generic inbox. Direct emails get higher replies.",
          "Scan Site",
          () => {
            const scanBtn = document.querySelector(`[data-scan-lead="${activeLead?.id || ""}"], #drawer-scan-btn`);
            if (scanBtn instanceof HTMLElement) scanBtn.click();
          }
        );
        return;
      }
    } else if (activeChannel === "whatsapp") {
      if (!leadPhone && !senderPhone) {
        showWarning(
          "No lead phone or WhatsApp sender configured.",
          "Configure WhatsApp",
          openWhatsAppSettings
        );
        return;
      }
      if (!leadPhone) {
        showWarning("No phone number on this lead for WhatsApp.");
        return;
      }
      if (!senderPhone) {
        showWarning(
          "WhatsApp sender number is not configured.",
          "Configure WhatsApp",
          openWhatsAppSettings
        );
        return;
      }
    } else if (activeChannel === "sms") {
      if (!leadPhone) {
        showWarning("No phone number on this lead for SMS.");
        return;
      }
      if (!senderPhone) {
        showWarning(
          "No sender number. Opens your default Messages app.",
          "Configure Phone",
          openWhatsAppSettings
        );
        return;
      }
    }

    pendingWarningAction = null;
    box.hidden = true;
  }

  document.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    if (!drawerBackdrop?.classList.contains("is-open")) return;
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    const active = document.activeElement;
    if (
      active instanceof HTMLInputElement ||
      active instanceof HTMLTextAreaElement ||
      active instanceof HTMLSelectElement ||
      (active instanceof HTMLElement && active.isContentEditable)
    ) {
      return;
    }
    e.preventDefault();
    if (typeof stepDrawerLead === "function") {
      stepDrawerLead(e.key === "ArrowLeft" ? -1 : 1);
    }
  });

  document.getElementById("outreach-config-warning-action")?.addEventListener("click", () => {
    if (typeof pendingWarningAction === "function") pendingWarningAction();
  });

  function syncOutreachSendState() {
    if (!(sendBtn instanceof HTMLButtonElement)) return;
    const bodyPlain = typeof getCurrentEmailContent === "function" ? getCurrentEmailContent().plain : (bodyInput?.value || "");
    const ok = canSendOutreachMessage
      ? canSendOutreachMessage({
          channel: activeChannel,
          toValue: toInput?.value || "",
          leadEmail: activeLead?.email || "",
          bodyPlain,
        })
      : true;
    sendBtn.disabled = !ok;
    const badgeEl = document.getElementById("outreach-to-status-badge");
    if (badgeEl && syncRecipientEmailBadge) {
      syncRecipientEmailBadge(badgeEl, activeLead?.emailStatus);
    }
    const counterEl = document.getElementById("outreach-char-counter");
    if (counterEl && formatOutreachCharCounter && activeChannel !== "email") {
      counterEl.textContent = formatOutreachCharCounter(activeChannel, bodyInput?.value || "");
    }
    const syncHint = document.getElementById("outreach-to-sync-hint");
    if (syncHint) {
      const typed = (toInput?.value || "").trim().toLowerCase();
      const saved = (activeLead?.email || "").trim().toLowerCase();
      const showHint = activeChannel === "email" && Boolean(typed) && typed.includes("@") && typed !== saved;
      syncHint.hidden = !showHint;
    }
  }

  document.getElementById("outreach-to-sync-btn")?.addEventListener("click", async () => {
    if (!activeLead) return;
    const nextEmail = (toInput?.value || "").trim();
    if (!nextEmail || !nextEmail.includes("@")) return;
    const btn = document.getElementById("outreach-to-sync-btn");
    if (btn instanceof HTMLButtonElement) btn.disabled = true;
    try {
      const res = await fetch("/api/leads/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          leadId: activeLead.id,
          patch: { email: nextEmail },
        }),
      });
      const data = await res.json();
      if (res.ok && data?.ok && data?.lead) {
        const idx = leadsData.findIndex((l) => l.id === data.lead.id);
        if (idx >= 0) leadsData[idx] = data.lead;
        activeLead = data.lead;
        const editEmail = document.getElementById("edit-lead-email");
        if (editEmail instanceof HTMLInputElement) editEmail.value = data.lead.email || "";
        if (typeof syncLeadRowInTable === "function") syncLeadRowInTable(data.lead);
        if (typeof flashDrawerHeadSaved === "function") flashDrawerHeadSaved("Saved");
        syncOutreachSendState();
      }
    } finally {
      if (btn instanceof HTMLButtonElement) btn.disabled = false;
    }
  });

  function syncOutreachDraftBadge() {
    const statusEl = document.getElementById("outreach-draft-status");
    const labelEl = document.getElementById("outreach-draft-label");
    const discardBtn = document.getElementById("outreach-discard-draft-btn");
    const undoBtn = document.getElementById("outreach-undo-draft-btn");
    if (!statusEl) return;
    const saved = activeLead ? loadOutreachDraftSession?.(activeLead.id, activeChannel) : null;
    const canUndo = !saved && activeLead ? hasDiscardedOutreachDraft(activeLead.id, activeChannel) : false;
    if (!saved && !canUndo) {
      statusEl.hidden = true;
      return;
    }
    statusEl.hidden = false;
    if (labelEl) labelEl.textContent = saved ? "Draft" : "Discarded";
    if (discardBtn) discardBtn.hidden = !saved;
    if (undoBtn) undoBtn.hidden = !canUndo;
  }

  function persistActiveOutreachDraft() {
    if (!activeLead) return;
    const bodyPlain = typeof getCurrentEmailContent === "function" ? getCurrentEmailContent().plain : (bodyInput?.value || "");
    saveOutreachDraftSession?.(activeLead.id, activeChannel, {
      subject: subjectInput?.value || "",
      body: bodyPlain,
    });
    syncOutreachDraftBadge();
    syncOutreachSendState();
  }

  document.getElementById("outreach-discard-draft-btn")?.addEventListener("click", () => {
    if (!activeLead) return;
    discardAndStashOutreachDraft(activeLead.id, activeChannel);
    renderOutreachDraft();
    syncOutreachDraftBadge();
  });

  document.getElementById("outreach-undo-draft-btn")?.addEventListener("click", () => {
    if (!activeLead) return;
    const restored = restoreDiscardedOutreachDraft(activeLead.id, activeChannel);
    if (!restored) return;
    renderOutreachDraft();
    syncOutreachDraftBadge();
    syncOutreachSendState();
  });

  toInput?.addEventListener("input", () => {
    if (activeChannel === "email") updateOutreachChannelWarnings();
    syncOutreachSendState();
  });
  subjectInput?.addEventListener("input", persistActiveOutreachDraft);
  bodyInput?.addEventListener("input", persistActiveOutreachDraft);
  document.getElementById("outreach-email-unified")?.addEventListener("input", persistActiveOutreachDraft);

  function syncDrawerLayout() {
    try {
      localStorage.setItem("adaptif_leads_last_channel", activeChannel);
    } catch {}
    const isEmailOutreach = activeChannel === "email";
    if (emailUnifiedWrap) emailUnifiedWrap.hidden = !isEmailOutreach;
    if (whatsappWrap) whatsappWrap.hidden = isEmailOutreach;
    const msgLabel = document.getElementById("outreach-message-label");
    if (msgLabel) {
      msgLabel.textContent = activeChannel === "sms" ? "SMS Message" : "WhatsApp Message";
    }
    if (drawerEl) {
      drawerEl.classList.add("leads-drawer--wide");
    }
    updateOutreachChannelWarnings();
    syncOutreachSendState();
  }

  function syncPreviewMetaAndCta() {
    if (!activeLead) return;
    if (toInput) {
      toInput.value = activeLead.email || "";
    }
    if (previewSignalEl) {
      previewSignalEl.textContent = (activeLead.reasons && activeLead.reasons[0]) || "Signal";
    }
    const ctaOn = Boolean(ctaEnabledInput?.checked);
    const ctaLabel = (ctaLabelInput?.value || "").trim() || "Book a 15-min call";
    const ctaUrl = (ctaUrlInput?.value || "").trim() || "https://adaptif.co/book-call";
    if (previewCtaBtn) previewCtaBtn.classList.toggle("is-disabled-cta", !ctaOn);
    if (previewCtaText) previewCtaText.textContent = ctaLabel;
    if (previewCtaBtn) previewCtaBtn.setAttribute("data-cta-url", ctaUrl);
  }

  ctaEnabledInput?.addEventListener("change", syncPreviewMetaAndCta);
  ctaLabelInput?.addEventListener("input", syncPreviewMetaAndCta);
  ctaUrlInput?.addEventListener("input", syncPreviewMetaAndCta);

  function renderOutreachDraft() {
    if (!activeLead) return;
    const savedDraft = loadOutreachDraftSession?.(activeLead.id, activeChannel);
    const tpl = outreachTemplates.find((t) => t.id === templateSelect?.value) || outreachTemplates[0];
    if (!tpl && !savedDraft) return;
    const filledSubject = savedDraft ? savedDraft.subject : fillVariables(tpl?.subject || "", activeLead);
    const filledBody = savedDraft ? savedDraft.body : fillVariables(tpl?.body || "", activeLead);
    syncOutreachDraftBadge();
    if (subjectInput) subjectInput.value = filledSubject;
    if (bodyInput) bodyInput.value = filledBody;
    if (emailRteSource) {
      const { plainTextToRichHtml } = getEmailHelpers();
      const richHtml = plainTextToRichHtml(filledBody);
      if (window.AdaptifRichText) {
        window.AdaptifRichText.initAll(drawerOutreachPanel || document);
        window.AdaptifRichText.setFieldValue(emailRteSource, richHtml);
      } else {
        emailRteSource.value = richHtml;
      }
    }
    if (sendLabel) {
      sendLabel.textContent =
        activeChannel === "whatsapp"
          ? "Send WhatsApp"
          : activeChannel === "sms"
          ? "Send SMS"
          : "Send Email";
    }
    syncDrawerLayout();
    syncPreviewMetaAndCta();
    syncOutreachSendState();
  }

  function setDrawerTab(tab) {
    activeDrawerTab = tab === "sheet" ? "sheet" : tab === "activity" ? "activity" : "outreach";
    drawerTabBtns.forEach((btn) => {
      const isMatch = btn.getAttribute("data-drawer-tab") === activeDrawerTab;
      btn.classList.toggle("is-active", isMatch);
      btn.setAttribute("aria-selected", isMatch ? "true" : "false");
    });
    if (drawerOutreachPanel) drawerOutreachPanel.hidden = activeDrawerTab !== "outreach";
    if (drawerSheetPanel) drawerSheetPanel.hidden = activeDrawerTab !== "sheet";
    if (drawerActivityPanel) drawerActivityPanel.hidden = activeDrawerTab !== "activity";
    if (activeDrawerTab === "activity" && window.AdaptifRichText) {
      window.AdaptifRichText.initAll(drawerActivityPanel || document);
    }
    if (drawerEyebrow) {
      drawerEyebrow.textContent =
        activeDrawerTab === "outreach"
          ? "Signal-Aware Outreach"
          : activeDrawerTab === "activity"
          ? "Lead Activity History"
          : "Lead Technical Sheet";
    }
    syncDrawerLayout();
  }

  function syncPipelineStatusPills(status) {
    const current = status || "new";
    const trig = document.getElementById("drawer-status-trigger");
    const lbl = document.getElementById("drawer-status-label");
    const menu = document.getElementById("drawer-status-menu");
    if (trig) {
      trig.className = `outreach-dropdown-trigger drawer-status-trigger row-status-trigger--${current}`;
    }
    if (lbl) {
      lbl.textContent = STATUS_LABELS[current] || current;
    }
    menu?.querySelectorAll(".outreach-dropdown-option[data-status-val]").forEach((opt) => {
      opt.classList.toggle("is-selected", opt.getAttribute("data-status-val") === current);
    });
  }

  function buildWhatsAppHref(rawPhone, messageText) {
    const waCfg = initialSettings?.whatsappConfig || {};
    const raw = String(rawPhone || "").trim();
    let digits = raw.replace(/\D/g, "");
    if (!digits) return "#";
    if (!raw.startsWith("+") && digits.length <= 10) {
      const ccDigits = String(waCfg.defaultCountryCode || "+1").replace(/\D/g, "");
      if (ccDigits && !digits.startsWith(ccDigits)) {
        digits = `${ccDigits}${digits}`;
      }
    }
    const openMode = document.getElementById("setting-wa-open-mode")?.value || waCfg.openMode || "wa_web";
    const encoded = encodeURIComponent(messageText || "");
    return openMode === "wa_app"
      ? `whatsapp://send?phone=${digits}&text=${encoded}`
      : `https://wa.me/${digits}?text=${encoded}`;
  }

  let loadedActivityLogs = [];
  let activeActivityFilter = "all";
  const activitySearchInput = document.getElementById("drawer-activity-search");
  const activitySearchClear = document.getElementById("drawer-activity-search-clear");
  const activityFiltersWrap = document.getElementById("drawer-activity-filters");

  function renderActivityHistoryList() {
    renderActivityHistory?.({
      logs: loadedActivityLogs,
      activeFilter: activeActivityFilter,
      query: activitySearchInput?.value || "",
      statusLabels: STATUS_LABELS,
      listEl: document.getElementById("drawer-activity-list"),
      countEl: document.getElementById("drawer-activity-count"),
      filtersWrap: activityFiltersWrap,
      clearBtn: activitySearchClear,
    });
  }

  initActivityHistoryController?.({
    getActiveLead: () => activeLead,
    getLogs: () => loadedActivityLogs,
    setLogs: (next) => { loadedActivityLogs = next; },
    getActiveFilter: () => activeActivityFilter,
    setActiveFilter: (next) => { activeActivityFilter = next; },
    renderList: renderActivityHistoryList,
    setAnimatedDropdownState,
    bindDropdownKeyboard,
    panelEl: drawerActivityPanel,
  });

  const contactPopover = document.getElementById("contact-links-popover");
  function closeContactPopover() {
    if (contactPopover) {
      setAnimatedDropdownState(contactPopover, null, null, false);
    }
    document.querySelectorAll("[data-contact-more][aria-expanded='true']").forEach((btn) => {
      btn.setAttribute("aria-expanded", "false");
    });
  }
  document.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    const moreBtn = target.closest("[data-contact-more]");
    if (moreBtn && contactPopover) {
      e.stopPropagation();
      const leadId = moreBtn.getAttribute("data-contact-more");
      const lead = leadsData.find((l) => l.id === leadId);
      if (!lead) return;
      const links = [
        lead.linkedinUrl ? { label: "LinkedIn", href: lead.linkedinUrl } : null,
        lead.domain ? { label: "Website", href: `https://${lead.domain}` } : null,
        lead.contactLinks?.twitter ? { label: "X / Twitter", href: lead.contactLinks.twitter } : null,
        lead.contactLinks?.instagram ? { label: "Instagram", href: lead.contactLinks.instagram } : null,
        lead.contactLinks?.facebook ? { label: "Facebook", href: lead.contactLinks.facebook } : null,
        lead.contactLinks?.blog ? { label: "Blog", href: lead.contactLinks.blog } : null,
        lead.contactLinks?.contactForm ? { label: "Contact Form", href: lead.contactLinks.contactForm } : null,
      ].filter(Boolean);
      const escLink = (s) => String(s || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
      contactPopover.innerHTML = links
        .map((l) => `<a href="${escLink(l.href)}" target="_blank" rel="noopener noreferrer" class="outreach-dropdown-option smart-contact-popover-link">${escLink(l.label)}</a>`)
        .join("");
      const rect = moreBtn.getBoundingClientRect();
      contactPopover.style.position = "fixed";
      contactPopover.style.top = `${Math.min(window.innerHeight - 220, rect.bottom + 6)}px`;
      contactPopover.style.left = `${Math.max(12, Math.min(window.innerWidth - 180, rect.right - 165))}px`;
      contactPopover.style.right = "auto";
      contactPopover.style.width = "165px";
      setAnimatedDropdownState(contactPopover, null, moreBtn, true);
      return;
    }
    if (!target.closest("#contact-links-popover")) {
      closeContactPopover();
    }
  });

  document.getElementById("drawer-activity-list")?.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    const groupToggle = target.closest(".lead-act-group-toggle");
    if (groupToggle) {
      const parent = groupToggle.closest(".lead-act-event, .lead-act-comment");
      if (parent) {
        const expanded = parent.classList.toggle("is-expanded");
        groupToggle.setAttribute("aria-expanded", expanded ? "true" : "false");
      }
      return;
    }
    const btn = target.closest("[data-reuse-log-id]");
    if (!btn) return;
    const logId = btn.getAttribute("data-reuse-log-id");
    const log = loadedActivityLogs.find((l) => l.id === logId);
    if (!log) return;
    const targetCh = log.channel === "whatsapp" ? "whatsapp" : log.channel === "sms" ? "sms" : "email";
    activeChannel = targetCh;
    channelBtns.forEach((b) => {
      const isMatch = b.getAttribute("data-outreach-channel-btn") === activeChannel;
      b.classList.toggle("is-active", isMatch);
      b.setAttribute("aria-selected", isMatch ? "true" : "false");
    });
    syncDrawerLayout();
    if (targetCh === "email") {
      if (subjectInput && log.subject) subjectInput.value = log.subject;
      if (emailRteSource) {
        const { plainTextToRichHtml } = getEmailHelpers();
        const richHtml = plainTextToRichHtml(log.body || "");
        if (window.AdaptifRichText) {
          window.AdaptifRichText.initAll(drawerOutreachPanel || document);
          window.AdaptifRichText.setFieldValue(emailRteSource, richHtml);
        } else {
          emailRteSource.value = richHtml;
        }
      }
    } else if (bodyInput) {
      bodyInput.value = log.body || "";
    }
    if (outreachFeedback) outreachFeedback.textContent = "Loaded message from history";
  });

  async function loadLeadActivityHistory(leadId) {
    const listEl = document.getElementById("drawer-activity-list");
    const countEl = document.getElementById("drawer-activity-count");
    if (!listEl || !leadId) return;
    loadedActivityLogs = [];
    listEl.innerHTML = `<p class="drawer-activity-empty">Loading activity...</p>`;
    if (countEl) countEl.textContent = "";
    try {
      const res = await fetch(`/api/leads/outreach?leadId=${encodeURIComponent(leadId)}`);
      const data = await res.json();
      loadedActivityLogs = res.ok && Array.isArray(data?.logs) ? data.logs : [];
      renderActivityHistoryList();
    } catch {
      listEl.innerHTML = `<p class="drawer-activity-empty">Could not load activity history.</p>`;
    }
  }

  function getDrawerOrderedLeadIds() {
    const matchingRows = Array.from(document.querySelectorAll('#people-tbody .leads-row[data-match="1"]'))
      .map((r) => r.getAttribute("data-lead-id"))
      .filter(Boolean);
    if (matchingRows.length > 0) return matchingRows;
    return leadsData.map((l) => l.id).filter(Boolean);
  }

  function syncDrawerLeadNav() {
    const prevBtn = document.getElementById("drawer-prev-lead-btn");
    const nextBtn = document.getElementById("drawer-next-lead-btn");
    const posEl = document.getElementById("drawer-lead-pos");
    const ids = getDrawerOrderedLeadIds();
    const idx = activeLead ? ids.indexOf(activeLead.id) : -1;
    if (posEl) {
      posEl.textContent = idx >= 0 ? `${idx + 1} / ${ids.length}` : `${ids.length}`;
    }
    if (prevBtn instanceof HTMLButtonElement) prevBtn.disabled = idx <= 0;
    if (nextBtn instanceof HTMLButtonElement) nextBtn.disabled = idx < 0 || idx >= ids.length - 1;
  }

  function stepDrawerLead(delta) {
    if (!activeLead) return;
    const ids = getDrawerOrderedLeadIds();
    const idx = ids.indexOf(activeLead.id);
    if (idx < 0) return;
    const nextId = ids[idx + delta];
    if (!nextId) return;
    const nextLead = leadsData.find((l) => l.id === nextId);
    if (nextLead) openLeadDrawer(nextLead, activeDrawerTab, activeChannel);
  }

  document.getElementById("drawer-prev-lead-btn")?.addEventListener("click", () => stepDrawerLead(-1));
  document.getElementById("drawer-next-lead-btn")?.addEventListener("click", () => stepDrawerLead(1));

  function openLeadDrawer(lead, tab = "outreach", channel = null) {
    activeLead = lead;
    if (lead?.id && markLeadOpened(lead.id, lead)) {
      refreshRecentState();
      if (showRecentOnly) applyFilters(false);
    }
    saveSessionDrawerLead?.(lead?.id || null);
    let savedCh = "email";
    try {
      const raw = localStorage.getItem("adaptif_leads_last_channel");
      if (raw === "whatsapp" || raw === "sms" || raw === "email") savedCh = raw;
    } catch {}
    const chosenCh = channel || savedCh;
    activeChannel = chosenCh === "whatsapp" ? "whatsapp" : chosenCh === "sms" ? "sms" : "email";
    channelBtns.forEach((b) => {
      const isMatch = b.getAttribute("data-outreach-channel-btn") === activeChannel;
      b.classList.toggle("is-active", isMatch);
      b.setAttribute("aria-selected", isMatch ? "true" : "false");
    });
    syncDrawerLeadNav();
    document.getElementById("drawer-lead-name").textContent = lead.name;
    document.getElementById("drawer-lead-role").textContent = `${lead.role} · ${lead.company}`;
    const totalScoreEl = document.getElementById("drawer-score-total");
    if (totalScoreEl) {
      totalScoreEl.textContent = `${lead.fitScore}%`;
      totalScoreEl.style.color = getScoreSolidColor(lead.fitScore);
    }
    applyMeterScoreBar(document.getElementById("meter-company"), lead.fitBreakdown.companyFit);
    document.getElementById("meter-company-val").textContent = `${lead.fitBreakdown.companyFit}%`;
    applyMeterScoreBar(document.getElementById("meter-signal"), lead.fitBreakdown.painSignal);
    document.getElementById("meter-signal-val").textContent = `${lead.fitBreakdown.painSignal}%`;
    applyMeterScoreBar(document.getElementById("meter-reach"), lead.fitBreakdown.reachability);
    document.getElementById("meter-reach-val").textContent = `${lead.fitBreakdown.reachability}%`;

    document.getElementById("drawer-source-line").textContent = lead.source;
    const emailOriginEl = document.getElementById("drawer-email-origin-line");
    if (emailOriginEl) {
      const note = String(lead.webSignalNote || "");
      const em = String(lead.email || "").trim();
      if (!em || !em.includes("@")) {
        emailOriginEl.textContent = "No email found yet";
      } else if (/inferred from domain pattern/i.test(note)) {
        emailOriginEl.textContent = "Domain pattern (inferred)";
      } else if (isGenericEmail(em)) {
        emailOriginEl.textContent = "Generic company inbox";
      } else if (lead.emailStatus === "verified") {
        emailOriginEl.textContent = "Personal email on site";
      } else if (lead.emailStatus === "inferred") {
        emailOriginEl.textContent = "Inferred (unverified)";
      } else {
        emailOriginEl.textContent = "Pending verification";
      }
    }
    const lastContactEl = document.getElementById("drawer-last-contacted-line");
    if (lastContactEl) {
      lastContactEl.textContent = lead.lastContactedAt
        ? new Date(lead.lastContactedAt).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })
        : "Not contacted yet";
    }
    populateEditForm(lead);
    const noteWrap = document.getElementById("drawer-signal-note");
    if (noteWrap) {
      const rawNote = String(lead.webSignalNote || "").trim();
      if (!rawNote) {
        noteWrap.innerHTML = `<span class="leads-drawer-sub">No signal notes yet.</span>`;
      } else {
        const escNote = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        const normalized = rawNote
          .replace(/\)\s+(Active ads:|UX gaps:|Site title:|Open role)/gi, "). $1")
          .replace(/\s+(Active ads:|UX gaps:|Site title:)/gi, ". $1");
        const items = normalized
          .split(/\.\s+(?=[A-Z0-9"'])/)
          .map((s) => s.trim().replace(/\.$/, ""))
          .filter(Boolean);
        noteWrap.innerHTML = `<ul class="drawer-intel-list">${items
          .map((item) => {
            const colonIdx = item.indexOf(":");
            if (colonIdx > 0 && colonIdx < 24) {
              const label = item.slice(0, colonIdx + 1);
              const rest = item.slice(colonIdx + 1).trim();
              return `<li><strong>${escNote(label)}</strong> ${escNote(rest)}</li>`;
            }
            return `<li>${escNote(item)}</li>`;
          })
          .join("")}</ul>`;
      }
    }

    if (signalPill) {
      signalPill.textContent = (lead.reasons && lead.reasons[0]) || "Signal";
    }

    const tagsWrap = document.getElementById("drawer-tags-wrap");
    if (tagsWrap) {
      const rawTags = [...(lead.reasons || []), ...(lead.keywords || [])]
        .map((t) => String(t || "").trim())
        .filter(Boolean);
      const INTERNAL_SYSTEM_TAGS = new Set([
        "clickup",
        "clickup pipeline",
        "potential members",
        "csv import",
      ]);
      const seenLower = new Set();
      const cleanTags = [];
      for (const tag of rawTags) {
        const low = tag.toLowerCase();
        if (INTERNAL_SYSTEM_TAGS.has(low)) continue;
        if (seenLower.has(low)) continue;
        // Skip redundant short tag if "<tag> active" already exists
        if (seenLower.has(`${low} active`)) continue;
        seenLower.add(low);
        cleanTags.push(tag);
      }
      tagsWrap.innerHTML = cleanTags.length
        ? cleanTags
            .map((t, i) => `<span class="adaptif-tag ${i === 0 ? "adaptif-tag--cyan" : "adaptif-tag--muted"}">${t}</span>`)
            .join("")
        : `<span class="leads-drawer-sub">No commercial signals detected yet.</span>`;
    }

    const emailBtn = document.getElementById("drawer-btn-email");
    const callBtn = document.getElementById("drawer-btn-call");
    const smsBtn = document.getElementById("drawer-btn-sms");
    const waBtn = document.getElementById("drawer-btn-whatsapp");
    const liBtn = document.getElementById("drawer-btn-linkedin");
    const webBtn = document.getElementById("drawer-btn-website");
    const scanBtn = document.getElementById("drawer-btn-scan-site");
    const scanLabel = scanBtn?.querySelector(".scan-site-btn-label");
    const hasScannableDomain = Boolean(lead.domain || (lead.email && lead.email.includes("@")));
    if (scanBtn) {
      scanBtn.toggleAttribute("hidden", !hasScannableDomain);
      scanBtn.disabled = false;
      scanBtn.classList.remove("is-scanning");
      let scannedIso = lead.lastScannedAt || "";
      if (!scannedIso) {
        try {
          const map = JSON.parse(localStorage.getItem("adaptif_leads_last_scanned") || "{}");
          scannedIso = map?.[lead.id] || "";
        } catch {}
      }
      const hasSignals = Boolean(scannedIso || (lead.webSignalNote && lead.webSignalNote.trim()));
      if (scanLabel) scanLabel.textContent = hasSignals ? "Rescan" : "Scan Site";
      const scanMeta = document.getElementById("drawer-scan-meta");
      if (scanMeta) {
        if (scannedIso) {
          const dt = new Date(scannedIso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
          scanMeta.textContent = `Scanned ${dt}`;
          scanMeta.hidden = false;
        } else {
          scanMeta.textContent = "";
          scanMeta.hidden = true;
        }
      }
    }
    const drawerCrmRow = document.getElementById("drawer-crm-row");
    const drawerKlaviyoBtn = document.getElementById("drawer-btn-klaviyo");
    const drawerKlaviyoLabel = drawerKlaviyoBtn?.querySelector(".drawer-klaviyo-label");
    const drawerKlaviyoFeedback = document.getElementById("drawer-klaviyo-feedback");
    const drawerClickUpBtn = document.getElementById("drawer-btn-clickup");
    const drawerClickUpLabel = drawerClickUpBtn?.querySelector(".drawer-clickup-label");
    const drawerClickUpTooltip = document.getElementById("drawer-clickup-tooltip");
    const drawerClickUpOpenBtn = document.getElementById("drawer-btn-clickup-open");
    const hasEmail = Boolean(lead.email && lead.email.includes("@"));
    if (drawerCrmRow) drawerCrmRow.hidden = false;
    if (drawerKlaviyoBtn) {
      drawerKlaviyoBtn.hidden = !hasEmail;
      drawerKlaviyoBtn.disabled = false;
    }
    if (drawerKlaviyoLabel) drawerKlaviyoLabel.textContent = "Sync to Klaviyo";
    if (drawerClickUpBtn) drawerClickUpBtn.disabled = false;
    if (drawerClickUpLabel) {
      drawerClickUpLabel.textContent = lead.clickupTaskId ? "Update in ClickUp" : "Sync to ClickUp";
    }
    if (drawerClickUpTooltip) {
      drawerClickUpTooltip.textContent = lead.clickupTaskId
        ? `In ClickUp · ${lead.clickupListName || "[Test] Adaptif Lab - Sales"}`
        : "Send this lead to ClickUp";
    }
    if (drawerClickUpOpenBtn) {
      drawerClickUpOpenBtn.href = lead.clickupTaskUrl || "#";
      drawerClickUpOpenBtn.hidden = !lead.clickupTaskUrl;
    }
    if (drawerKlaviyoFeedback) {
      if (lead.klaviyoSyncedAt) {
        const dt = new Date(lead.klaviyoSyncedAt).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        });
        drawerKlaviyoFeedback.textContent = `Synced to Klaviyo · ${dt}`;
        drawerKlaviyoFeedback.hidden = false;
      } else {
        drawerKlaviyoFeedback.hidden = true;
        drawerKlaviyoFeedback.textContent = "";
      }
    }

    const outreachBar = document.getElementById("drawer-outreach-bar");
    if (outreachBar) {
      const tel = (lead.phone || "").replace(/[^+\d]/g, "");
      const CONTACT_SVGS = {
        call: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`,
        sms: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
        linkedin: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/></svg>`,
        website: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
        twitter: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4l16 16"/><path d="M20 4L4 20"/></svg>`,
        instagram: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>`,
        facebook: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>`,
        blog: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
        contactForm: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>`,
      };
      const escHref = (s) => String(s || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;");
      const btns = [
        tel ? { label: "Call", href: `tel:${tel}`, svg: CONTACT_SVGS.call, ext: false } : null,
        tel ? { label: "SMS", href: `sms:${tel}`, svg: CONTACT_SVGS.sms, ext: false } : null,
        lead.linkedinUrl ? { label: "LinkedIn", href: lead.linkedinUrl, svg: CONTACT_SVGS.linkedin, ext: true } : null,
        lead.domain ? { label: "Website", href: `https://${lead.domain}`, svg: CONTACT_SVGS.website, ext: true } : null,
        lead.contactLinks?.twitter ? { label: "X", href: lead.contactLinks.twitter, svg: CONTACT_SVGS.twitter, ext: true } : null,
        lead.contactLinks?.instagram ? { label: "Instagram", href: lead.contactLinks.instagram, svg: CONTACT_SVGS.instagram, ext: true } : null,
        lead.contactLinks?.facebook ? { label: "Facebook", href: lead.contactLinks.facebook, svg: CONTACT_SVGS.facebook, ext: true } : null,
        lead.contactLinks?.blog ? { label: "Blog", href: lead.contactLinks.blog, svg: CONTACT_SVGS.blog, ext: true } : null,
        lead.contactLinks?.contactForm ? { label: "Form", href: lead.contactLinks.contactForm, svg: CONTACT_SVGS.contactForm, ext: true } : null,
      ].filter(Boolean);
      outreachBar.innerHTML = btns.length
        ? btns
            .map(
              (b) =>
                `<a href="${escHref(b.href)}"${b.ext ? ' target="_blank" rel="noopener noreferrer"' : ""} class="cms-btn">${b.svg}<span>${b.label}</span></a>`
            )
            .join("")
        : `<span class="leads-drawer-sub">No contact links available yet.</span>`;
    }

    channelBtns.forEach((b) => {
      const isMatch = b.getAttribute("data-outreach-channel-btn") === activeChannel;
      b.classList.toggle("is-active", isMatch);
      b.setAttribute("aria-selected", isMatch ? "true" : "false");
    });
    syncPipelineStatusPills(lead.outreachStatus || "new");
    syncTemplateSelect();
    loadLeadActivityHistory(lead.id);
    if (outreachFeedback) outreachFeedback.textContent = "";
    setDrawerTab(tab);

    drawerBackdrop.classList.add("is-open");
    drawerBackdrop.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => {
      const dTabs = drawerEl?.querySelector(".drawer-mobile-tabs");
      const cTabs = drawerEl?.querySelector(".outreach-channel-tabs");
      if (dTabs) delete dTabs.dataset.cmsTabsReady;
      if (cTabs) delete cTabs.dataset.cmsTabsReady;
      window.__adaptifInitTabs?.();
    });
  }

  drawerTabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      setDrawerTab(btn.getAttribute("data-drawer-tab") || "outreach");
    });
  });

  channelBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const rawCh = btn.getAttribute("data-outreach-channel-btn");
      activeChannel = rawCh === "whatsapp" ? "whatsapp" : rawCh === "sms" ? "sms" : "email";
      channelBtns.forEach((b) => {
        const isMatch = b === btn;
        b.classList.toggle("is-active", isMatch);
        b.setAttribute("aria-selected", isMatch ? "true" : "false");
      });
      syncTemplateSelect();
    });
  });

  templateSelect?.addEventListener("change", renderOutreachDraft);

  const drawerStatusDd = document.getElementById("drawer-status-dropdown");
  const drawerStatusTrigger = document.getElementById("drawer-status-trigger");
  const drawerStatusMenu = document.getElementById("drawer-status-menu");

  drawerStatusTrigger?.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!drawerStatusDd || !drawerStatusMenu || !drawerStatusTrigger) return;
    const nextOpen = drawerStatusMenu.hidden || !drawerStatusMenu.classList.contains("is-open");
    toggleDropdownAnimated(drawerStatusDd, drawerStatusMenu, drawerStatusTrigger, nextOpen);
  });

  drawerStatusMenu?.addEventListener("click", async (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (target.closest(".dropdown-add-tag-row")) {
      e.stopPropagation();
      if (target.closest("[data-inline-add-tag]")) {
        const inp = drawerStatusMenu.querySelector(".dropdown-add-tag-input");
        if (inp instanceof HTMLInputElement && activeLead) {
          const created = addInlinePipelineTag(inp.value, activeLead.id);
          inp.value = "";
          if (created) toggleDropdownAnimated(drawerStatusDd, drawerStatusMenu, drawerStatusTrigger, false);
        }
      }
      return;
    }
    const btn = target.closest(".outreach-dropdown-option[data-status-val]");
    if (!btn || !activeLead) return;
    e.stopPropagation();
    const status = btn.getAttribute("data-status-val") || "new";
    toggleDropdownAnimated(drawerStatusDd, drawerStatusMenu, drawerStatusTrigger, false);
    await updateLeadPipelineStatus(activeLead.id, status, { persist: true });
    if (outreachFeedback) outreachFeedback.textContent = `Marked ${STATUS_LABELS[status] || status}`;
  });

  drawerStatusMenu?.addEventListener("keydown", (e) => {
    const target = e.target;
    if (e.key === "Enter" && target instanceof HTMLInputElement && target.classList.contains("dropdown-add-tag-input")) {
      e.preventDefault();
      e.stopPropagation();
      if (activeLead) {
        const created = addInlinePipelineTag(target.value, activeLead.id);
        target.value = "";
        if (created) toggleDropdownAnimated(drawerStatusDd, drawerStatusMenu, drawerStatusTrigger, false);
      }
    }
  });

  document.getElementById("people-tbody")?.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (!target.classList.contains("leads-row")) return;
    e.preventDefault();
    const leadId = target.getAttribute("data-lead-id");
    const lead = leadsData.find((l) => l.id === leadId);
    if (lead && drawerBackdrop) {
      openLeadDrawer(lead, "sheet", "email");
    }
  });

  document.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof Element) || !target.closest("#drawer-status-dropdown")) {
      if (drawerStatusDd && drawerStatusMenu && drawerStatusTrigger && drawerStatusDd.classList.contains("is-open")) {
        toggleDropdownAnimated(drawerStatusDd, drawerStatusMenu, drawerStatusTrigger, false);
      }
    }
  });

  function getCurrentEmailContent() {
    const { richHtmlToPlainText } = getEmailHelpers();
    const bodyHtml = emailRteSource?.value || "";
    const plain = activeChannel === "email" ? richHtmlToPlainText(bodyHtml) : (bodyInput?.value || "");
    return { bodyHtml, plain };
  }

  copyMsgBtn?.addEventListener("click", () => {
    const subject = subjectInput?.value || "";
    const { plain } = getCurrentEmailContent();
    copyOutreachMessageText?.({
      channel: activeChannel,
      subject,
      plain,
      labelEl: copyMsgLabel,
    });
  });

  sendBtn?.addEventListener("click", async () => {
    if (!activeLead) return;
    const activeMb = outreachMailboxes.find((m) => m.id === selectedMailboxId) || outreachMailboxes[0];
    const from = activeMb ? `${activeMb.displayName} <${activeMb.email}>` : "";
    const to = activeChannel === "email" ? (toInput?.value || activeLead.email || "").trim() : (activeLead.email || "");
    const subject = subjectInput?.value || "";
    const { bodyHtml, plain: body } = getCurrentEmailContent();
    const signal = (previewSignalEl?.textContent || (activeLead.reasons && activeLead.reasons[0]) || "").trim();
    const ctaOn = activeChannel === "email" && Boolean(ctaEnabledInput?.checked);
    const ctaLabel = ctaOn ? (ctaLabelInput?.value || "").trim() : "";
    const ctaUrl = ctaOn ? (ctaUrlInput?.value || "").trim() : "";
    if (activeChannel === "email" && !to) {
      if (outreachFeedback) outreachFeedback.textContent = "Enter a recipient email in To";
      toInput?.focus();
      return;
    }
    if (outreachFeedback) outreachFeedback.textContent = "Sending...";
    try {
      const res = await fetch("/api/leads/outreach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send",
          leadId: activeLead.id,
          channel: activeChannel,
          templateId: templateSelect?.value || "",
          mailboxId: selectedMailboxId,
          from,
          to,
          subject,
          body,
          bodyHtml,
          signal,
          ctaLabel,
          ctaUrl,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        clearOutreachDraftSession?.(activeLead.id, activeChannel);
        syncOutreachDraftBadge();
        const nextStatus = data.outreachStatus || "contacted";
        updateLeadPipelineStatus(activeLead.id, nextStatus, { persist: false });
        updateEmailStatsUI(data.stats);
        loadLeadActivityHistory(activeLead.id);
        if (data.sentVia === "gmail" || data.sentVia === "resend") {
          if (outreachFeedback) {
            outreachFeedback.textContent = `Sent to ${to} via ${data.sentVia === "gmail" ? "Gmail" : "Resend"}`;
          }
        } else if (activeChannel === "whatsapp") {
          const waHref = buildWhatsAppHref(activeLead.phone, body);
          if (waHref !== "#") {
            window.open(waHref, "_blank", "noopener,noreferrer");
          }
          if (outreachFeedback) outreachFeedback.textContent = "Logged & opened WhatsApp";
        } else if (activeChannel === "sms") {
          const tel = (activeLead.phone || "").replace(/[^+\d]/g, "");
          if (tel) {
            window.location.href = `sms:${tel}?&body=${encodeURIComponent(body)}`;
          }
          if (outreachFeedback) outreachFeedback.textContent = "Logged & opened SMS";
        }
      } else if (outreachFeedback) {
        outreachFeedback.textContent = data.error || "Failed to send";
      }
    } catch {
      if (outreachFeedback) outreachFeedback.textContent = "Network error";
    }
  });

  const closeDrawer = () => {
    if (!drawerBackdrop) return;
    persistActiveOutreachDraft?.();
    drawerBackdrop.classList.remove("is-open");
    drawerBackdrop.setAttribute("aria-hidden", "true");
    saveSessionDrawerLead?.(null);
  };

  closeDrawerBtn?.addEventListener("click", closeDrawer);

  document.addEventListener("keydown", (e) => {
    if (!drawerBackdrop?.classList.contains("is-open")) return;
    if (e.key === "Escape") {
      closeDrawer();
      return;
    }
    const target = e.target;
    const isTyping =
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement ||
      (target instanceof HTMLElement && target.isContentEditable);
    if (isTyping) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      stepDrawerLead(-1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      stepDrawerLead(1);
    }
  });

  function syncCompanyRowInTable(lead) {
    if (!lead?.id) return;
    const coRow = document.querySelector(`#companies-tbody .leads-row[data-primary-lead-id="${CSS.escape(lead.id)}"]`);
    if (!coRow) return;
    const { adPixels, techStack, uxGaps } = extractLeadSignals(lead);
    const adList = adPixels ? adPixels.split(",").map((s) => s.trim()).filter(Boolean) : [];
    const stackList = techStack ? techStack.split(",").map((s) => s.trim()).filter(Boolean) : [];
    const flags = [
      adList.length ? "ads" : "",
      uxGaps || (lead.reasons || []).some((r) => /ux|gap|conversion/i.test(r)) ? "ux" : "",
      stackList.some((s) => /webflow|framer|shopify/i.test(s)) ? "cms" : "",
    ].filter(Boolean).join(" ");
    const badges = Array.from(new Set([...adList, ...stackList, ...(lead.reasons || [])])).slice(0, 3);
    coRow.setAttribute("data-fit", String(lead.fitScore));
    coRow.setAttribute("data-signals", flags);
    const fitNum = coRow.querySelector(".fit-score-num");
    if (fitNum) fitNum.textContent = `${lead.fitScore}%`;
    const fitFill = coRow.querySelector(".fit-score-fill");
    if (fitFill) fitFill.style.width = `${lead.fitScore}%`;
    const reasonsWrap = coRow.querySelector(".lead-reasons");
    if (reasonsWrap) {
      reasonsWrap.innerHTML = badges
        .map((b, i) => `<span class="adaptif-tag ${i === 0 ? "adaptif-tag--cyan" : "adaptif-tag--muted"} lead-reason-tag">${b}</span>`)
        .join("");
    }
  }

  function syncLeadRowInTable(lead) {
    if (!lead?.id) return;
    const row = document.querySelector(`#people-tbody .leads-row[data-lead-id="${CSS.escape(lead.id)}"]`);
    if (row) {
      row.setAttribute("data-fit", String(lead.fitScore));
      row.setAttribute("data-email-status", lead.emailStatus || "pending");
      const nameBtn = row.querySelector(".lead-name-btn");
      if (nameBtn) nameBtn.textContent = lead.name;
      const roleLine = row.querySelector(".lead-role-line");
      if (roleLine) {
        const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
        roleLine.innerHTML = `${esc(lead.role)} at <strong>${esc(lead.company)}</strong>`;
      }
      const emailText = row.querySelector(".lead-email-text");
      if (emailText) emailText.textContent = lead.email || "";
      const emailDot = row.querySelector(".email-dot");
      if (emailDot) emailDot.className = `email-dot email-dot--${lead.emailStatus || "pending"}`;
      const locCell = row.querySelector('td[data-col-key="location"] .lead-muted-cell');
      if (locCell && lead.location) locCell.textContent = lead.location;
      const sizePill = row.querySelector('td[data-col-key="size"] .lead-size-pill');
      if (sizePill && lead.employees) sizePill.textContent = String(lead.employees);
      const fitNum = row.querySelector(".fit-score-num");
      if (fitNum) fitNum.textContent = `${lead.fitScore}%`;
      const fitFill = row.querySelector(".fit-score-fill");
      if (fitFill) fitFill.style.width = `${lead.fitScore}%`;
      const reasonsWrap = row.querySelector(".lead-reasons");
      if (reasonsWrap && Array.isArray(lead.reasons)) {
        reasonsWrap.innerHTML = lead.reasons
          .map((r, i) => `<span class="adaptif-tag ${i === 0 ? "adaptif-tag--cyan" : "adaptif-tag--muted"} lead-reason-tag">${r}</span>`)
          .join("");
      }
    }
    syncCompanyRowInTable(lead);
  }

  document.getElementById("companies-tbody")?.addEventListener("click", async (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    const btn = target.closest("[data-co-scan]");
    if (!(btn instanceof HTMLButtonElement) || btn.disabled) return;
    const leadId = btn.getAttribute("data-co-scan");
    if (!leadId) return;
    const label = btn.querySelector(".scan-site-btn-label");
    btn.disabled = true;
    btn.setAttribute("aria-busy", "true");
    if (label) label.textContent = "Scanning...";
    try {
      const res = await fetch("/api/leads/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId }),
      });
      const data = await res.json();
      if (res.ok && data?.ok && data?.lead) {
        const idx = leadsData.findIndex((l) => l.id === data.lead.id);
        if (idx >= 0) leadsData[idx] = data.lead;
        syncLeadRowInTable(data.lead);
        applyFilters(false);
        if (label) {
          label.textContent = "Scanned";
          setTimeout(() => {
            if (label.textContent === "Scanned") label.textContent = "Scan Site";
          }, 2200);
        }
      } else if (label) {
        label.textContent = "Scan failed";
        setTimeout(() => {
          label.textContent = "Scan Site";
        }, 2200);
      }
    } catch {
      if (label) {
        label.textContent = "Scan failed";
        setTimeout(() => {
          label.textContent = "Scan Site";
        }, 2200);
      }
    } finally {
      btn.disabled = false;
      btn.removeAttribute("aria-busy");
    }
  });

  initScrapeAndScanController?.({
    leadsData,
    rowCheckboxes,
    getActiveLead: () => activeLead,
    getActiveChannel: () => activeChannel,
    getScrapeSettings: () => initialSettings,
    syncLeadRowInTable,
    openLeadDrawer,
    applyFilters,
  });

  const klaviyoSyncCtrl = initKlaviyoSyncController?.({
    leadsData,
    initialSettings,
    initialKlaviyo,
    syncSettingsDropdown: (inp) => {
      if (typeof syncSettingsDropdown === "function") syncSettingsDropdown(inp);
    },
  });
  const markLeadsKlaviyoSyncedUI = (ids, at) => klaviyoSyncCtrl?.markSyncedUI(ids, at);

  const bulkKlaviyoBtn = document.getElementById("bulk-klaviyo-btn");
  bulkKlaviyoBtn?.addEventListener("click", () => {
    const selectedIds = rowCheckboxes
      .filter((cb) => cb.checked)
      .map((cb) => cb.value)
      .filter(Boolean);
    if (!selectedIds.length) return;
    klaviyoSyncCtrl?.openModal(selectedIds, "bulk");
  });

  const drawerKlaviyoBtn = document.getElementById("drawer-btn-klaviyo");
  drawerKlaviyoBtn?.addEventListener("click", () => {
    if (!activeLead) return;
    klaviyoSyncCtrl?.openModal([activeLead.id], "drawer");
  });

  // ─── ClickUp Sync (Test Space + Bidirectional Pipeline) ───
  const clickUpSyncCtrl = initClickUpSyncController?.({
    leadsData,
    initialClickUp,
    syncSettingsDropdown: (inp) => {
      if (typeof syncSettingsDropdown === "function") syncSettingsDropdown(inp);
    },
    onPullStatusUpdate: (leadId, status) => {
      if (typeof updateLeadPipelineStatus === "function") {
        updateLeadPipelineStatus(leadId, status, { persist: false });
      } else {
        const leadObj = leadsData.find((l) => l.id === leadId);
        if (leadObj) leadObj.outreachStatus = status;
      }
    },
  });
  const markLeadsClickUpSyncedUI = (items) => clickUpSyncCtrl?.markSyncedUI(items);
  const pullClickUpPipelineUpdates = () => clickUpSyncCtrl?.pullPipelineUpdates();

  const bulkClickUpBtn = document.getElementById("bulk-clickup-btn");
  bulkClickUpBtn?.addEventListener("click", () => {
    const selectedIds = rowCheckboxes
      .filter((cb) => cb.checked)
      .map((cb) => cb.value)
      .filter(Boolean);
    if (!selectedIds.length) return;
    clickUpSyncCtrl?.openModal(selectedIds, "bulk");
  });

  const drawerClickUpBtn = document.getElementById("drawer-btn-clickup");
  drawerClickUpBtn?.addEventListener("click", () => {
    if (!activeLead) return;
    clickUpSyncCtrl?.openModal([activeLead.id], "drawer");
  });

  // ─── Lead Lists, Export List CSV, Better Filters, Edit & Delete ───
  window.__leadLists = Array.isArray(initialLeadLists) ? [...initialLeadLists] : [];
  const leadListsCtrl = initLeadListsController?.(
    () => window.__leadLists || [],
    (next) => {
      window.__leadLists = next;
      window.__refreshListsPanel?.();
    },
    {
      openDeleteConfirm: (opts) => openDeleteConfirmModal(opts),
      onListDeleted: () => applyFilters(true),
      onSaveFilters: () => saveSmartFiltersState(),
    }
  );
  const refreshLeadListsUI = () => leadListsCtrl?.refresh();
  const openAddToListModal = (ids) => leadListsCtrl?.openAddToListModal(ids);

  function setupInlineCopyBtn(btnId, inputId) {
    const btn = document.getElementById(btnId);
    btn?.addEventListener("click", async () => {
      const inp = document.getElementById(inputId);
      const val = inp instanceof HTMLInputElement ? inp.value.trim() : "";
      if (!val) return;
      try {
        await navigator.clipboard.writeText(val);
        btn.classList.add("is-copied");
        setTimeout(() => btn.classList.remove("is-copied"), 1400);
      } catch {
        // ignore clipboard error
      }
    });
  }
  setupInlineCopyBtn("drawer-copy-email-btn", "edit-lead-email");
  setupInlineCopyBtn("drawer-copy-phone-btn", "edit-lead-phone");

  const sheetToggleAllBtn = document.getElementById("sheet-toggle-all-btn");
  let sheetToggleAnimTimer = 0;
  function syncSheetToggleAllBtn(animate = false) {
    if (!sheetToggleAllBtn) return;
    if (animate) {
      window.clearTimeout(sheetToggleAnimTimer);
      sheetToggleAllBtn.classList.add("is-animating");
      sheetToggleAnimTimer = window.setTimeout(() => {
        sheetToggleAllBtn.classList.remove("is-animating");
      }, 220);
    } else {
      sheetToggleAllBtn.classList.remove("is-animating");
    }
    const items = Array.from(document.querySelectorAll("#drawer-tab-sheet .sheet-acc-item"));
    const anyOpen = items.some((it) => it.getAttribute("data-acc-open") !== "false");
    sheetToggleAllBtn.classList.toggle("is-all-collapsed", !anyOpen);
    sheetToggleAllBtn.setAttribute("aria-expanded", String(anyOpen));
    const lbl = anyOpen ? "Collapse all sections" : "Expand all sections";
    sheetToggleAllBtn.setAttribute("title", lbl);
    sheetToggleAllBtn.setAttribute("aria-label", lbl);
  }

  let sheetAccAnimTimer = 0;
  function setSheetAccordionItem(item, open, { cascade = true } = {}) {
    if (!item) return;
    item.classList.add("is-acc-animating");
    item.classList.toggle("is-cascade-open", Boolean(open && cascade));
    item.setAttribute("data-acc-open", open ? "true" : "false");
    const trig = item.querySelector(".sheet-acc-trigger");
    if (trig) trig.setAttribute("aria-expanded", String(open));
    window.clearTimeout(sheetAccAnimTimer);
    sheetAccAnimTimer = window.setTimeout(() => {
      document.querySelectorAll("#drawer-tab-sheet .sheet-acc-item.is-acc-animating").forEach((el) => {
        el.classList.remove("is-acc-animating");
      });
    }, 210);
  }

  document.getElementById("drawer-tab-sheet")?.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (target.closest(".acd-tip-wrap") || target.closest("#drawer-btn-scan-site")) return;
    const trig = target.closest(".sheet-acc-trigger");
    if (!trig) return;
    const item = trig.closest(".sheet-acc-item");
    if (!item) return;
    const willOpen = item.getAttribute("data-acc-open") === "false";
    setSheetAccordionItem(item, willOpen, { cascade: true });
    syncSheetToggleAllBtn();
  });

  sheetToggleAllBtn?.addEventListener("click", () => {
    const items = Array.from(document.querySelectorAll("#drawer-tab-sheet .sheet-acc-item"));
    const anyOpen = items.some((it) => it.getAttribute("data-acc-open") !== "false");
    items.forEach((it) => setSheetAccordionItem(it, !anyOpen, { cascade: false }));
    syncSheetToggleAllBtn(true);
  });

  // Smart Filter Bar dropdown interactions
  initSmartFilterBar?.({
    closeAllColFilters,
    toggleDropdownAnimated,
    focusMenuOption,
    handleMenuArrowKeys,
    openAddToListModal,
    saveSmartFiltersState,
    applyFilters,
  });

  document.getElementById("people-tbody")?.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (!target.classList.contains("leads-row")) return;
    e.preventDefault();
    const leadId = target.getAttribute("data-lead-id");
    const lead = leadsData.find((l) => l.id === leadId);
    if (lead && drawerBackdrop) {
      openLeadDrawer(lead, "sheet", "email");
    }
  });

  document.getElementById("clear-all-filters-btn")?.addEventListener("click", () => {
    activeStatCardFilter = null;
    clearEmailStatFilter({ notify: false });
    showDuplicatesOnly = false;
    showRecentOnly = false;
    refreshDuplicatesState();
    refreshRecentState();
    if (searchInput instanceof HTMLInputElement) searchInput.value = "";
    ["filter-min-fit", "filter-source", "filter-email-status", "filter-pipeline-status", "filter-sync-status", "filter-list-id", "filter-reachability", "filter-company-size", "filter-sort-lead", "filter-sort-first-sync"].forEach((id) => {
      const el = document.getElementById(id);
      if (el instanceof HTMLInputElement) {
        el.value = id === "filter-min-fit" ? "0" : (id === "filter-sort-lead" || id === "filter-sort-first-sync") ? "default" : "all";
      }
    });
    document.querySelectorAll("#people-table-wrap .col-filter-label").forEach((lbl) => {
      const base = lbl.getAttribute("data-base-label");
      if (base) lbl.textContent = base;
    });
    const listLbl = document.getElementById("smart-list-label");
    if (listLbl) listLbl.textContent = "List: All Leads";
    const reachLbl = document.querySelector("#smart-reach-dropdown .outreach-dropdown-label");
    if (reachLbl) reachLbl.textContent = "Contact: Any";
    const sizeLbl = document.querySelector("#smart-size-dropdown .outreach-dropdown-label");
    if (sizeLbl) sizeLbl.textContent = "Size: All";
    saveSmartFiltersState();
    applyFilters(true);
  });

  document.getElementById("export-active-list-btn")?.addEventListener("click", () => {
    const activeListId = document.getElementById("filter-list-id")?.value || "all";
    const activeListObj = activeListId !== "all"
      ? (window.__leadLists || []).find((l) => l.id === activeListId)
      : null;
    const matchingRows = Array.from(document.querySelectorAll("#people-tbody .leads-row"))
      .filter((r) => r.getAttribute("data-match") === "1")
      .map((r) => leadsData.find((l) => l.id === r.getAttribute("data-lead-id")))
      .filter(Boolean);
    const slug = activeListObj
      ? activeListObj.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
      : "adaptif-leads";
    exportLeadsArrayToCsv(matchingRows, slug || "adaptif-leads");
  });

  const deleteConfirmController = createDeleteConfirmController?.({
    modalId: "delete-confirm-modal-backdrop",
    titleId: "delete-confirm-modal-title",
    descId: "delete-confirm-modal-desc",
    confirmBtnId: "confirm-delete-modal-btn",
  });

  function openDeleteConfirmModal(opts) {
    deleteConfirmController?.open(opts);
  }
  window.__openDeleteConfirmModal = openDeleteConfirmModal;

  document.getElementById("bulk-remove-list-btn")?.addEventListener("click", async () => {
    const activeListId = document.getElementById("filter-list-id")?.value || "all";
    if (activeListId === "all") return;
    const selectedIds = rowCheckboxes.filter((cb) => cb.checked).map((cb) => cb.value).filter(Boolean);
    if (!selectedIds.length) return;

    const prevLists = Array.isArray(window.__leadLists)
      ? window.__leadLists.map((l) => ({ ...l, leadIds: [...(l.leadIds || [])] }))
      : [];
    const removeSet = new Set(selectedIds.map(String));

    // Optimistic 0ms UI update
    window.__leadLists = prevLists.map((l) =>
      l.id === activeListId
        ? { ...l, leadIds: (l.leadIds || []).filter((id) => !removeSet.has(String(id))) }
        : l
    );
    window.__refreshListsPanel?.();
    rowCheckboxes.forEach((cb) => { cb.checked = false; });
    if (typeof syncBulkSelectionUI === "function") syncBulkSelectionUI();
    if (typeof applyFilters === "function") applyFilters();
    if (typeof showToast === "function") {
      showToast(`Removed ${selectedIds.length} lead${selectedIds.length === 1 ? "" : "s"} from list`);
    }

    try {
      let lastLists = null;
      let anyFailed = false;
      for (const leadId of selectedIds) {
        const res = await fetch("/api/leads/lists", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "remove-lead", listId: activeListId, leadId }),
        });
        const data = await res.json();
        if (res.ok && data?.ok && Array.isArray(data.lists)) {
          lastLists = data.lists;
        } else {
          anyFailed = true;
        }
      }
      if (anyFailed) {
        window.__leadLists = prevLists;
        window.__refreshListsPanel?.();
        if (typeof applyFilters === "function") applyFilters();
        if (typeof showToast === "function") showToast("Could not remove some leads from list.");
      } else if (lastLists) {
        window.__leadLists = lastLists;
        window.__refreshListsPanel?.();
      }
    } catch {
      window.__leadLists = prevLists;
      window.__refreshListsPanel?.();
      if (typeof applyFilters === "function") applyFilters();
      if (typeof showToast === "function") showToast("Network error while removing leads from list.");
    }
  });

  document.getElementById("bulk-add-list-btn")?.addEventListener("click", () => {
    const selectedIds = rowCheckboxes.filter((cb) => cb.checked).map((cb) => cb.value).filter(Boolean);
    if (!selectedIds.length) return;
    openAddToListModal(selectedIds);
  });

  // Delete Leads (Bulk + Drawer, 2-click inline confirmation)
  async function executeDeleteLeads(leadIds) {
    return Boolean(
      await executeDeleteLeadsHelper?.(leadIds, {
        leadsData,
        rowCheckboxes,
        selectAllCheckbox,
        getLeadLists: () => window.__leadLists || [],
        refreshLeadListsUI,
        updateBulkBar,
        applyFilters,
      })
    );
  }

  const bulkDeleteBtn = document.getElementById("bulk-delete-btn");
  bulkDeleteBtn?.addEventListener("click", () => {
    const selectedIds = rowCheckboxes.filter((cb) => cb.checked).map((cb) => cb.value).filter(Boolean);
    if (!selectedIds.length) return;
    openDeleteConfirmModal({
      title: `Delete ${selectedIds.length} Lead${selectedIds.length > 1 ? "s" : ""}?`,
      description: `Are you sure you want to permanently delete ${selectedIds.length} selected lead${selectedIds.length > 1 ? "s" : ""} and their outreach history from Adaptif Leads? This cannot be undone.`,
      onConfirm: async () => {
        await executeDeleteLeads(selectedIds);
      },
    });
  });

  const drawerDeleteLeadBtn = document.getElementById("drawer-delete-lead-btn");
  const drawerHeadSaved = document.getElementById("drawer-head-saved");
  function flashDrawerHeadSaved(text = "Saved", { isError = false, autoHideMs = 1800 } = {}) {
    if (!drawerHeadSaved) return;
    if (drawerHeadSaved._hideTimer) {
      clearTimeout(drawerHeadSaved._hideTimer);
      drawerHeadSaved._hideTimer = null;
    }
    const txtEl = drawerHeadSaved.querySelector(".drawer-head-saved-text");
    if (txtEl) txtEl.textContent = text;
    drawerHeadSaved.classList.toggle("is-error", isError);
    drawerHeadSaved.classList.add("is-visible");
    if (autoHideMs > 0) {
      drawerHeadSaved._hideTimer = setTimeout(() => {
        drawerHeadSaved.classList.remove("is-visible");
      }, autoHideMs);
    }
  }
  const drawerMetaGrid = document.getElementById("drawer-meta-grid");
  const inlineEmailStatusDropdown = document.getElementById("inline-email-status-dropdown");
  const inlineEmailStatusTrigger = document.getElementById("inline-email-status-trigger");
  const inlineEmailStatusLabel = document.getElementById("inline-email-status-label");
  const inlineEmailStatusMenu = document.getElementById("inline-email-status-menu");
  const inlineEmailStatusInput = document.getElementById("edit-lead-email-status");
  let drawerDeleteTimer = null;

  function setInlineEmailStatusUI(val) {
    const clean = (val || "pending").toLowerCase();
    if (inlineEmailStatusInput instanceof HTMLInputElement) inlineEmailStatusInput.value = clean;
    if (inlineEmailStatusLabel) {
      if (clean === "verified") {
        inlineEmailStatusLabel.innerHTML = `<span class="verified-check-inline"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg>Verified</span>`;
      } else {
        inlineEmailStatusLabel.textContent = clean.charAt(0).toUpperCase() + clean.slice(1);
      }
    }
    inlineEmailStatusMenu?.querySelectorAll("[data-inline-email-status]").forEach((opt) => {
      opt.classList.toggle("is-selected", opt.getAttribute("data-inline-email-status") === clean);
    });
  }

  function populateEditForm(lead) {
    if (!lead) return;
    const setVal = (id, v) => {
      const el = document.getElementById(id);
      if (el instanceof HTMLInputElement) {
        el.value = v ?? "";
      }
    };
    setVal("edit-lead-email", lead.email || "");
    setInlineEmailStatusUI(lead.emailStatus || "pending");
    setVal("edit-lead-phone", lead.phone || "");
    setVal("edit-lead-location", lead.location || "");
    setVal("edit-lead-dept", lead.department || "");
    setVal("edit-lead-employees", String(lead.employees || 15));
    setVal("edit-lead-domain", lead.domain || "");
    setVal("edit-lead-linkedin", lead.linkedinUrl || "");
  }

  async function saveInSituFieldChanges() {
    if (!activeLead) return;
    const val = (id) => {
      const el = document.getElementById(id);
      return el instanceof HTMLInputElement ? el.value.trim() : "";
    };
    const beforePatch = {
      email: activeLead.email || "",
      emailStatus: activeLead.emailStatus || "pending",
      phone: activeLead.phone || "",
      location: activeLead.location || "",
      department: activeLead.department || "",
      employees: Number(activeLead.employees || 15),
      domain: activeLead.domain || "",
      linkedinUrl: activeLead.linkedinUrl || "",
    };
    const patch = {
      email: val("edit-lead-email"),
      emailStatus: val("edit-lead-email-status") || "pending",
      phone: val("edit-lead-phone"),
      location: val("edit-lead-location"),
      department: val("edit-lead-dept"),
      employees: Math.max(1, Number(val("edit-lead-employees") || activeLead.employees || 15)),
      domain: val("edit-lead-domain"),
      linkedinUrl: val("edit-lead-linkedin"),
    };
    const changed =
      patch.email !== beforePatch.email ||
      patch.emailStatus !== beforePatch.emailStatus ||
      patch.phone !== beforePatch.phone ||
      patch.location !== beforePatch.location ||
      patch.department !== beforePatch.department ||
      patch.employees !== beforePatch.employees ||
      patch.domain !== beforePatch.domain ||
      patch.linkedinUrl !== beforePatch.linkedinUrl;
    if (!changed) return;

    flashDrawerHeadSaved("Saving...", { autoHideMs: 0 });
    try {
      const res = await fetch("/api/leads/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          leadId: activeLead.id,
          patch,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.ok && data?.lead) {
        const idx = leadsData.findIndex((l) => l.id === data.lead.id);
        if (idx >= 0) leadsData[idx] = data.lead;
        pushHistoryEntry({
          type: "lead-patch",
          leadId: data.lead.id,
          beforePatch,
          afterPatch: patch,
          label: "Lead Info",
        });
        activeLead = data.lead;
        if (typeof syncLeadRowInTable === "function") syncLeadRowInTable(data.lead);
        flashDrawerHeadSaved("Saved");
      }
    } catch {
      flashDrawerHeadSaved("Error saving", { isError: true, autoHideMs: 2400 });
    }
  }

  inlineEmailStatusTrigger?.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!inlineEmailStatusMenu || !inlineEmailStatusDropdown) return;
    const willOpen = !inlineEmailStatusMenu.classList.contains("is-open");
    setAnimatedDropdownState(inlineEmailStatusMenu, inlineEmailStatusDropdown, inlineEmailStatusTrigger, willOpen);
  });
  inlineEmailStatusMenu?.addEventListener("click", (e) => {
    const opt = e.target instanceof Element ? e.target.closest("[data-inline-email-status]") : null;
    if (!opt) return;
    setInlineEmailStatusUI(opt.getAttribute("data-inline-email-status") || "pending");
    setAnimatedDropdownState(inlineEmailStatusMenu, inlineEmailStatusDropdown, inlineEmailStatusTrigger, false);
    saveInSituFieldChanges();
  });
  document.addEventListener("click", (e) => {
    if (e.target instanceof Element && !e.target.closest("#inline-email-status-dropdown")) {
      if (inlineEmailStatusMenu?.classList.contains("is-open")) {
        setAnimatedDropdownState(inlineEmailStatusMenu, inlineEmailStatusDropdown, inlineEmailStatusTrigger, false);
      }
    }
  });

  drawerMetaGrid?.querySelectorAll(".drawer-seam-input").forEach((inp) => {
    inp.addEventListener("blur", () => {
      saveInSituFieldChanges();
    });
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        inp.blur();
      }
    });
  });

  drawerDeleteLeadBtn?.addEventListener("click", () => {
    if (!activeLead) return;
    const leadToDelete = activeLead;
    openDeleteConfirmModal({
      title: `Delete ${leadToDelete.name}?`,
      description: `Are you sure you want to permanently delete ${leadToDelete.name} (${leadToDelete.company}) and their outreach history from Adaptif Leads? This cannot be undone.`,
      onConfirm: async () => {
        const ok = await executeDeleteLeads([leadToDelete.id]);
        if (ok && drawerBackdrop) {
          drawerBackdrop.hidden = true;
          activeLead = null;
        }
      },
    });
  });

  const pullClickUpBtn = document.getElementById("pull-clickup-btn");
  pullClickUpBtn?.addEventListener("click", async () => {
    if (pullClickUpBtn.disabled) return;
    const statusEl = document.getElementById("clickup-test-status");
    pullClickUpBtn.disabled = true;
    pullClickUpBtn.textContent = "Pulling...";
    const res = await pullClickUpPipelineUpdates();
    if (statusEl && res?.ok) {
      statusEl.textContent = `Checked ${res.checked || 0} linked lead(s), updated ${res.updated || 0} pipeline status(es).`;
    }
    pullClickUpBtn.disabled = false;
    pullClickUpBtn.textContent = "Pull Pipeline Updates";
  });

  const registerClickUpWebhookBtn = document.getElementById("register-clickup-webhook-btn");
  registerClickUpWebhookBtn?.addEventListener("click", async () => {
    if (registerClickUpWebhookBtn.disabled) return;
    const statusEl = document.getElementById("clickup-test-status");
    registerClickUpWebhookBtn.disabled = true;
    registerClickUpWebhookBtn.textContent = "Registering...";
    try {
      const res = await fetch("/api/leads/clickup-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "register-webhook", origin: window.location.origin }),
      });
      const data = await res.json();
      if (statusEl) {
        statusEl.textContent =
          res.ok && data?.ok
            ? `Webhook active (${data.webhookId}) for [Test] Adaptif Lab - Sales.`
            : data?.error || "Could not register webhook.";
      }
    } catch {
      if (statusEl) statusEl.textContent = "Network error registering webhook.";
    } finally {
      registerClickUpWebhookBtn.disabled = false;
      registerClickUpWebhookBtn.textContent = "Register Webhook";
    }
  });

  if (initialClickUp?.configured) {
    setTimeout(() => {
      pullClickUpPipelineUpdates();
    }, 900);
  }

  // ─── Column Show / Hide Toggle (People + Companies) ───
  const HIDDEN_COLS_STORAGE_KEY = LEADS_STORAGE_KEYS?.hiddenPeopleCols || "adaptif_leads_hidden_cols_v1";
  const HIDDEN_CO_COLS_STORAGE_KEY = LEADS_STORAGE_KEYS?.hiddenCompanyCols || "adaptif_companies_hidden_cols_v1";
  const columnsToggleBtn = document.getElementById("columns-toggle-btn");
  const columnsToggleMenu = document.getElementById("columns-toggle-menu");
  const columnsListPeople = document.getElementById("columns-list-people");
  const columnsListCompanies = document.getElementById("columns-list-companies");
  const columnCheckboxes = Array.from(document.querySelectorAll("[data-col-toggle]"));

  const hiddenPeopleCols = loadHiddenCols?.(HIDDEN_COLS_STORAGE_KEY) || new Set();
  const hiddenCompanyCols = loadHiddenCols?.(HIDDEN_CO_COLS_STORAGE_KEY) || new Set();

  function applyColumnVisibility() {
    document.querySelectorAll("#people-table-wrap [data-col-key]").forEach((el) => {
      const key = el.getAttribute("data-col-key") || "";
      el.classList.toggle("col-hidden", hiddenPeopleCols.has(key));
    });
    document.querySelectorAll("#companies-table-wrap [data-col-key]").forEach((el) => {
      const key = el.getAttribute("data-col-key") || "";
      el.classList.toggle("col-hidden", hiddenCompanyCols.has(key));
    });
    columnCheckboxes.forEach((cb) => {
      const key = cb.getAttribute("data-col-toggle") || "";
      const view = cb.getAttribute("data-col-view") || "people";
      const set = view === "companies" ? hiddenCompanyCols : hiddenPeopleCols;
      cb.checked = !set.has(key);
    });
  }

  function syncColumnsMenuForView(view) {
    const isCo = view === "companies";
    if (columnsListPeople) columnsListPeople.hidden = isCo;
    if (columnsListCompanies) columnsListCompanies.hidden = !isCo;
  }

  applyColumnVisibility();
  syncColumnsMenuForView(currentView);

  const columnsToggleWrap = document.getElementById("columns-toggle-wrap");
  columnsToggleBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!columnsToggleMenu) return;
    const willOpen = !columnsToggleMenu.classList.contains("is-open");
    setAnimatedDropdownState(columnsToggleMenu, columnsToggleWrap, columnsToggleBtn, willOpen);
  });

  bindDropdownKeyboard({
    trigger: columnsToggleBtn,
    menu: columnsToggleMenu,
    isOpen: () => Boolean(columnsToggleMenu?.classList.contains("is-open")),
    toggleOpen: (open) => setAnimatedDropdownState(columnsToggleMenu, columnsToggleWrap, columnsToggleBtn, open),
  });

  columnsToggleMenu?.addEventListener("click", (e) => {
    e.stopPropagation();
  });

  columnCheckboxes.forEach((cb) => {
    cb.addEventListener("change", () => {
      const key = cb.getAttribute("data-col-toggle") || "";
      const view = cb.getAttribute("data-col-view") || "people";
      if (!key) return;
      const set = view === "companies" ? hiddenCompanyCols : hiddenPeopleCols;
      const storageKey = view === "companies" ? HIDDEN_CO_COLS_STORAGE_KEY : HIDDEN_COLS_STORAGE_KEY;
      if (cb.checked) set.delete(key);
      else set.add(key);
      saveHiddenCols?.(storageKey, set);
      applyColumnVisibility();
    });
  });

  document.addEventListener("click", () => {
    if (columnsToggleMenu?.classList.contains("is-open")) {
      setAnimatedDropdownState(columnsToggleMenu, columnsToggleWrap, columnsToggleBtn, false);
    }
  });

  initSmartCellPopover();

  drawerBackdrop?.addEventListener("click", (e) => {
    if (e.target === drawerBackdrop) closeDrawer();
  });

  document.getElementById("open-csv-modal-btn")?.addEventListener("click", () => {
    openModalById?.("csv-modal-backdrop");
  });

  document.getElementById("open-scrape-modal-btn")?.addEventListener("click", () => {
    openModalById?.("scrape-modal-backdrop");
  });

  const settingsBackdrop = document.getElementById("settings-modal-backdrop");
  const openSettings = initSettingsModalController?.() || (() => {
    if (settingsBackdrop) settingsBackdrop.hidden = false;
  });
  document.getElementById("open-settings-from-pill")?.addEventListener("click", openSettings);

  const freqSelect = document.getElementById("setting-frequency");
  const runHourSelect = document.getElementById("setting-run-hour");
  const minFitSettingSelect = document.getElementById("setting-min-fit");
  const capSelect = document.getElementById("setting-cap");
  const paceSelect = document.getElementById("setting-pace");
  const includeKeywordsInput = document.getElementById("setting-include-keywords");
  const excludeKeywordsInput = document.getElementById("setting-exclude-keywords");
  const klaviyoKeyInput = document.getElementById("setting-klaviyo-key");
  const klaviyoAutosyncSelect = document.getElementById("setting-klaviyo-autosync");
  const klaviyoListSelect = document.getElementById("setting-klaviyo-list");
  const klaviyoVerifiedSelect = document.getElementById("setting-klaviyo-verified-only");
  const klaviyoMinFitSelect = document.getElementById("setting-klaviyo-min-fit");
  const countdownEl = document.getElementById("scrape-countdown");
  const savedNote = document.getElementById("settings-saved-note");

  const settingsDropdowns = Array.from(document.querySelectorAll(".settings-dropdown"));

  function closeAllSettingsDropdowns() {
    settingsDropdowns.forEach((dd) => {
      dd.classList.remove("is-open");
      const trig = dd.querySelector(".settings-dropdown-trigger");
      const menu = dd.querySelector(".outreach-dropdown-menu");
      if (trig) trig.setAttribute("aria-expanded", "false");
      if (menu) {
        menu.classList.remove("is-open");
        menu.hidden = true;
      }
    });
  }

  function syncSettingsDropdown(inputEl) {
    const dd = inputEl?.closest(".settings-dropdown");
    if (!dd) return;
    const val = inputEl.value;
    const labelEl = dd.querySelector(".outreach-dropdown-label");
    const options = Array.from(dd.querySelectorAll(".outreach-dropdown-option"));
    options.forEach((opt) => {
      const match = opt.getAttribute("data-setting-val") === val;
      opt.classList.toggle("is-selected", match);
      if (match && labelEl) labelEl.textContent = opt.textContent?.trim() || val;
    });
  }

  settingsDropdowns.forEach((dd) => {
    const input = dd.querySelector('input[type="hidden"]');
    const trigger = dd.querySelector(".settings-dropdown-trigger");
    const menu = dd.querySelector(".outreach-dropdown-menu");
    const options = Array.from(dd.querySelectorAll(".outreach-dropdown-option"));

    trigger?.addEventListener("click", (e) => {
      e.stopPropagation();
      const wasOpen = dd.classList.contains("is-open");
      closeAllSettingsDropdowns();
      if (!wasOpen && menu && trigger) {
        menu.hidden = false;
        dd.classList.add("is-open");
        trigger.setAttribute("aria-expanded", "true");
        requestAnimationFrame(() => menu.classList.add("is-open"));
      }
    });

    options.forEach((opt) => {
      opt.addEventListener("click", (e) => {
        e.stopPropagation();
        if (input) {
          input.value = opt.getAttribute("data-setting-val") || "";
          syncSettingsDropdown(input);
        }
        closeAllSettingsDropdowns();
      });
    });
  });

  document.getElementById("people-tbody")?.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (!target.classList.contains("leads-row")) return;
    e.preventDefault();
    const leadId = target.getAttribute("data-lead-id");
    const lead = leadsData.find((l) => l.id === leadId);
    if (lead && drawerBackdrop) {
      openLeadDrawer(lead, "sheet", "email");
    }
  });

  document.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof Element) || !target.closest(".settings-dropdown")) {
      closeAllSettingsDropdowns();
    }
  });

  const waPhoneInput = document.getElementById("setting-wa-phone");
  const waCountryInput = document.getElementById("setting-wa-country-code");
  const waBusinessInput = document.getElementById("setting-wa-business");
  const waOpenModeSelect = document.getElementById("setting-wa-open-mode");

  if (initialSettings) {
    const wc = initialSettings.whatsappConfig || {};
    if (waPhoneInput) waPhoneInput.value = wc.senderPhone || "";
    if (waCountryInput) waCountryInput.value = wc.defaultCountryCode || "+1";
    if (waBusinessInput) waBusinessInput.value = wc.businessName || "Adaptif Studio";
    if (waOpenModeSelect) {
      waOpenModeSelect.value = wc.openMode === "wa_app" ? "wa_app" : "wa_web";
      syncSettingsDropdown(waOpenModeSelect);
    }
    if (freqSelect && initialSettings.frequency) {
      freqSelect.value = initialSettings.frequency;
      syncSettingsDropdown(freqSelect);
    }
    if (runHourSelect && typeof initialSettings.runHour === "number") {
      runHourSelect.value = String(initialSettings.runHour);
      syncSettingsDropdown(runHourSelect);
    }
    if (minFitSettingSelect && initialSettings.minFitScore) {
      minFitSettingSelect.value = String(initialSettings.minFitScore);
      syncSettingsDropdown(minFitSettingSelect);
    }
    if (capSelect && initialSettings.leadsPerRun) {
      capSelect.value = String(initialSettings.leadsPerRun);
      syncSettingsDropdown(capSelect);
    }
    if (paceSelect && initialSettings.pace) {
      paceSelect.value = initialSettings.pace;
      syncSettingsDropdown(paceSelect);
    }
    const ks = initialSettings.klaviyoSync || {};
    if (klaviyoAutosyncSelect) {
      klaviyoAutosyncSelect.value = ks.autoSyncEnabled === true ? "true" : "false";
      syncSettingsDropdown(klaviyoAutosyncSelect);
    }
    if (klaviyoListSelect) {
      klaviyoListSelect.value = ks.listId || initialKlaviyo?.listId || "";
      syncSettingsDropdown(klaviyoListSelect);
    }
    if (klaviyoVerifiedSelect) {
      klaviyoVerifiedSelect.value = ks.verifiedOnly === false ? "false" : "true";
      syncSettingsDropdown(klaviyoVerifiedSelect);
    }
    if (klaviyoMinFitSelect) {
      klaviyoMinFitSelect.value = String(typeof ks.minFitScore === "number" ? ks.minFitScore : 70);
      syncSettingsDropdown(klaviyoMinFitSelect);
    }
    if (Array.isArray(ks.triggerStatuses)) {
      const group = document.querySelector('[data-chip-group="klaviyoTriggerStatuses"]');
      group?.querySelectorAll(".settings-chip").forEach((chip) => {
        const val = chip.getAttribute("data-chip") || "";
        chip.classList.toggle("is-selected", ks.triggerStatuses.includes(val));
      });
    }
    if (includeKeywordsInput && Array.isArray(initialSettings.includeKeywords)) {
      includeKeywordsInput.value = initialSettings.includeKeywords.join(", ");
    }
    if (excludeKeywordsInput && Array.isArray(initialSettings.excludeKeywords)) {
      excludeKeywordsInput.value = initialSettings.excludeKeywords.join(", ");
    }

    function refreshCriteriaCounts() {
      document.querySelectorAll("[data-criteria-count]").forEach((badge) => {
        const key = badge.getAttribute("data-criteria-count");
        const groupEl = document.querySelector(`[data-chip-group="${key}"]`);
        if (!groupEl) return;
        const n = groupEl.querySelectorAll(".settings-chip.is-selected").length;
        badge.textContent = `${n} active`;
      });
    }

    function attachSettingsChipBehavior(chip) {
      if (!chip || chip.dataset.chipWired === "1") return;
      chip.dataset.chipWired = "1";
      chip.addEventListener("click", (e) => {
        const target = e.target;
        if (target instanceof Element && target.closest(".settings-chip-remove")) {
          e.stopPropagation();
          chip.remove();
          refreshCriteriaCounts();
          return;
        }
        chip.classList.toggle("is-selected");
        refreshCriteriaCounts();
      });
    }

    function createRemovableChip(groupEl, label, selected = true) {
      const clean = String(label || "").trim();
      if (!groupEl || !clean) return;
      const existing = Array.from(groupEl.querySelectorAll(".settings-chip")).find(
        (c) => (c.getAttribute("data-chip") || "").toLowerCase() === clean.toLowerCase()
      );
      if (existing) {
        existing.classList.add("is-selected");
        return;
      }
      const astroAttr = Array.from(groupEl.attributes).find((a) =>
        a.name.startsWith("data-astro-cid-")
      )?.name;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `settings-chip settings-chip--removable${selected ? " is-selected" : ""}`;
      btn.setAttribute("data-chip", clean);
      if (astroAttr) btn.setAttribute(astroAttr, "");
      const textSpan = document.createElement("span");
      textSpan.textContent = clean;
      if (astroAttr) textSpan.setAttribute(astroAttr, "");
      const removeSpan = document.createElement("span");
      removeSpan.className = "settings-chip-remove";
      removeSpan.setAttribute("aria-label", `Remove ${clean}`);
      removeSpan.textContent = "×";
      if (astroAttr) removeSpan.setAttribute(astroAttr, "");
      btn.append(textSpan, removeSpan);
      groupEl.appendChild(btn);
      attachSettingsChipBehavior(btn);
    }

    document.querySelectorAll("[data-chip-group]").forEach((group) => {
      const key = group.getAttribute("data-chip-group");
      const activeList = Array.isArray(initialSettings[key]) ? initialSettings[key] : null;
      if (!activeList) return;
      group.querySelectorAll(".settings-chip").forEach((chip) => {
        const val = chip.getAttribute("data-chip") || "";
        chip.classList.toggle("is-selected", activeList.includes(val));
      });
      if (["sizes", "industries", "roles", "signals"].includes(key || "")) {
        activeList.forEach((item) => createRemovableChip(group, item, true));
      }
    });

    document.querySelectorAll(".settings-chip").forEach((chip) => {
      attachSettingsChipBehavior(chip);
    });
    refreshCriteriaCounts();
  }

  let pipelineTagsList =
    Array.isArray(initialSettings?.pipelineStatuses) && initialSettings.pipelineStatuses.length > 0
      ? [...initialSettings.pipelineStatuses]
      : [
          { value: "new", label: "New" },
          { value: "contacted", label: "Contacted" },
          { value: "called", label: "Called" },
          { value: "replied", label: "Replied" },
          { value: "interested", label: "Interested" },
          { value: "bounced", label: "Bounced" },
        ];

  function syncPipelineTagsEverywhere(tags) {
    const list = Array.isArray(tags) && tags.length > 0 ? tags : pipelineTagsList;
    pipelineTagsList = list;
    Object.keys(STATUS_LABELS).forEach((k) => delete STATUS_LABELS[k]);
    list.forEach((t) => {
      STATUS_LABELS[t.value] = t.label;
    });

    const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
    const addRowHtml = `<div class="dropdown-add-tag-row">
      <input type="text" class="adaptif-input dropdown-add-tag-input" placeholder="New tag..." maxlength="32" aria-label="New pipeline tag" />
      <button type="button" class="cms-btn dropdown-add-tag-btn" data-inline-add-tag>+ Add</button>
    </div>`;

    document.querySelectorAll("body > .row-status-menu").forEach((menu) => {
      const leadId = menu.getAttribute("data-lead-id") || "";
      const row = document.querySelector(`#people-tbody .leads-row[data-lead-id="${CSS.escape(leadId)}"]`);
      const currentVal = row?.getAttribute("data-pipeline-status") || "new";
      menu.innerHTML = [
        ...list.map(
          (st) =>
            `<button type="button" class="outreach-dropdown-option ${currentVal === st.value ? "is-selected" : ""}" data-status-val="${esc(st.value)}" role="option">${esc(st.label)}</button>`
        ),
        addRowHtml,
      ].join("");
      const lbl = row?.querySelector(".row-status-label");
      if (lbl) lbl.textContent = STATUS_LABELS[currentVal] || currentVal;
    });

    const drawerMenuEl = document.getElementById("drawer-status-menu");
    if (drawerMenuEl) {
      const currentStatus = activeLead?.outreachStatus || "new";
      drawerMenuEl.innerHTML = [
        ...list.map(
          (st) =>
            `<button type="button" class="outreach-dropdown-option ${currentStatus === st.value ? "is-selected" : ""}" data-status-val="${esc(st.value)}" role="option">${esc(st.label)}</button>`
        ),
        addRowHtml,
      ].join("");
      syncPipelineStatusPills(currentStatus);
    }

    const pipelineColMenu = document.querySelector('[data-filter-menu-for="filter-pipeline-status"]');
    if (pipelineColMenu) {
      const activeFilter = document.getElementById("filter-pipeline-status")?.value || "all";
      pipelineColMenu.innerHTML = [
        `<button type="button" class="outreach-dropdown-option ${activeFilter === "all" ? "is-selected" : ""}" data-filter-val="all" data-filter-short="" role="option">All statuses</button>`,
        ...list.map(
          (st) =>
            `<button type="button" class="outreach-dropdown-option ${activeFilter === st.value ? "is-selected" : ""}" data-filter-val="${esc(st.value)}" data-filter-short="${esc(st.label)}" role="option">${esc(st.label)}</button>`
        ),
        addRowHtml,
      ].join("");
    }

    const kGroup = document.querySelector('[data-chip-group="klaviyoTriggerStatuses"]');
    if (kGroup) {
      const selectedSet = new Set(
        Array.from(kGroup.querySelectorAll(".settings-chip.is-selected")).map((c) => c.getAttribute("data-chip") || "")
      );
      const astroAttr = Array.from(kGroup.attributes).find((a) => a.name.startsWith("data-astro-cid-"))?.name;
      kGroup.innerHTML = "";
      list.forEach((st) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `settings-chip${selectedSet.has(st.value) ? " is-selected" : ""}`;
        btn.setAttribute("data-chip", st.value);
        btn.textContent = st.label;
        if (astroAttr) btn.setAttribute(astroAttr, "");
        kGroup.appendChild(btn);
        attachSettingsChipBehavior(btn);
      });
    }
  }

  function addInlinePipelineTag(rawLabel, assignToLeadId = "") {
    const label = String(rawLabel || "").trim().slice(0, 32);
    const val = slugifyPipelineValue(label);
    if (!label || !val) return null;
    if (!pipelineTagsList.some((t) => t.value === val)) {
      pipelineTagsList = [...pipelineTagsList, { value: val, label }];
      syncPipelineTagsEverywhere(pipelineTagsList);
      fetch("/api/leads/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(collectScrapeSettingsPayload()),
      }).catch((err) => console.error("Failed to save new pipeline tag:", err));
    }
    if (assignToLeadId) {
      updateLeadPipelineStatus(assignToLeadId, val, { persist: true });
    }
    return val;
  }

  function syncCustomDropdownValue(inputId, val) {
    const inp = document.getElementById(inputId);
    const wrap = document.querySelector(`[data-custom-dropdown="${inputId}"]`);
    const lbl = document.querySelector(`[data-custom-select-label="${inputId}"]`);
    const strVal = String(val ?? "");
    if (inp instanceof HTMLInputElement) inp.value = strVal;
    let matchedText = strVal;
    wrap?.querySelectorAll(`[data-custom-select-for="${inputId}"]`).forEach((opt) => {
      const isSel = (opt.getAttribute("data-val") ?? "") === strVal;
      opt.classList.toggle("is-selected", isSel);
      if (isSel) matchedText = opt.textContent?.trim() || strVal;
    });
    if (lbl) lbl.textContent = matchedText;
  }

  document.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    const optBtn = target.closest("[data-custom-select-for]");
    if (optBtn) {
      const targetId = optBtn.getAttribute("data-custom-select-for");
      const val = optBtn.getAttribute("data-val") ?? "";
      if (targetId) syncCustomDropdownValue(targetId, val);
      const dd = optBtn.closest("[data-custom-dropdown]");
      const menu = dd?.querySelector(".outreach-dropdown-menu");
      const trig = dd?.querySelector(".outreach-dropdown-trigger");
      setAnimatedDropdownState(menu, dd, trig, false);
      return;
    }
    const trigBtn = target.closest("[data-custom-dropdown] > .outreach-dropdown-trigger");
    if (trigBtn) {
      e.stopPropagation();
      const dd = trigBtn.closest("[data-custom-dropdown]");
      const menu = dd?.querySelector(".outreach-dropdown-menu");
      const willOpen = !menu?.classList.contains("is-open");
      document.querySelectorAll("[data-custom-dropdown] > .outreach-dropdown-menu.is-open").forEach((m) => {
        if (m !== menu) {
          const otherDd = m.closest("[data-custom-dropdown]");
          setAnimatedDropdownState(m, otherDd, otherDd?.querySelector(".outreach-dropdown-trigger"), false);
        }
      });
      setAnimatedDropdownState(menu, dd, trigBtn, willOpen);
      return;
    }
    if (!target.closest("[data-custom-dropdown]")) {
      document.querySelectorAll("[data-custom-dropdown] > .outreach-dropdown-menu.is-open").forEach((m) => {
        const otherDd = m.closest("[data-custom-dropdown]");
        setAnimatedDropdownState(m, otherDd, otherDd?.querySelector(".outreach-dropdown-trigger"), false);
      });
    }
  });

  // Dedicated Security & Engine Internals Modal Logic
  const engineModal = document.getElementById("engine-internals-modal-backdrop");
  const engineNoiseListEl = document.getElementById("engine-noise-domains-list");
  const engineNoiseInputEl = document.getElementById("eng-add-noise-domain-input");
  const engineWeightsTotalEl = document.getElementById("eng-weights-total");
  const DEFAULT_ENGINE_UI = {
    blockedNoiseDomains: [
      "wikipedia.org", "youtube.com", "facebook.com", "instagram.com", "twitter.com", "x.com",
      "medium.com", "reddit.com", "quora.com", "clutch.co", "g2.com", "capterra.com",
      "glassdoor.com", "indeed.com", "yelp.com", "forbes.com", "techcrunch.com",
      "github.com", "ycombinator.com", "remotive.com", "arbeitnow.com",
    ],
    humanDelayMinMs: 800,
    humanDelayMaxMs: 1600,
    safeDelayMinMs: 1800,
    safeDelayMaxMs: 3200,
    enableRemotive: true,
    enableArbeitnow: true,
    remotiveCategory: "design",
    enableSerperDorks: true,
    enableHnFallback: true,
    crawlPaths: ["/about", "/team", "/contact"],
    crawlTimeoutMs: 3500,
    enableDnsMxCheck: true,
    fitWeightCompany: 35,
    fitWeightSignal: 40,
    fitWeightReachability: 25,
  };

  const engineTargetRolesListEl = document.getElementById("engine-target-roles-list");
  const engineTargetRoleInputEl = document.getElementById("eng-add-target-role-input");
  const engineTargetRolesCountEl = document.getElementById("eng-target-roles-count");
  const engineNoiseDomainsCountEl = document.getElementById("eng-noise-domains-count");

  function escapeChipHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  }

  function renderEngineChipList(listEl, items, attrName, countEl, unitLabel) {
    if (!listEl) return;
    const clean = Array.from(new Set((items || []).filter(Boolean)));
    listEl.innerHTML = clean
      .map(
        (val) => `<div class="engine-noise-item" ${attrName}="${escapeChipHtml(val)}">
          <span>${escapeChipHtml(val)}</span>
          <button type="button" class="engine-noise-remove" aria-label="Remove ${escapeChipHtml(val)}" title="Remove ${escapeChipHtml(val)}">×</button>
        </div>`
      )
      .join("");
    if (countEl) {
      countEl.textContent = `${clean.length} ${unitLabel}`;
    }
  }

  function syncEngineChipCount(listEl, attrName, countEl, unitLabel) {
    if (!listEl || !countEl) return;
    const n = listEl.querySelectorAll(`[${attrName}]`).length;
    countEl.textContent = `${n} ${unitLabel}`;
  }

  function renderTargetRolesList(roles) {
    renderEngineChipList(engineTargetRolesListEl, roles, "data-target-role", engineTargetRolesCountEl, "active");
  }

  function renderNoiseDomainsList(domains) {
    renderEngineChipList(engineNoiseListEl, domains, "data-noise-domain", engineNoiseDomainsCountEl, "blocked");
  }

  function updateEngineWeightsSum() {
    if (!engineWeightsTotalEl) return;
    const c = Number(document.getElementById("eng-w-company")?.value || 0);
    const s = Number(document.getElementById("eng-w-signal")?.value || 0);
    const r = Number(document.getElementById("eng-w-reach")?.value || 0);
    engineWeightsTotalEl.textContent = `Total weight: ${c + s + r}%`;
  }

  function applyEngineConfigToUi(cfg) {
    const e = { ...DEFAULT_ENGINE_UI, ...(cfg || {}) };
    renderNoiseDomainsList(e.blockedNoiseDomains);
    const setVal = (id, v) => {
      const el = document.getElementById(id);
      if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) el.value = String(v);
    };
    setVal("eng-human-min", e.humanDelayMinMs);
    setVal("eng-human-max", e.humanDelayMaxMs);
    setVal("eng-safe-min", e.safeDelayMinMs);
    setVal("eng-safe-max", e.safeDelayMaxMs);
    setVal("eng-crawl-timeout", e.crawlTimeoutMs);
    syncCustomDropdownValue("eng-dns-mx", e.enableDnsMxCheck ? "true" : "false");
    setVal("eng-crawl-paths", Array.isArray(e.crawlPaths) ? e.crawlPaths.join(", ") : "/about, /team, /contact");
    syncCustomDropdownValue("eng-remotive", e.enableRemotive ? "true" : "false");
    syncCustomDropdownValue("eng-arbeitnow", e.enableArbeitnow ? "true" : "false");
    const remCats = Array.isArray(e.remotiveCategories) && e.remotiveCategories.length > 0
      ? e.remotiveCategories.join(", ")
      : e.remotiveCategory || DEFAULT_REMOTIVE_CATEGORIES.join(", ");
    setVal("eng-remotive-cat", remCats);
    renderTargetRolesList(
      Array.isArray(e.targetRoleKeywords) && e.targetRoleKeywords.length > 0
        ? e.targetRoleKeywords
        : DEFAULT_TARGET_ROLE_KEYWORDS
    );
    syncCustomDropdownValue("eng-serper", e.enableSerperDorks ? "true" : "false");
    syncCustomDropdownValue("eng-hn", e.enableHnFallback ? "true" : "false");
    setVal("eng-w-company", e.fitWeightCompany);
    setVal("eng-w-signal", e.fitWeightSignal);
    setVal("eng-w-reach", e.fitWeightReachability);
    updateEngineWeightsSum();
  }

  function collectEngineInternalsPayload() {
    const domains = Array.from(engineNoiseListEl?.querySelectorAll("[data-noise-domain]") || [])
      .map((el) => el.getAttribute("data-noise-domain") || "")
      .filter(Boolean);
    const paths = String(document.getElementById("eng-crawl-paths")?.value || "")
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);
    const remotiveCategories = String(document.getElementById("eng-remotive-cat")?.value || "")
      .split(",")
      .map((c) => c.trim().toLowerCase())
      .filter(Boolean);
    const targetRoleKeywords = Array.from(
      engineTargetRolesListEl?.querySelectorAll("[data-target-role]") || []
    )
      .map((el) => (el.getAttribute("data-target-role") || "").trim().toLowerCase())
      .filter(Boolean);
    return {
      blockedNoiseDomains: domains,
      humanDelayMinMs: Number(document.getElementById("eng-human-min")?.value || 800),
      humanDelayMaxMs: Number(document.getElementById("eng-human-max")?.value || 1600),
      safeDelayMinMs: Number(document.getElementById("eng-safe-min")?.value || 1800),
      safeDelayMaxMs: Number(document.getElementById("eng-safe-max")?.value || 3200),
      crawlTimeoutMs: Number(document.getElementById("eng-crawl-timeout")?.value || 3500),
      remotiveCategory: remotiveCategories[0] || "design",
      remotiveCategories: remotiveCategories.length ? remotiveCategories : ["design", "marketing", "product"],
      targetRoleKeywords,
      enableDnsMxCheck: document.getElementById("eng-dns-mx")?.value !== "false",
      crawlPaths: paths.length > 0 ? paths : ["/about", "/team", "/contact"],
      enableRemotive: document.getElementById("eng-remotive")?.value !== "false",
      enableArbeitnow: document.getElementById("eng-arbeitnow")?.value !== "false",
      enableSerperDorks: document.getElementById("eng-serper")?.value !== "false",
      enableHnFallback: document.getElementById("eng-hn")?.value !== "false",
      fitWeightCompany: Number(document.getElementById("eng-w-company")?.value ?? 35),
      fitWeightSignal: Number(document.getElementById("eng-w-signal")?.value ?? 40),
      fitWeightReachability: Number(document.getElementById("eng-w-reach")?.value ?? 25),
    };
  }

  applyEngineConfigToUi(initialSettings?.engineConfig);

  ["open-engine-modal-btn", "open-engine-from-settings-btn"].forEach((id) => {
    document.getElementById(id)?.addEventListener("click", () => {
      if (id === "open-engine-from-settings-btn") {
        const sb = document.getElementById("settings-modal-backdrop");
        if (sb) sb.hidden = true;
      }
      if (engineModal) engineModal.hidden = false;
    });
  });

  engineNoiseListEl?.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (target.closest(".engine-noise-remove")) {
      target.closest(".engine-noise-item")?.remove();
      syncEngineChipCount(engineNoiseListEl, "data-noise-domain", engineNoiseDomainsCountEl, "blocked");
    }
  });

  function addNoiseDomainFromInput() {
    if (!(engineNoiseInputEl instanceof HTMLInputElement) || !engineNoiseListEl) return;
    const rawParts = engineNoiseInputEl.value
      .split(/[,\n;]+/)
      .map((p) =>
        p
          .trim()
          .toLowerCase()
          .replace(/^https?:\/\//, "")
          .replace(/^www\./, "")
          .split("/")[0]
      )
      .filter((d) => d && d.includes("."));
    if (!rawParts.length) return;
    const existing = Array.from(engineNoiseListEl.querySelectorAll("[data-noise-domain]")).map((el) =>
      el.getAttribute("data-noise-domain")
    );
    const merged = [...rawParts.filter((d) => !existing.includes(d)), ...existing];
    renderNoiseDomainsList(Array.from(new Set(merged)));
    engineNoiseInputEl.value = "";
  }

  engineTargetRolesListEl?.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (target.closest(".engine-noise-remove")) {
      target.closest(".engine-noise-item")?.remove();
      syncEngineChipCount(engineTargetRolesListEl, "data-target-role", engineTargetRolesCountEl, "active");
    }
  });

  function addTargetRoleFromInput() {
    if (!(engineTargetRoleInputEl instanceof HTMLInputElement) || !engineTargetRolesListEl) return;
    const rawParts = engineTargetRoleInputEl.value
      .split(/[,\n;]+/)
      .map((p) => p.trim().toLowerCase())
      .filter(Boolean);
    if (!rawParts.length) return;
    const existing = Array.from(engineTargetRolesListEl.querySelectorAll("[data-target-role]")).map((el) =>
      el.getAttribute("data-target-role")
    );
    const merged = [...rawParts.filter((r) => !existing.includes(r)), ...existing];
    renderTargetRolesList(Array.from(new Set(merged)));
    engineTargetRoleInputEl.value = "";
  }

  document.getElementById("eng-add-target-role-btn")?.addEventListener("click", addTargetRoleFromInput);
  engineTargetRoleInputEl?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addTargetRoleFromInput();
    }
  });

  document.getElementById("reclassify-legacy-emails-btn")?.addEventListener("click", async () => {
    const btn = document.getElementById("reclassify-legacy-emails-btn");
    const note = document.getElementById("reclassify-legacy-emails-note");
    if (btn instanceof HTMLButtonElement) btn.disabled = true;
    if (note) note.textContent = "Checking leads...";
    try {
      const res = await fetch("/api/leads/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reclassify-emails" }),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        if (note) {
          note.textContent = `Updated ${data.downgradedToInferred} of ${data.scanned} leads.`;
        }
        if (Array.isArray(data.updatedIds) && data.updatedIds.length > 0) {
          const idSet = new Set(data.updatedIds);
          leadsData.forEach((l) => {
            if (idSet.has(l.id)) l.emailStatus = "inferred";
          });
          document.querySelectorAll("#people-tbody .leads-row").forEach((row) => {
            if (idSet.has(row.getAttribute("data-lead-id") || "")) {
              row.setAttribute("data-email-status", "inferred");
              const dot = row.querySelector(".email-dot");
              if (dot) {
                dot.className = "email-dot email-dot--role";
              }
              const trig = row.querySelector(".email-dot-trigger");
              if (trig) {
                const msg = "Generic company inbox (higher bounce / lower reply rate)";
                trig.setAttribute("data-dot-tooltip", msg);
                trig.setAttribute("aria-label", msg);
              }
            }
          });
          applyFilters(false);
        }
      } else if (note) {
        note.textContent = data?.error || "Could not reclassify emails.";
      }
    } catch {
      if (note) note.textContent = "Network error while reclassifying emails.";
    } finally {
      if (btn instanceof HTMLButtonElement) btn.disabled = false;
    }
  });

  document.getElementById("eng-add-noise-domain-btn")?.addEventListener("click", addNoiseDomainFromInput);
  engineNoiseInputEl?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addNoiseDomainFromInput();
    }
  });

  ["eng-w-company", "eng-w-signal", "eng-w-reach"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", updateEngineWeightsSum);
  });

  document.getElementById("reset-engine-defaults-btn")?.addEventListener("click", () => {
    applyEngineConfigToUi(DEFAULT_ENGINE_UI);
  });

  document.getElementById("save-engine-internals-btn")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const noteEl = document.getElementById("engine-saved-note");
    if (btn instanceof HTMLButtonElement) btn.disabled = true;
    try {
      const engineConfig = collectEngineInternalsPayload();
      const res = await fetch("/api/leads/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...collectScrapeSettingsPayload(), engineConfig }),
      });
      if (res.ok) {
        if (initialSettings) initialSettings.engineConfig = engineConfig;
        if (noteEl) {
          noteEl.hidden = false;
          setTimeout(() => (noteEl.hidden = true), 2200);
        }
      }
    } catch (err) {
      console.error("Failed to save engine config:", err);
    } finally {
      if (btn instanceof HTMLButtonElement) btn.disabled = false;
    }
  });

  document.querySelectorAll("[data-add-criteria-btn]").forEach((btn) => {
    const groupKey = btn.getAttribute("data-add-criteria-btn");
    const groupEl = document.querySelector(`[data-chip-group="${groupKey}"]`);
    const inputEl = document.querySelector(`[data-add-criteria-input="${groupKey}"]`);
    const addCriterion = () => {
      if (!(inputEl instanceof HTMLInputElement) || !groupEl) return;
      const val = inputEl.value.trim();
      if (!val) return;
      createRemovableChip(groupEl, val, true);
      inputEl.value = "";
      refreshCriteriaCounts();
    };
    btn.addEventListener("click", addCriterion);
    inputEl?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        addCriterion();
      }
    });
  });

  let autoScrapeInFlight = false;

  async function triggerAutoScrape() {
    if (autoScrapeInFlight) return;
    autoScrapeInFlight = true;
    if (countdownEl) countdownEl.textContent = "Running auto-scrape...";
    try {
      const enabledSources = Array.from(
        document.querySelectorAll('[data-chip-group="sources"] .settings-chip.is-selected')
      ).map((c) => c.getAttribute("data-chip") || "");
      const technique = enabledSources.includes("Job Board Signal") ? "jobs" : "dorks";
      const res = await fetch("/api/leads/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ technique, query: "design" }),
      });
      if (res.ok) {
        setTimeout(() => window.location.reload(), 600);
        return;
      }
    } catch (err) {
      console.error("Auto-scrape failed:", err);
    }
    autoScrapeInFlight = false;
  }

  const countdownGroupEl = document.getElementById("autoscrape-pill-group");
  const countdownLabelEl = document.getElementById("scrape-countdown-label");
  const toggleAutoScrapeBtn = document.getElementById("toggle-autoscrape-btn");
  const pauseIconEl = toggleAutoScrapeBtn?.querySelector(".autoscrape-icon-pause");
  const playIconEl = toggleAutoScrapeBtn?.querySelector(".autoscrape-icon-play");
  let lastActiveScrapeFreq =
    initialSettings?.frequency && initialSettings.frequency !== "manual"
      ? initialSettings.frequency
      : "daily";

  function collectScrapeSettingsPayload() {
    const splitCsv = (val) =>
      String(val || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

    const payload = {
      frequency: freqSelect?.value || "daily",
      runHour: Number(runHourSelect?.value ?? 8),
      minFitScore: Number(minFitSettingSelect?.value || 70),
      leadsPerRun: Number(capSelect?.value || 50),
      pace: paceSelect?.value || "human",
      includeKeywords: splitCsv(includeKeywordsInput?.value),
      excludeKeywords: splitCsv(excludeKeywordsInput?.value),
    };
    document.querySelectorAll("[data-chip-group]").forEach((group) => {
      const key = group.getAttribute("data-chip-group");
      if (!key || key === "klaviyoTriggerStatuses") return;
      payload[key] = Array.from(group.querySelectorAll(".settings-chip.is-selected")).map(
        (c) => c.getAttribute("data-chip") || ""
      );
    });

    const klaviyoTriggers = Array.from(
      document.querySelectorAll('[data-chip-group="klaviyoTriggerStatuses"] .settings-chip.is-selected')
    ).map((c) => c.getAttribute("data-chip") || "");

    payload.klaviyoSync = {
      autoSyncEnabled: klaviyoAutosyncSelect?.value === "true",
      listId: klaviyoListSelect?.value || "",
      verifiedOnly: klaviyoVerifiedSelect?.value !== "false",
      minFitScore: Number(klaviyoMinFitSelect?.value ?? 70),
      triggerStatuses: klaviyoTriggers.length > 0 ? klaviyoTriggers : ["interested"],
    };
    payload.whatsappConfig = {
      senderPhone: document.getElementById("setting-wa-phone")?.value?.trim() || "",
      defaultCountryCode: document.getElementById("setting-wa-country-code")?.value?.trim() || "+1",
      businessName: document.getElementById("setting-wa-business")?.value?.trim() || "Adaptif Studio",
      openMode: document.getElementById("setting-wa-open-mode")?.value === "wa_app" ? "wa_app" : "wa_web",
    };
    payload.pipelineStatuses = pipelineTagsList;
    if (initialSettings) {
      initialSettings.whatsappConfig = payload.whatsappConfig;
      initialSettings.pipelineStatuses = payload.pipelineStatuses;
    }
    return payload;
  }

  function syncAutoScrapeToggleUI(isPaused) {
    if (countdownGroupEl) countdownGroupEl.classList.toggle("is-paused", isPaused);
    if (countdownLabelEl) {
      countdownLabelEl.textContent = isPaused ? "Auto-scrape" : "Next auto-scrape in";
    }
    if (toggleAutoScrapeBtn) {
      toggleAutoScrapeBtn.setAttribute("aria-pressed", isPaused ? "true" : "false");
      toggleAutoScrapeBtn.setAttribute(
        "aria-label",
        isPaused ? "Resume auto-scrape" : "Pause auto-scrape"
      );
      toggleAutoScrapeBtn.setAttribute(
        "title",
        isPaused ? "Resume auto-scrape" : "Pause auto-scrape"
      );
    }
    if (pauseIconEl) pauseIconEl.toggleAttribute("hidden", isPaused);
    if (playIconEl) playIconEl.toggleAttribute("hidden", !isPaused);
  }

  toggleAutoScrapeBtn?.addEventListener("click", async () => {
    if (!freqSelect || toggleAutoScrapeBtn.disabled) return;
    const currentlyPaused = freqSelect.value === "manual";
    if (!currentlyPaused) {
      lastActiveScrapeFreq = freqSelect.value || "daily";
    }
    const nextFreq = currentlyPaused ? lastActiveScrapeFreq : "manual";
    freqSelect.value = nextFreq;
    syncSettingsDropdown(freqSelect);
    updateCountdown();

    toggleAutoScrapeBtn.disabled = true;
    try {
      await fetch("/api/leads/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(collectScrapeSettingsPayload()),
      });
    } catch (err) {
      console.error("Failed to toggle auto-scrape:", err);
    } finally {
      toggleAutoScrapeBtn.disabled = false;
    }
  });

  function updateCountdown() {
    if (!countdownEl || autoScrapeInFlight) return;
    const freq = freqSelect?.value || "daily";
    if (freq !== "manual") {
      lastActiveScrapeFreq = freq;
    }
    if (freq === "manual") {
      syncAutoScrapeToggleUI(true);
      countdownEl.textContent = "Paused";
      return;
    }
    syncAutoScrapeToggleUI(false);
    const now = new Date();
    const target = new Date(now);
    const baseHour = Number(runHourSelect?.value ?? 8);
    if (freq === "12h") {
      const secondHour = (baseHour + 12) % 24;
      const candidates = [baseHour, secondHour].sort((a, b) => a - b);
      const nextH = candidates.find((h) => h > now.getHours() || (h === now.getHours() && now.getMinutes() === 0 && now.getSeconds() === 0));
      if (typeof nextH === "number") {
        target.setHours(nextH, 0, 0, 0);
      } else {
        target.setDate(target.getDate() + 1);
        target.setHours(candidates[0], 0, 0, 0);
      }
    } else {
      target.setHours(baseHour, 0, 0, 0);
      if (target <= now) target.setDate(target.getDate() + 1);
    }
    const diffSec = Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000));
    if (diffSec === 0) {
      triggerAutoScrape();
      return;
    }
    const h = String(Math.floor(diffSec / 3600)).padStart(2, "0");
    const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, "0");
    const s = String(diffSec % 60).padStart(2, "0");
    countdownEl.textContent = `${h}h ${m}m ${s}s`;
  }

  updateCountdown();
  setInterval(updateCountdown, 1000);

  document.getElementById("test-search-api-btn")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const statusEl = document.getElementById("search-test-status");
    if (btn instanceof HTMLButtonElement) btn.disabled = true;
    if (statusEl) statusEl.textContent = "Testing connection...";
    try {
      const res = await fetch("/api/leads/test-search");
      const data = await res.json();
      if (statusEl) statusEl.textContent = data.message || "Check complete.";
    } catch {
      if (statusEl) statusEl.textContent = "Connection test failed.";
    } finally {
      if (btn instanceof HTMLButtonElement) btn.disabled = false;
    }
  });

  document.getElementById("test-klaviyo-btn")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const statusEl = document.getElementById("klaviyo-test-status");
    const badgeEl = document.getElementById("klaviyo-conn-badge");
    const listDd = document.getElementById("klaviyo-list-dropdown");
    const listMenu = listDd?.querySelector(".outreach-dropdown-menu");
    if (btn instanceof HTMLButtonElement) btn.disabled = true;
    if (statusEl) statusEl.textContent = "Testing Klaviyo connection & fetching lists...";
    try {
      const apiKey = (klaviyoKeyInput?.value || "").trim();
      const res = await fetch("/api/klaviyo/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(apiKey ? { apiKey } : {}),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        const lists = Array.isArray(data.lists) ? data.lists : [];
        if (initialKlaviyo) {
          initialKlaviyo.hasApiKey = true;
          initialKlaviyo.cachedLists = lists;
        }
        if (badgeEl) {
          badgeEl.textContent = "Connected";
          badgeEl.className = "adaptif-tag adaptif-tag--cyan";
        }
        if (statusEl) {
          statusEl.textContent = `Connected. Loaded ${lists.length} list(s) from Klaviyo.`;
        }
        if (listMenu && klaviyoListSelect) {
          const currentVal = klaviyoListSelect.value || "";
          listMenu.innerHTML = [
            `<button type="button" class="outreach-dropdown-option" data-setting-val="" role="option">Profile only (No list)</button>`,
            ...lists.map(
              (l) =>
                `<button type="button" class="outreach-dropdown-option" data-setting-val="${String(l.id).replace(/"/g, "&quot;")}" role="option">${String(l.name).replace(/</g, "&lt;")}</button>`
            ),
          ].join("");
          listMenu.querySelectorAll(".outreach-dropdown-option").forEach((opt) => {
            opt.addEventListener("click", (ev) => {
              ev.stopPropagation();
              klaviyoListSelect.value = opt.getAttribute("data-setting-val") || "";
              syncSettingsDropdown(klaviyoListSelect);
              closeAllSettingsDropdowns();
            });
          });
          klaviyoListSelect.value = currentVal;
          syncSettingsDropdown(klaviyoListSelect);
        }
        if (klaviyoKeyInput && apiKey) klaviyoKeyInput.value = "";
      } else {
        if (badgeEl) {
          badgeEl.textContent = "Not Configured";
          badgeEl.className = "adaptif-tag adaptif-tag--muted";
        }
        if (statusEl) statusEl.textContent = data?.error || "Klaviyo connection failed.";
      }
    } catch {
      if (statusEl) statusEl.textContent = "Klaviyo connection test failed.";
    } finally {
      if (btn instanceof HTMLButtonElement) btn.disabled = false;
    }
  });

  document.getElementById("save-scrape-settings-btn")?.addEventListener("click", async () => {
    const payload = collectScrapeSettingsPayload();

    try {
      const newKlaviyoKey = (klaviyoKeyInput?.value || "").trim();
      if (newKlaviyoKey || payload.klaviyoSync.listId) {
        await fetch("/api/klaviyo/config", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            enabled: true,
            ...(newKlaviyoKey ? { apiKey: newKlaviyoKey } : {}),
            listId: payload.klaviyoSync.listId,
          }),
        }).catch(() => {});
        if (klaviyoKeyInput && newKlaviyoKey) klaviyoKeyInput.value = "";
      }

      const res = await fetch("/api/leads/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        updateCountdown();
        if (savedNote) {
          savedNote.textContent = "Saved to PostgreSQL";
          savedNote.hidden = false;
          setTimeout(() => {
            savedNote.hidden = true;
            if (settingsBackdrop) settingsBackdrop.hidden = true;
          }, 650);
        } else if (settingsBackdrop) {
          settingsBackdrop.hidden = true;
        }
      }
    } catch (err) {
      console.error("Failed to save scrape settings:", err);
    }
  });

  initCsvImportController?.();

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeDrawer();
      const csvModal = document.getElementById("csv-modal-backdrop");
      const scrapeModal = document.getElementById("scrape-modal-backdrop");
      if (csvModal) csvModal.hidden = true;
      if (scrapeModal) scrapeModal.hidden = true;
      if (settingsBackdrop) settingsBackdrop.hidden = true;
    } else if (event.key === "/" && searchInput && document.activeElement !== searchInput) {
      const tag = (document.activeElement?.tagName || "").toLowerCase();
      if (tag !== "input" && tag !== "textarea" && tag !== "select") {
        event.preventDefault();
        searchInput.focus();
      }
    }
  });
  const savedDrawerLeadId = typeof loadSessionDrawerLead === "function" ? loadSessionDrawerLead() : "";
  if (savedDrawerLeadId && drawerBackdrop) {
    const restoredLead = leadsData.find((l) => l.id === savedDrawerLeadId);
    if (restoredLead) {
      requestAnimationFrame(() => openLeadDrawer(restoredLead, "sheet", "email"));
    }
  }
};
window.__adaptifBootLeads = bootLeads;
bootLeads();

}

import { initLeadsApp } from "./leadsApp";
import { initCmsTabsIndicators } from "../../lib/cmsTabs";
import { installRichTextGlobal } from "../../lib/app/richTextClient";
import { buildOutreachEmailHtml, plainTextToRichHtml, richHtmlToPlainText } from "../../lib/leadsEmailTemplate";
import {
  bindDropdownKeyboard,
  focusMenuOption,
  getMenuOptions,
  handleMenuArrowKeys,
  setAnimatedDropdownState,
  toggleDropdownAnimated,
} from "../../lib/leadsDropdownUtils";
import {
  LEADS_STORAGE_KEYS,
  loadActiveView,
  loadHiddenCols,
  loadPerPage,
  loadSessionDrawerLead,
  loadSessionPages,
  loadSessionSearch,
  loadSmartFilters,
  saveActiveView,
  saveHiddenCols,
  savePerPage,
  saveSessionDrawerLead,
  saveSessionPages,
  saveSessionSearch,
  saveSmartFilters,
} from "../../lib/leadsStateStorage";
import {
  closeModalById,
  createDeleteConfirmController,
  openModalById,
} from "../../lib/leadsModalUtils";
import {
  exportLeadsArrayToCsv,
  initBulkSelection,
} from "../../lib/leadsBulkUtils";
import {
  createLeadHistoryController,
} from "../../lib/leadsHistoryUtils";
import {
  renderActivityHistory,
  submitLeadActivityNote,
  hasRichTextContent,
  initActivityHistoryController,
} from "../../lib/leadsActivityUtils";
import {
  initClickUpSyncController,
  initKlaviyoSyncController,
} from "../../lib/leadsCrmSyncUtils";
import {
  initLeadListsController,
} from "../../lib/leadsListUtils";
import {
  executeDeleteLeads as executeDeleteLeadsHelper,
} from "../../lib/leadsDeleteUtils";
import {
  initCsvImportController,
} from "../../lib/leadsCsvImportUtils";
import {
  initScrapeAndScanController,
} from "../../lib/leadsScrapeUtils";
import {
  initSettingsModalController,
} from "../../lib/leadsSettingsUtils";
import {
  initSmartFilterBar,
} from "../../lib/leadsSmartFilterUtils";
import {
  initFieldGlowAndCaret,
} from "../fieldGlowAndCaret";
import {
  initListsPanel,
} from "./listsPanel";
(window as any).__adaptifInitListsPanel = initListsPanel;
initFieldGlowAndCaret();
import {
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
} from "../../lib/leadsOutreachUtils";

(window as any).__adaptifEmail = {
  buildOutreachEmailHtml,
  plainTextToRichHtml,
  richHtmlToPlainText,
};

(window as any).__adaptifDropdowns = {
  bindDropdownKeyboard,
  focusMenuOption,
  getMenuOptions,
  handleMenuArrowKeys,
  setAnimatedDropdownState,
  toggleDropdownAnimated,
};
(window as any).__adaptifLeadsStorage = {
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
};
(window as any).__adaptifModals = {
  closeModalById,
  createDeleteConfirmController,
  openModalById,
};
(window as any).__adaptifBulk = {
  exportLeadsArrayToCsv,
  initBulkSelection,
};
(window as any).__adaptifHistory = {
  createLeadHistoryController,
};
(window as any).__adaptifActivity = {
  renderActivityHistory,
  submitLeadActivityNote,
  hasRichTextContent,
  initActivityHistoryController,
};
(window as any).__adaptifCrmSync = {
  initClickUpSyncController,
  initKlaviyoSyncController,
};
(window as any).__adaptifLists = {
  initLeadListsController,
};
(window as any).__adaptifDelete = {
  executeDeleteLeadsHelper,
};
(window as any).__adaptifCsvImport = {
  initCsvImportController,
};
(window as any).__adaptifScrape = {
  initScrapeAndScanController,
};
(window as any).__adaptifSettingsModal = {
  initSettingsModalController,
};
(window as any).__adaptifSmartFilters = {
  initSmartFilterBar,
};
(window as any).__adaptifOutreach = {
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
};
(window as any).__adaptifBootLeads?.();

(window as any).__adaptifInitTabs = initCmsTabsIndicators;
installRichTextGlobal();
initCmsTabsIndicators();
document.addEventListener("astro:page-load", () => {
  installRichTextGlobal();
  initCmsTabsIndicators();
});

const __leadsBootEl = document.getElementById("leads-bootstrap-data");
if (__leadsBootEl && __leadsBootEl.textContent) {
  try {
    const __bootstrap = JSON.parse(__leadsBootEl.textContent);
    initLeadsApp(__bootstrap);
  } catch (err) {
    console.error("Failed to bootstrap Adaptif Leads:", err);
  }
}

export interface BulkLeadCsvRow {
  name?: string;
  role?: string;
  company?: string;
  domain?: string;
  fitScore?: number;
  email?: string;
  emailStatus?: string;
  phone?: string;
  location?: string;
  employees?: number | string;
  outreachStatus?: string;
  source?: string;
  reasons?: string[];
  linkedinUrl?: string;
  webSignalNote?: string;
  clickupTaskUrl?: string;
}

export interface BulkSelectionConfig {
  rowCheckboxes: HTMLInputElement[];
  selectAllCheckbox: HTMLInputElement | null;
  bulkBar: (HTMLElement & { _hideTimer?: ReturnType<typeof setTimeout> | number }) | null;
  bulkCount: HTMLElement | null;
  clearBtn: HTMLElement | null;
}

/**
 * Exports an array of lead records to a downloadable UTF-8 CSV file.
 */
export function exportLeadsArrayToCsv(leadsArr: BulkLeadCsvRow[], filenamePrefix: string): void {
  if (!leadsArr.length) return;
  const headers = [
    "Name", "Role", "Company", "Domain", "Adaptif Fit", "Email", "Email Status",
    "Phone", "Location", "Size", "Pipeline", "Source", "Signals", "LinkedIn",
    "Notes", "ClickUp URL",
  ];
  const csvCell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = [
    headers.map(csvCell).join(","),
    ...leadsArr.map((l) =>
      [
        l.name, l.role, l.company, l.domain, l.fitScore, l.email, l.emailStatus,
        l.phone || "", l.location, l.employees, l.outreachStatus || "new",
        l.source, (l.reasons || []).join("; "), l.linkedinUrl,
        l.webSignalNote || "", l.clickupTaskUrl || "",
      ]
        .map(csvCell)
        .join(",")
    ),
  ];
  const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * Updates the bulk action bar count and animated visibility based on checked rows.
 */
export function updateBulkBarUI({
  rowCheckboxes,
  bulkBar,
  bulkCount,
}: Pick<BulkSelectionConfig, "rowCheckboxes" | "bulkBar" | "bulkCount">): void {
  const checked = rowCheckboxes.filter((cb) => cb.checked);
  if (bulkCount) bulkCount.textContent = `${checked.length} selected`;
  if (!bulkBar) return;
  if (bulkBar._hideTimer) {
    clearTimeout(bulkBar._hideTimer);
    bulkBar._hideTimer = 0;
  }
  if (checked.length > 0) {
    bulkBar.hidden = false;
    void bulkBar.offsetWidth;
    requestAnimationFrame(() => bulkBar.classList.add("is-open"));
  } else {
    bulkBar.classList.remove("is-open");
    bulkBar._hideTimer = setTimeout(() => {
      if (!bulkBar.classList.contains("is-open")) bulkBar.hidden = true;
    }, 200);
  }
}

/**
 * Wires up row checkboxes, select-all toggle, and clear-selection button for the bulk bar.
 */
export function initBulkSelection(config: BulkSelectionConfig): () => void {
  const refresh = () => updateBulkBarUI(config);

  config.clearBtn?.addEventListener("click", () => {
    if (config.selectAllCheckbox) config.selectAllCheckbox.checked = false;
    config.rowCheckboxes.forEach((cb) => {
      cb.checked = false;
    });
    refresh();
  });

  config.selectAllCheckbox?.addEventListener("change", () => {
    const checked = Boolean(config.selectAllCheckbox?.checked);
    config.rowCheckboxes.forEach((cb) => {
      const row = cb.closest(".leads-row");
      if (row && !(row as HTMLElement).hidden) cb.checked = checked;
    });
    refresh();
  });

  config.rowCheckboxes.forEach((cb) => cb.addEventListener("change", refresh));
  return refresh;
}

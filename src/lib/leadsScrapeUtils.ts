export interface ScrapeControllerConfig {
  leadsData: Array<{ id: string }>;
  rowCheckboxes: HTMLInputElement[];
  getActiveLead: () => { id: string } | null;
  getActiveChannel: () => string;
  syncLeadRowInTable: (lead: { id: string }) => void;
  openLeadDrawer: (lead: { id: string }, tab: string, channel: string) => void;
  applyFilters: (resetPage: boolean) => void;
}

/**
 * Wires up single-lead site scan (`#drawer-btn-scan-site`), bulk scan
 * (`#bulk-scan-btn`), and discovery modal runs (`#start-scrape-run-btn`)
 * including disabled-when-empty guard on `#scrape-query-input`.
 */
export function initScrapeAndScanController(config: ScrapeControllerConfig): void {
  const scanSiteBtn = document.getElementById("drawer-btn-scan-site") as HTMLButtonElement | null;
  scanSiteBtn?.addEventListener("click", async () => {
    const activeLead = config.getActiveLead();
    if (!activeLead || scanSiteBtn.disabled) return;
    const scanLabel = scanSiteBtn.querySelector(".scan-site-btn-label");
    scanSiteBtn.disabled = true;
    scanSiteBtn.classList.add("is-scanning");
    if (scanLabel) scanLabel.textContent = "Scanning...";
    try {
      const res = await fetch("/api/leads/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId: activeLead.id }),
      });
      const data = await res.json();
      if (res.ok && data?.ok && data?.lead) {
        try {
          const key = "adaptif_leads_last_scanned";
          const map = JSON.parse(localStorage.getItem(key) || "{}");
          map[data.lead.id] = new Date().toISOString();
          localStorage.setItem(key, JSON.stringify(map));
        } catch {}
        const idx = config.leadsData.findIndex((l) => l.id === data.lead.id);
        if (idx >= 0) config.leadsData[idx] = data.lead;
        config.syncLeadRowInTable(data.lead);
        config.openLeadDrawer(data.lead, "outreach", config.getActiveChannel());
        config.applyFilters(false);
        const labelAfter = document.querySelector("#drawer-btn-scan-site .scan-site-btn-label");
        if (labelAfter) {
          labelAfter.textContent = "Scanned";
          setTimeout(() => {
            if (labelAfter.textContent === "Scanned") labelAfter.textContent = "Rescan";
          }, 2200);
        }
      } else {
        if (scanLabel) scanLabel.textContent = "Scan failed";
        setTimeout(() => {
          if (scanLabel) scanLabel.textContent = "Scan Site";
        }, 2200);
      }
    } catch {
      if (scanLabel) scanLabel.textContent = "Scan failed";
      setTimeout(() => {
        if (scanLabel) scanLabel.textContent = "Scan Site";
      }, 2200);
    } finally {
      scanSiteBtn.disabled = false;
      scanSiteBtn.classList.remove("is-scanning");
    }
  });

  const bulkScanBtn = document.getElementById("bulk-scan-btn") as HTMLButtonElement | null;
  bulkScanBtn?.addEventListener("click", async () => {
    const selectedIds = config.rowCheckboxes
      .filter((cb) => cb.checked)
      .map((cb) => cb.value)
      .filter(Boolean);
    if (!selectedIds.length || bulkScanBtn.disabled) return;
    bulkScanBtn.disabled = true;
    let scannedCount = 0;
    try {
      for (let i = 0; i < selectedIds.length; i++) {
        bulkScanBtn.textContent = `Scanning ${i + 1}/${selectedIds.length}...`;
        try {
          const res = await fetch("/api/leads/scan", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ leadId: selectedIds[i] }),
          });
          const data = await res.json();
          if (res.ok && data?.ok && data?.lead) {
            const idx = config.leadsData.findIndex((l) => l.id === data.lead.id);
            if (idx >= 0) config.leadsData[idx] = data.lead;
            config.syncLeadRowInTable(data.lead);
            const active = config.getActiveLead();
            if (active && active.id === data.lead.id) {
              config.openLeadDrawer(data.lead, "outreach", config.getActiveChannel());
            }
            scannedCount += 1;
          }
        } catch {}
      }
      config.applyFilters(false);
      bulkScanBtn.textContent = `Scanned ${scannedCount}`;
      setTimeout(() => {
        bulkScanBtn.textContent = "Scan Selected";
      }, 2400);
    } finally {
      bulkScanBtn.disabled = false;
    }
  });

  const startScrapeBtn = document.getElementById("start-scrape-run-btn") as HTMLButtonElement | null;
  const queryInput = document.getElementById("scrape-query-input") as HTMLInputElement | null;
  function syncStartScrapeDisabled(): void {
    if (!startScrapeBtn || !queryInput) return;
    startScrapeBtn.disabled = queryInput.value.trim().length === 0;
  }
  syncStartScrapeDisabled();
  queryInput?.addEventListener("input", syncStartScrapeDisabled);

  startScrapeBtn?.addEventListener("click", async () => {
    const statusEl = document.getElementById("scrape-run-status");
    const technique = (document.getElementById("scrape-source-select") as HTMLInputElement | null)?.value || "jobs";
    const query = queryInput?.value.trim() || "";
    if (!query) return;
    startScrapeBtn.disabled = true;
    if (statusEl) {
      statusEl.textContent = "Running discovery & MX checks...";
      statusEl.hidden = false;
    }
    try {
      const res = await fetch("/api/leads/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ technique, query }),
      });
      const data = await res.json();
      if (res.ok && statusEl) {
        statusEl.textContent = `Checked ${data.candidatesChecked} · Added ${data.inserted} leads`;
        setTimeout(() => window.location.reload(), 700);
        return;
      }
    } catch (err) {
      console.error("Scrape run failed:", err);
    } finally {
      syncStartScrapeDisabled();
    }
    const m = document.getElementById("scrape-modal-backdrop");
    if (m instanceof HTMLElement) m.hidden = true;
  });
}

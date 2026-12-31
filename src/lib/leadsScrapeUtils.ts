import { SCRAPER_LIMITS } from "./scraper/engineDefaults";

export interface ScrapeControllerConfig {
  leadsData: Array<{ id: string }>;
  rowCheckboxes: HTMLInputElement[];
  getActiveLead: () => { id: string } | null;
  getActiveChannel: () => string;
  getScrapeSettings?: () => { leadsPerRun?: number; pace?: string } | null;
  syncLeadRowInTable: (lead: { id: string }) => void;
  openLeadDrawer: (lead: { id: string }, tab: string, channel: string) => void;
  applyFilters: (resetPage: boolean) => void;
}

function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function buildScrapeRecommendation(inserted: number, technique: string): string {
  if (inserted === 0) {
    return technique === "jobs"
      ? 'No new matches. Try broader keywords like "design, marketing, growth" or click Enhance with AI.'
      : technique === "dorks"
      ? 'No new matches. Try broader terms like "SaaS founder, ecommerce, brand" or click Enhance with AI.'
      : "No new leads saved. Check that the domains are valid and not already in your table.";
  }
  if (inserted <= 3) {
    return 'Good start. Expand with related terms using Enhance with AI or try "design, creative, growth" for a larger batch.';
  }
  return "Strong batch captured. Look for the cyan dot next to each new lead, or use Enhance with AI to explore adjacent niches.";
}

const SCRAPE_NOTICE_KEY = "adaptif_last_scrape_notice";

function computeEstimatedRange(
  technique: string,
  settings?: { leadsPerRun?: number; pace?: string } | null
): { label: string; batchSize: number } {
  const batchSize = Math.min(
    SCRAPER_LIMITS.maxBatchPerRun,
    Math.max(1, Number(settings?.leadsPerRun) || SCRAPER_LIMITS.defaultBatchSize)
  );
  const waves = Math.ceil(batchSize / SCRAPER_LIMITS.enrichmentConcurrency);
  const discoveryMin = technique === "domains" ? 0 : 2;
  const discoveryMax = technique === "domains" ? 1 : 5;
  const perWaveMin = settings?.pace === "safe" ? 4 : 3;
  const perWaveMax = settings?.pace === "safe" ? 8 : 6;
  const minSec = Math.max(4, discoveryMin + waves * perWaveMin);
  const maxSec = Math.max(minSec + 4, discoveryMax + waves * perWaveMax);
  return {
    batchSize,
    label: `Estimated ~${minSec} to ${maxSec}s for up to ${batchSize} lead${batchSize === 1 ? "" : "s"} (${SCRAPER_LIMITS.enrichmentConcurrency} in parallel)`,
  };
}

/**
 * Wires up single-lead site scan (`#drawer-btn-scan-site`), bulk scan
 * (`#bulk-scan-btn`), and discovery modal runs (`#start-scrape-run-btn`)
 * with live NDJSON progress streaming, ETA display, and elapsed timer.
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
    let completedCount = 0;
    let nextIdx = 0;
    const total = selectedIds.length;
    bulkScanBtn.textContent = `Scanning 0/${total}...`;
    try {
      const worker = async () => {
        while (nextIdx < total) {
          const leadId = selectedIds[nextIdx++];
          try {
            const res = await fetch("/api/leads/scan", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ leadId }),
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
          } catch {
            // Keep scanning remaining selected leads
          } finally {
            completedCount += 1;
            bulkScanBtn.textContent = `Scanning ${completedCount}/${total}...`;
          }
        }
      };
      const concurrency = Math.min(SCRAPER_LIMITS.bulkScanConcurrency, total);
      await Promise.all(Array.from({ length: concurrency }, worker));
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
  const queryInput = document.getElementById("scrape-query-input") as HTMLTextAreaElement | HTMLInputElement | null;
  const sourceSelect = document.getElementById("scrape-source-select") as HTMLInputElement | null;
  const etaRow = document.getElementById("scrape-eta-row");
  const etaText = document.getElementById("scrape-eta-text");
  const progressPanel = document.getElementById("scrape-progress-panel");
  const progressStage = document.getElementById("scrape-progress-stage");
  const progressTimer = document.getElementById("scrape-progress-timer");
  const progressBar = document.getElementById("scrape-progress-bar");
  const progressFill = document.getElementById("scrape-progress-fill");
  const progressMeta = document.getElementById("scrape-progress-meta");
  const statusEl = document.getElementById("scrape-run-status");
  const minimizeBtn = document.getElementById("minimize-scrape-run-btn") as HTMLButtonElement | null;
  const topBar = document.getElementById("scrape-top-bar");
  const topBarStage = document.getElementById("scrape-top-bar-stage");
  const topBarMeta = document.getElementById("scrape-top-bar-meta");
  const topBarTimer = document.getElementById("scrape-top-bar-timer");
  const topBarFill = document.getElementById("scrape-top-bar-fill");
  const topBarExpandBtn = document.getElementById("scrape-top-bar-expand-btn");
  const topBarCancelBtn = document.getElementById("scrape-top-bar-cancel-btn") as HTMLButtonElement | null;
  const cancelScrapeBtn = document.getElementById("cancel-scrape-run-btn") as HTMLButtonElement | null;
  const topBarExpandArea = document.getElementById("scrape-top-bar-expand-area");
  const topBarCloseBtn = document.getElementById("scrape-top-bar-close-btn");
  const enhanceBtn = document.getElementById("enhance-scrape-keywords-btn") as HTMLButtonElement | null;
  const enhanceLabel = enhanceBtn?.querySelector(".scrape-ai-btn-label");
  const enhanceHint = document.getElementById("scrape-ai-hint");
  const resultToast = document.getElementById("scrape-result-toast");
  const resultToastTitle = document.getElementById("scrape-result-toast-title");
  const resultToastRec = document.getElementById("scrape-result-toast-rec");
  const resultToastClose = document.getElementById("scrape-result-toast-close");

  let toastTimerHandle: number | null = null;

  function hideResultToast(): void {
    if (!resultToast) return;
    if (toastTimerHandle !== null) {
      window.clearTimeout(toastTimerHandle);
      toastTimerHandle = null;
    }
    resultToast.classList.remove("is-visible");
    window.setTimeout(() => {
      if (!resultToast.classList.contains("is-visible")) resultToast.hidden = true;
    }, 220);
  }

  function showResultToast(title: string, recommendation: string, isEmpty = false): void {
    if (!resultToast || !resultToastTitle || !resultToastRec) return;
    if (toastTimerHandle !== null) window.clearTimeout(toastTimerHandle);
    resultToastTitle.textContent = title;
    resultToastRec.textContent = recommendation;
    resultToast.classList.toggle("is-empty", isEmpty);
    resultToast.hidden = false;
    window.requestAnimationFrame(() => {
      resultToast.classList.add("is-visible");
    });
    toastTimerHandle = window.setTimeout(hideResultToast, 10000);
  }

  resultToastClose?.addEventListener("click", hideResultToast);

  try {
    const rawNotice = sessionStorage.getItem(SCRAPE_NOTICE_KEY);
    if (rawNotice) {
      sessionStorage.removeItem(SCRAPE_NOTICE_KEY);
      const notice = JSON.parse(rawNotice);
      if (notice?.title) {
        window.setTimeout(() => {
          showResultToast(notice.title, notice.recommendation || "", Boolean(notice.isEmpty));
        }, 250);
      }
    }
  } catch {}

  let timerHandle: number | null = null;
  let isRunning = false;
  let isMinimized = false;
  let activeAbortCtrl: AbortController | null = null;
  let wasCancelled = false;

  function cancelActiveScrape(): void {
    if (!isRunning || !activeAbortCtrl) return;
    wasCancelled = true;
    activeAbortCtrl.abort();
    activeAbortCtrl = null;
    stopTimer();
    isRunning = false;
    setProgressState({
      stageText: "Discovery cancelled",
      metaText: "Stopped immediately. You can adjust keywords and run again.",
      percent: 0,
      state: "error",
    });
    if (topBarCancelBtn) topBarCancelBtn.hidden = true;
    if (startScrapeBtn) startScrapeBtn.textContent = "Start Discovery";
    syncStartScrapeDisabled();
    showResultToast("Discovery cancelled", "Stopped cleanly. Adjust your keywords and run again anytime.", true);
  }

  topBarCancelBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    cancelActiveScrape();
  });

  cancelScrapeBtn?.addEventListener("click", (e) => {
    if (isRunning) {
      e.preventDefault();
      e.stopPropagation();
      cancelActiveScrape();
    }
  });

  function showTopBar(): void {
    if (!topBar) return;
    isMinimized = true;
    topBar.hidden = false;
    document.body.classList.add("has-scrape-top-bar");
    window.requestAnimationFrame(() => {
      topBar.classList.add("is-visible");
    });
  }

  function hideTopBar(): void {
    if (!topBar) return;
    isMinimized = false;
    topBar.classList.remove("is-visible");
    document.body.classList.remove("has-scrape-top-bar");
    window.setTimeout(() => {
      if (!isMinimized) topBar.hidden = true;
    }, 220);
  }

  function minimizeToTopBar(): void {
    const closeModal = (window as any).__adaptifModals?.closeModalById;
    if (typeof closeModal === "function") {
      closeModal("scrape-modal-backdrop");
    } else {
      const m = document.getElementById("scrape-modal-backdrop");
      if (m instanceof HTMLElement) m.hidden = true;
    }
    showTopBar();
  }

  function expandFromTopBar(): void {
    hideTopBar();
    const openModal = (window as any).__adaptifModals?.openModalById;
    if (typeof openModal === "function") {
      openModal("scrape-modal-backdrop");
    } else {
      const m = document.getElementById("scrape-modal-backdrop");
      if (m instanceof HTMLElement) m.hidden = false;
    }
  }

  minimizeBtn?.addEventListener("click", minimizeToTopBar);
  topBarExpandBtn?.addEventListener("click", expandFromTopBar);
  topBarExpandArea?.addEventListener("click", expandFromTopBar);
  topBarCloseBtn?.addEventListener("click", () => {
    hideTopBar();
  });

  function stopTimer(): void {
    if (timerHandle !== null) {
      window.clearInterval(timerHandle);
      timerHandle = null;
    }
  }

  function syncEtaText(): void {
    if (!etaText) return;
    const technique = sourceSelect?.value || "jobs";
    const { label } = computeEstimatedRange(technique, config.getScrapeSettings?.());
    etaText.textContent = label;
  }

  function autoGrowQueryInput(): void {
    if (!(queryInput instanceof HTMLTextAreaElement)) return;
    queryInput.style.height = "auto";
    const nextH = Math.min(132, Math.max(58, queryInput.scrollHeight));
    queryInput.style.height = `${nextH}px`;
  }

  function syncStartScrapeDisabled(): void {
    if (!startScrapeBtn || !queryInput) return;
    const hasQuery = queryInput.value.trim().length > 0;
    startScrapeBtn.disabled = isRunning || !hasQuery;
    if (enhanceBtn) enhanceBtn.disabled = isRunning || !hasQuery;
    autoGrowQueryInput();
  }

  enhanceBtn?.addEventListener("click", async () => {
    const rawQuery = queryInput?.value.trim() || "";
    if (!rawQuery || !queryInput || enhanceBtn.disabled) return;
    const technique = sourceSelect?.value || "jobs";
    enhanceBtn.disabled = true;
    if (enhanceLabel) enhanceLabel.textContent = "Enhancing...";
    if (enhanceHint) enhanceHint.hidden = true;
    try {
      const res = await fetch("/api/leads/enhance-keywords", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: rawQuery, technique }),
      });
      const data = await res.json();
      if (res.ok && data?.enhancedQuery) {
        queryInput.value = data.enhancedQuery;
        autoGrowQueryInput();
        if (enhanceHint) {
          const count = Array.isArray(data.keywords) ? data.keywords.length : 0;
          enhanceHint.textContent =
            data.source === "ai"
              ? `Expanded to ${count} targeted keywords with AI.`
              : `Expanded to ${count} high-recall keywords.`;
          enhanceHint.hidden = false;
        }
      } else if (enhanceHint) {
        enhanceHint.textContent = data?.error || "Could not enhance keywords right now.";
        enhanceHint.hidden = false;
      }
    } catch {
      if (enhanceHint) {
        enhanceHint.textContent = "Network error while enhancing keywords.";
        enhanceHint.hidden = false;
      }
    } finally {
      if (enhanceLabel) enhanceLabel.textContent = "Enhance with AI";
      syncStartScrapeDisabled();
    }
  });

  function resetProgressUI(): void {
    stopTimer();
    if (progressPanel) {
      progressPanel.hidden = true;
      progressPanel.classList.remove("is-error", "is-done");
    }
    if (progressFill) {
      progressFill.style.width = "0%";
      progressFill.classList.add("is-indeterminate");
    }
    if (progressBar) progressBar.setAttribute("aria-valuenow", "0");
    if (progressTimer) progressTimer.textContent = "0:00";
    if (topBarTimer) topBarTimer.textContent = "0:00";
    if (minimizeBtn) minimizeBtn.hidden = true;
    if (topBarCancelBtn) topBarCancelBtn.hidden = true;
    if (topBar) topBar.classList.remove("is-error", "is-done");
    hideTopBar();
    if (etaRow) etaRow.hidden = false;
    if (statusEl) {
      statusEl.hidden = true;
      statusEl.textContent = "";
    }
    if (startScrapeBtn) startScrapeBtn.textContent = "Start Discovery";
    syncEtaText();
    syncStartScrapeDisabled();
  }

  function setProgressState(opts: {
    stageText: string;
    metaText?: string;
    percent?: number | null;
    state?: "running" | "done" | "error";
  }): void {
    if (progressPanel) {
      progressPanel.hidden = false;
      progressPanel.classList.toggle("is-error", opts.state === "error");
      progressPanel.classList.toggle("is-done", opts.state === "done");
    }
    if (minimizeBtn) minimizeBtn.hidden = false;
    if (topBar) {
      topBar.classList.toggle("is-error", opts.state === "error");
      topBar.classList.toggle("is-done", opts.state === "done");
    }
    if (etaRow) etaRow.hidden = true;
    if (progressStage) progressStage.textContent = opts.stageText;
    if (topBarStage) topBarStage.textContent = opts.stageText;
    if (progressMeta && opts.metaText !== undefined) {
      progressMeta.textContent = opts.metaText;
      if (topBarMeta) topBarMeta.textContent = opts.metaText;
    }
    if (progressFill && progressBar) {
      if (opts.percent === null || opts.percent === undefined) {
        progressFill.classList.add("is-indeterminate");
        progressBar.setAttribute("aria-valuenow", "0");
        if (topBarFill) topBarFill.classList.add("is-indeterminate");
      } else {
        const clamped = Math.max(0, Math.min(100, Math.round(opts.percent)));
        progressFill.classList.remove("is-indeterminate");
        progressFill.style.width = `${clamped}%`;
        progressBar.setAttribute("aria-valuenow", String(clamped));
        if (topBarFill) {
          topBarFill.classList.remove("is-indeterminate");
          topBarFill.style.width = `${clamped}%`;
        }
      }
    }
  }

  syncEtaText();
  syncStartScrapeDisabled();
  queryInput?.addEventListener("input", syncStartScrapeDisabled);
  document.getElementById("open-scrape-modal-btn")?.addEventListener("click", () => {
    if (!isRunning) resetProgressUI();
  });
  document
    .querySelectorAll('[data-custom-select-for="scrape-source-select"]')
    .forEach((opt) => {
      opt.addEventListener("click", () => {
        window.setTimeout(syncEtaText, 0);
      });
    });

  startScrapeBtn?.addEventListener("click", async () => {
    const technique = sourceSelect?.value || "jobs";
    const query = queryInput?.value.trim() || "";
    if (!query || isRunning) return;

    isRunning = true;
    wasCancelled = false;
    activeAbortCtrl?.abort();
    activeAbortCtrl = new AbortController();
    const startedAt = Date.now();
    if (topBarCancelBtn) topBarCancelBtn.hidden = false;
    const { label: etaLabel } = computeEstimatedRange(
      technique,
      config.getScrapeSettings?.()
    );

    startScrapeBtn.disabled = true;
    startScrapeBtn.textContent = "Running...";
    if (statusEl) {
      statusEl.hidden = true;
      statusEl.textContent = "";
    }
    setProgressState({
      stageText: "Starting discovery...",
      metaText: etaLabel,
      percent: null,
      state: "running",
    });

    stopTimer();
    timerHandle = window.setInterval(() => {
      const formatted = formatElapsed(Date.now() - startedAt);
      if (progressTimer) progressTimer.textContent = formatted;
      if (topBarTimer) topBarTimer.textContent = formatted;
    }, 500);

    let donePayload: Record<string, any> | null = null;
    let errorMessage = "";

    try {
      const res = await fetch("/api/leads/runs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/x-ndjson",
        },
        body: JSON.stringify({ technique, query, stream: true }),
        signal: activeAbortCtrl.signal,
      });

      if (!res.ok) {
        errorMessage = `Discovery request failed (HTTP ${res.status}). Please try again.`;
      } else {
        const contentType = res.headers.get("content-type") || "";
        if (contentType.includes("application/x-ndjson") && res.body) {
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";

          const handleEvent = (ev: Record<string, any>) => {
            if (ev.type === "stage") {
              if (ev.stage === "discovering") {
                setProgressState({
                  stageText: ev.message || "Scanning sources...",
                  metaText: etaLabel,
                  percent: null,
                  state: "running",
                });
              } else if (ev.stage === "enriching") {
                const total = Number(ev.total) || 0;
                setProgressState({
                  stageText: total > 0 ? `Checking 0/${total} companies...` : "No new candidates found",
                  metaText: ev.message || "",
                  percent: total > 0 ? 12 : 90,
                  state: "running",
                });
              } else if (ev.stage === "saving") {
                setProgressState({
                  stageText: ev.message || "Saving qualified leads...",
                  metaText: "Updating your workspace.",
                  percent: 94,
                  state: "running",
                });
              }
            } else if (ev.type === "progress") {
              const total = Math.max(1, Number(ev.total) || 1);
              const completed = Math.min(total, Number(ev.completed) || 0);
              const pct = 12 + (completed / total) * 78;
              setProgressState({
                stageText: `Checking ${completed}/${total} companies...`,
                metaText: ev.message || `${ev.company || ""}`,
                percent: pct,
                state: "running",
              });
            } else if (ev.type === "done") {
              donePayload = ev;
            } else if (ev.type === "error") {
              errorMessage = String(ev.error || "Discovery run failed.");
            }
          };

          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";
            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed) continue;
              try {
                handleEvent(JSON.parse(trimmed));
              } catch {
                // Ignore malformed chunk
              }
            }
          }
          if (buffer.trim()) {
            try {
              handleEvent(JSON.parse(buffer.trim()));
            } catch {
              // Ignore trailing incomplete chunk
            }
          }
        } else {
          donePayload = await res.json();
        }
      }
    } catch (err: any) {
      if (wasCancelled || err?.name === "AbortError") {
        return;
      }
      console.error("Scrape run failed:", err);
      errorMessage = "Network error while running discovery. Check your connection and retry.";
    } finally {
      activeAbortCtrl = null;
      stopTimer();
      isRunning = false;
      if (topBarCancelBtn) topBarCancelBtn.hidden = true;
    }

    if (errorMessage) {
      setProgressState({
        stageText: "Discovery failed",
        metaText: errorMessage,
        percent: 100,
        state: "error",
      });
      if (startScrapeBtn) startScrapeBtn.textContent = "Retry Discovery";
      syncStartScrapeDisabled();
      return;
    }

    const durationSec = Math.max(
      1,
      Math.round(((donePayload?.durationMs as number) || Date.now() - startedAt) / 1000)
    );
    const checked = Number(donePayload?.candidatesChecked ?? 0);
    const inserted = Number(donePayload?.inserted ?? 0);
    const insertedIds = Array.isArray(donePayload?.insertedIds)
      ? donePayload.insertedIds.filter((id: unknown) => typeof id === "string" && id.trim())
      : [];

    if (insertedIds.length > 0) {
      try {
        localStorage.setItem(
          "adaptif_recent_scraped_leads",
          JSON.stringify({
            ids: insertedIds,
            capturedAt: new Date().toISOString(),
          })
        );
      } catch {}
    }

    const countLabel =
      inserted === 0
        ? "0 new leads found"
        : inserted === 1
        ? "1 new lead added"
        : `${inserted} new leads added`;
    const recommendation = buildScrapeRecommendation(inserted, technique);

    if (progressTimer) progressTimer.textContent = formatElapsed(durationSec * 1000);
    if (topBarTimer) topBarTimer.textContent = formatElapsed(durationSec * 1000);
    setProgressState({
      stageText: `${countLabel} (${durationSec}s)`,
      metaText: recommendation,
      percent: 100,
      state: "done",
    });
    if (statusEl) {
      statusEl.textContent = `Checked ${checked} · ${countLabel}`;
      statusEl.hidden = false;
    }

    showResultToast(countLabel, recommendation, inserted === 0);

    if (inserted === 0) {
      if (startScrapeBtn) {
        startScrapeBtn.textContent = "Run Again";
      }
      syncStartScrapeDisabled();
      return;
    }

    try {
      sessionStorage.setItem(
        SCRAPE_NOTICE_KEY,
        JSON.stringify({
          title: `${countLabel} in ${durationSec}s`,
          recommendation,
          isEmpty: false,
        })
      );
    } catch {}

    if (startScrapeBtn) {
      startScrapeBtn.disabled = true;
      startScrapeBtn.textContent = "Completed";
    }
    setTimeout(() => window.location.reload(), 1000);
  });
}

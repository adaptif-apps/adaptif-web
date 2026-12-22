import { escapeHtml } from "./fileParser";

/**
 * Wires the Interface Capture & Deep Scraper card inside the AI Generator.
 */
export function initInterfaceCapture(): void {
  const capUrlInput = document.getElementById("cap-url") as HTMLInputElement | null;
  const capViewportSel = document.getElementById("cap-viewport") as HTMLInputElement | null;
  const vpBtns = document.querySelectorAll<HTMLButtonElement>("[data-cap-vp]");

  vpBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const vp = btn.dataset.capVp === "mobile" ? "mobile" : "desktop";
      if (capViewportSel) capViewportSel.value = vp;
      vpBtns.forEach((b) => {
        b.classList.toggle("is-active", b === btn);
      });
    });
  });

  const capSelectorInput = document.getElementById("cap-selector") as HTMLInputElement | null;
  const capRunBtn = document.getElementById("btn-cap-run") as HTMLButtonElement | null;
  const capErrorEl = document.getElementById("cap-error");
  const capResultWrap = document.getElementById("cap-result-wrap");
  const capPreviewImg = document.getElementById("cap-preview-img") as HTMLImageElement | null;
  const capResultTitle = document.getElementById("cap-result-title");
  const capEngineBadge = document.getElementById("cap-engine-badge");
  const capResultExcerpt = document.getElementById("cap-result-excerpt");
  const capAppendNotesBtn = document.getElementById("btn-cap-append-notes");
  const capCopyUrlBtn = document.getElementById("btn-cap-copy-url") as HTMLButtonElement | null;

  let lastCapturedText = "";
  let lastCapturedImageUrl = "";

  capRunBtn?.addEventListener("click", async () => {
    const targetUrl = (capUrlInput?.value || "").trim();
    if (!targetUrl || !/^https?:\/\//i.test(targetUrl)) {
      if (capErrorEl) {
        capErrorEl.textContent = "Enter a valid http(s) URL to capture.";
        capErrorEl.hidden = false;
      }
      return;
    }
    if (capErrorEl) capErrorEl.hidden = true;
    capRunBtn.disabled = true;
    capRunBtn.textContent = "Capturing...";

    try {
      const res = await fetch("/api/academy/scrape-capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: targetUrl,
          captureScreenshot: true,
          viewport: capViewportSel?.value === "mobile" ? "mobile" : "desktop",
          selector: (capSelectorInput?.value || "").trim() || undefined
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Capture failed");

      lastCapturedText = data.structuredText || "";
      lastCapturedImageUrl = data.screenshotUrl || "";

      if (capResultTitle) capResultTitle.textContent = data.title || targetUrl;
      if (capEngineBadge) capEngineBadge.textContent = data.engine || "fetch";
      if (capResultExcerpt) {
        capResultExcerpt.textContent =
          lastCapturedText.slice(0, 260) + (lastCapturedText.length > 260 ? "..." : "");
      }
      if (capPreviewImg) {
        if (lastCapturedImageUrl) {
          capPreviewImg.src = lastCapturedImageUrl;
          capPreviewImg.hidden = false;
        } else {
          capPreviewImg.hidden = true;
        }
      }
      if (capCopyUrlBtn) capCopyUrlBtn.hidden = !lastCapturedImageUrl;
      if (data.screenshotError && capErrorEl) {
        capErrorEl.textContent = data.screenshotError;
        capErrorEl.hidden = false;
      }
      if (capResultWrap) capResultWrap.hidden = false;
    } catch (err: any) {
      if (capErrorEl) {
        capErrorEl.textContent = err?.message || "Could not capture interface.";
        capErrorEl.hidden = false;
      }
    } finally {
      capRunBtn.disabled = false;
      capRunBtn.textContent = "Capture UI";
    }
  });

  capAppendNotesBtn?.addEventListener("click", () => {
    const notesEl = document.getElementById("gen-manual-notes") as HTMLTextAreaElement | null;
    if (!notesEl || !lastCapturedText) return;
    const prefix = notesEl.value.trim() ? "\n\n---\n" : "";
    const imgNote = lastCapturedImageUrl ? `\n[Captured UI Screenshot]: ${lastCapturedImageUrl}` : "";
    notesEl.value = `${notesEl.value.trim()}${prefix}[Scraped UI Context]:\n${lastCapturedText.slice(0, 4000)}${imgNote}`;
  });

  capCopyUrlBtn?.addEventListener("click", async () => {
    if (!lastCapturedImageUrl) return;
    await navigator.clipboard?.writeText(lastCapturedImageUrl).catch(() => {});
    capCopyUrlBtn.textContent = "Copied!";
    setTimeout(() => {
      capCopyUrlBtn.textContent = "Copy Image URL";
    }, 1500);
  });
}

/**
 * Wires the inline Trend Finder bar that populates Informative Links & Manual Notes.
 */
export function initInlineTrendFinder(): void {
  const trendNicheInput = document.getElementById("gen-trend-niche") as HTMLInputElement | null;
  const trendRunBtn = document.getElementById("btn-gen-trend-finder") as HTMLButtonElement | null;
  const trendRunLabel = document.getElementById("btn-gen-trend-label");
  const trendPillsWrap = document.getElementById("gen-trend-pills");
  const trendErrEl = document.getElementById("gen-trend-error");

  let inlineTrendResults: any[] = [];
  let inlineTrendSources: { title?: string; url?: string }[] = [];

  function applyInlineTrend(trend: any, sources: { title?: string; url?: string }[]) {
    const linksEl = document.getElementById("gen-links") as HTMLTextAreaElement | null;
    const notesEl = document.getElementById("gen-manual-notes") as HTMLTextAreaElement | null;
    const enrichEl = document.getElementById("gen-enrich-selected") as HTMLInputElement | null;
    if (enrichEl) enrichEl.checked = false;

    const urls = new Set<string>();
    if (Array.isArray(trend?.referenceUrls)) {
      trend.referenceUrls.forEach((u: string) => {
        if (typeof u === "string" && u.startsWith("http")) urls.add(u);
      });
    }
    if (Array.isArray(sources)) {
      sources.forEach((s) => {
        if (typeof s?.url === "string" && s.url.startsWith("http") && urls.size < 6) {
          urls.add(s.url);
        }
      });
    }
    if (linksEl) {
      linksEl.value = Array.from(urls).join("\n");
    }
    if (notesEl) {
      const modulesList =
        Array.isArray(trend?.keyModules) && trend.keyModules.length > 0
          ? `\n\nKey Modules to Cover:\n- ${trend.keyModules.join("\n- ")}`
          : "";
      notesEl.value =
        [
          `Course Title Idea: ${trend?.title || ""}`,
          trend?.angle ? `Positioning Angle: ${trend.angle}` : "",
          trend?.targetAudience ? `Target Audience: ${trend.targetAudience}` : "",
          trend?.suggestedPrice ? `Suggested Price Tier: ${trend.suggestedPrice}` : "",
          trend?.whyTrending ? `Market Demand Signal: ${trend.whyTrending}` : ""
        ]
          .filter(Boolean)
          .join("\n") + modulesList;
      notesEl.focus();
    }
  }

  trendNicheInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      trendRunBtn?.click();
    }
  });

  trendRunBtn?.addEventListener("click", async () => {
    const niche = (trendNicheInput?.value || "").trim() || "AI Workflows & Automation";
    if (trendNicheInput && !trendNicheInput.value.trim()) trendNicheInput.value = niche;
    if (trendErrEl) {
      trendErrEl.hidden = true;
      trendErrEl.textContent = "";
    }
    trendRunBtn.disabled = true;
    if (trendRunLabel) trendRunLabel.textContent = "Scanning...";

    try {
      const activeKind =
        document.querySelector<HTMLElement>("[data-acd-kind].is-active")?.dataset.acdKind || "course";
      const res = await fetch("/api/academy/trends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          niche,
          kind: activeKind,
          platform: "all",
          language: "en"
        })
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Trend search failed.");
      }
      inlineTrendResults = Array.isArray(data.trends) ? data.trends : [];
      inlineTrendSources = Array.isArray(data.groundingSources) ? data.groundingSources : [];
      if (inlineTrendResults.length === 0) {
        throw new Error("No live trends found for that topic. Try a broader keyword.");
      }
      applyInlineTrend(inlineTrendResults[0], inlineTrendSources);
      if (trendPillsWrap) {
        trendPillsWrap.innerHTML = inlineTrendResults
          .slice(0, 5)
          .map((t: any, idx: number) => {
            const label = String(t?.title || `Angle ${idx + 1}`).slice(0, 42);
            const badge = t?.platformFocus ? ` · ${String(t.platformFocus)}` : "";
            return `<button type="button" class="gen-trend-pill${idx === 0 ? " is-active" : ""}" data-inline-trend-idx="${idx}">${escapeHtml(label + badge)}</button>`;
          })
          .join("");
        trendPillsWrap.hidden = false;
      }
    } catch (err: any) {
      if (trendErrEl) {
        trendErrEl.textContent = err?.message || "Failed to scan market trends.";
        trendErrEl.hidden = false;
      }
    } finally {
      trendRunBtn.disabled = false;
      if (trendRunLabel) trendRunLabel.textContent = "Trend Finder";
    }
  });

  trendPillsWrap?.addEventListener("click", (e) => {
    const pill = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>(
      "[data-inline-trend-idx]"
    );
    if (!pill) return;
    const idx = Number(pill.dataset.inlineTrendIdx);
    const trend = inlineTrendResults[idx];
    if (!trend) return;
    trendPillsWrap.querySelectorAll(".gen-trend-pill").forEach((p) => p.classList.remove("is-active"));
    pill.classList.add("is-active");
    applyInlineTrend(trend, inlineTrendSources);
  });
}

import { escapeHtml } from "../academy/fileParser";

export interface TrendIdeaItem {
  title: string;
  angle: string;
  whyTrending: string;
  demandSignal: string;
  platformFocus: string;
  suggestedPrice: string;
  targetAudience: string;
  keyModules: string[];
  competitorGaps?: string[];
  freshnessRisks?: string[];
  referenceUrls: string[];
}

export function buildBriefFromTrend(trend: TrendIdeaItem): string {
  const parts: string[] = [];
  if (trend.angle) parts.push(`Angle: ${trend.angle}`);
  if (trend.targetAudience) parts.push(`Target Audience: ${trend.targetAudience}`);
  if (trend.whyTrending) parts.push(`Market Demand: ${trend.whyTrending}`);
  if (Array.isArray(trend.keyModules) && trend.keyModules.length > 0) {
    parts.push(`Suggested Modules:\n${trend.keyModules.map((m) => `- ${m}`).join("\n")}`);
  }
  if (Array.isArray(trend.competitorGaps) && trend.competitorGaps.length > 0) {
    parts.push(`Competitor Gaps to Win:\n${trend.competitorGaps.map((g) => `- ${g}`).join("\n")}`);
  }
  if (trend.suggestedPrice) parts.push(`Suggested Offer Price: ${trend.suggestedPrice}`);
  return parts.join("\n\n");
}

export function initCampaignTrendPicker(options: {
  onSelectTrend: (trend: TrendIdeaItem, language: "en" | "es") => void;
  showToast: (msg: string) => void;
}): void {
  const nicheInput = document.getElementById("cmp-tf-niche") as HTMLInputElement | null;
  const platformSel = document.getElementById("cmp-tf-platform") as HTMLSelectElement | null;
  const langSel = document.getElementById("cmp-tf-lang") as HTMLSelectElement | null;
  const searchBtn = document.getElementById("btn-cmp-tf-search") as HTMLButtonElement | null;
  const summaryEl = document.getElementById("cmp-tf-summary");
  const summaryTextEl = document.getElementById("cmp-tf-summary-text");
  const enginePillEl = document.getElementById("cmp-tf-engine-pill");
  const resultsEl = document.getElementById("cmp-tf-results");

  if (!nicheInput || !searchBtn || !resultsEl) return;

  let currentTrends: TrendIdeaItem[] = [];
  let currentLang: "en" | "es" = "en";

  function renderMessage(title: string, desc: string, isError = false) {
    if (!resultsEl) return;
    resultsEl.innerHTML = `
      <div class="cmp-tf-placeholder">
        <strong class="${isError ? "cmp-tf-error" : ""}">${escapeHtml(title)}</strong>
        <span>${escapeHtml(desc)}</span>
      </div>
    `;
  }

  function renderTrends(items: TrendIdeaItem[]) {
    if (!resultsEl) return;
    if (items.length === 0) {
      renderMessage("No matching trends found", "Try a broader topic or switch the platform filter to All.");
      return;
    }

    resultsEl.innerHTML = `<div class="cmp-tf-grid">${items
      .map((t, idx) => {
        const gap = Array.isArray(t.competitorGaps) && t.competitorGaps[0] ? t.competitorGaps[0] : "";
        const signalText = String(t.demandSignal || "Trending").trim();
        const platformText = String(t.platformFocus || "").trim();
        const showPlatformPill =
          Boolean(platformText) &&
          !signalText.toLowerCase().includes(platformText.toLowerCase());
        return `
          <article class="cmp-tf-card">
            <div class="cmp-tf-badges">
              <span class="cmp-tf-pill">${escapeHtml(signalText)}</span>
              ${showPlatformPill ? `<span class="cmp-tf-pill cmp-tf-pill--muted">${escapeHtml(platformText)}</span>` : ""}
            </div>
            <h4>${escapeHtml(t.title)}</h4>
            <p>${escapeHtml(t.whyTrending || t.angle || "")}</p>
            ${gap ? `<div class="cmp-tf-gap">Gap: ${escapeHtml(gap)}</div>` : ""}
            <div class="cmp-tf-card-foot">
              <span class="cmp-tf-price">${escapeHtml(t.suggestedPrice || "$79")}</span>
              <button type="button" class="cms-btn cms-btn--save cmp-piece-btn" data-use-trend="${idx}">Use this trend →</button>
            </div>
          </article>
        `;
      })
      .join("")}</div>`;

    resultsEl.querySelectorAll<HTMLButtonElement>("[data-use-trend]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const trend = currentTrends[Number(btn.dataset.useTrend)];
        if (trend) options.onSelectTrend(trend, currentLang);
      });
    });
  }

  async function runSearch() {
    const niche = nicheInput?.value.trim() || "";
    if (!niche) {
      nicheInput?.focus();
      options.showToast("Enter a topic or niche to scan trends.");
      return;
    }

    currentLang = langSel?.value === "es" ? "es" : "en";
    const platform = platformSel?.value || "all";
    if (searchBtn) {
      searchBtn.disabled = true;
      searchBtn.textContent = "Scanning...";
    }
    if (summaryEl) summaryEl.hidden = true;
    renderMessage("Scanning live market demand...", `Checking YouTube, Udemy, Gumroad, and the web for "${niche}".`);

    try {
      const res = await fetch("/api/academy/trends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          niche,
          platform,
          kind: "course",
          language: currentLang,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Could not fetch trends right now.");
      }

      currentTrends = Array.isArray(data.trends) ? data.trends : [];
      if (summaryEl && summaryTextEl) {
        summaryTextEl.textContent = data.marketSummary || "";
        summaryEl.hidden = !data.marketSummary;
      }
      if (enginePillEl) {
        if (data.engine === "scraper-only") {
          enginePillEl.textContent = "Live Scraper";
          enginePillEl.hidden = false;
        } else if (data.engine) {
          enginePillEl.textContent = "Scraper + AI";
          enginePillEl.hidden = false;
        } else {
          enginePillEl.hidden = true;
        }
      }
      renderTrends(currentTrends);
    } catch (err: any) {
      currentTrends = [];
      renderMessage("Trend search failed", err?.message || "Please try again in a moment.", true);
      options.showToast(err?.message || "Trend search failed");
    } finally {
      if (searchBtn) {
        searchBtn.disabled = false;
        searchBtn.textContent = "Find Trends";
      }
    }
  }

  searchBtn.addEventListener("click", runSearch);
  nicheInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      runSearch();
    }
  });
}

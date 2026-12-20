// Email Stats UI and period-selector dropdown controller for Adaptif Leads.

export function initEmailStats({ onStatFilterChange } = {}) {
  let activeStatFilter = null;
  const statCards = Array.from(document.querySelectorAll(".leads-stat-card[data-stat-card]"));

  function syncActiveCardUI() {
    statCards.forEach((card) => {
      const key = card.getAttribute("data-stat-card");
      const isActive = Boolean(activeStatFilter && key === activeStatFilter);
      card.classList.toggle("is-active", isActive);
      card.setAttribute("aria-pressed", isActive ? "true" : "false");
    });
  }

  function setActiveStatFilter(nextKey, { notify = true } = {}) {
    activeStatFilter = nextKey || null;
    syncActiveCardUI();
    if (notify && typeof onStatFilterChange === "function") {
      onStatFilterChange(activeStatFilter);
    }
  }

  statCards.forEach((card) => {
    card.addEventListener("click", () => {
      const key = card.getAttribute("data-stat-card");
      if (!key) return;
      const next = activeStatFilter === key ? null : key;
      setActiveStatFilter(next);
    });
  });
  function updateEmailStatsUI(stats) {
    if (!stats) return;
    const pct = (part, total) => (total ? `${Math.round((part / total) * 100)}%` : "0%");
    const map = {
      sent: { value: String(stats.sent || 0), delta: String(stats.sent || 0) },
      delivered: { value: String(stats.delivered || 0), delta: pct(stats.delivered || 0, stats.sent || 0) },
      opened: { value: String(stats.opened || 0), delta: stats.sent ? pct(stats.opened || 0, stats.sent || 0) : "0%" },
      replied: { value: String(stats.replied || 0), delta: pct(stats.replied || 0, stats.sent || 0) },
      interested: { value: String(stats.interested || 0), delta: pct(stats.interested || 0, stats.sent || 0) },
      bounced: { value: pct(stats.bounced || 0, stats.sent || 0), delta: pct(stats.bounced || 0, stats.sent || 0) },
    };
    Object.entries(map).forEach(([key, vals]) => {
      const card = document.querySelector(`[data-stat-card="${key}"]`);
      if (!card) return;
      const vEl = card.querySelector("[data-stat-value]");
      const dEl = card.querySelector("[data-stat-delta]");
      if (vEl) vEl.textContent = vals.value;
      if (dEl) dEl.textContent = vals.delta;
    });
  }

  const statsPeriodDropdowns = Array.from(document.querySelectorAll(".stats-period-dropdown"));
  const statsMonthInput = document.getElementById("stats-month-input");
  const statsYearInput = document.getElementById("stats-year-input");

  function closeAllStatsPeriodDropdowns() {
    statsPeriodDropdowns.forEach((dd) => {
      dd.classList.remove("is-open");
      const trig = dd.querySelector(".stats-period-trigger");
      const menu = dd.querySelector(".stats-period-menu");
      if (trig) trig.setAttribute("aria-expanded", "false");
      if (menu) {
        menu.classList.remove("is-open");
        menu.hidden = true;
      }
    });
  }

  async function loadStatsForSelectedPeriod() {
    const month = Number(statsMonthInput?.value || 0);
    const year = Number(statsYearInput?.value || 0);
    if (!month || !year) return;
    try {
      const res = await fetch(`/api/leads/stats?year=${encodeURIComponent(year)}&month=${encodeURIComponent(month)}`);
      const data = await res.json();
      if (res.ok && data?.ok && data.stats) {
        updateEmailStatsUI(data.stats);
        const sentNote = document.querySelector('[data-stat-note="period"]');
        if (sentNote) {
          const now = new Date();
          const isCur = year === now.getUTCFullYear() && month === now.getUTCMonth() + 1;
          const mLabel = document.getElementById("stats-month-label")?.textContent || "";
          sentNote.textContent = isCur ? "This month" : `${mLabel} ${year}`;
        }
      }
    } catch {
      // keep current UI values on transient fetch failure
    }
  }

  statsPeriodDropdowns.forEach((dd) => {
    const input = dd.querySelector('input[type="hidden"]');
    const trigger = dd.querySelector(".stats-period-trigger");
    const labelEl = dd.querySelector(".stats-period-label");
    const menu = dd.querySelector(".stats-period-menu");
    const options = Array.from(dd.querySelectorAll(".outreach-dropdown-option"));

    trigger?.addEventListener("click", (e) => {
      e.stopPropagation();
      const wasOpen = dd.classList.contains("is-open");
      closeAllStatsPeriodDropdowns();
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
        const val = opt.getAttribute("data-period-val") || "";
        if (input) input.value = val;
        if (labelEl) labelEl.textContent = opt.textContent?.trim() || val;
        options.forEach((o) => o.classList.toggle("is-selected", o === opt));
        closeAllStatsPeriodDropdowns();
        loadStatsForSelectedPeriod();
      });
    });
  });

  document.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof Element) || !target.closest(".stats-period-dropdown")) {
      closeAllStatsPeriodDropdowns();
    }
  });

  return {
    updateEmailStatsUI,
    loadStatsForSelectedPeriod,
    closeAllStatsPeriodDropdowns,
    getActiveStatFilter: () => activeStatFilter,
    clearStatFilter: (opts) => setActiveStatFilter(null, opts),
  };
}

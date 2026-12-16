/**
 * Initializes `#settings-modal-backdrop` search filtering, reset/clear buttons,
 * Escape-to-clear, and open triggers.
 */
export function initSettingsModalController(): () => void {
  const settingsBackdrop = document.getElementById("settings-modal-backdrop");
  const settingsSearchInput = document.getElementById("settings-search-input") as HTMLInputElement | null;
  const settingsSearchClear = document.getElementById("settings-search-clear");
  const settingsSearchCount = document.getElementById("settings-search-count");
  const settingsSearchEmpty = document.getElementById("settings-search-empty");
  const settingsSearchQueryLabel = document.getElementById("settings-search-query-label");
  const settingsSearchResetBtn = document.getElementById("settings-search-reset-btn");
  const settingsBands = Array.from(document.querySelectorAll("[data-settings-band]"));

  function filterSettingsBands(rawQuery: string): void {
    const query = String(rawQuery || "").trim().toLowerCase();
    const terms = query ? query.split(/\s+/).filter(Boolean) : [];
    let visibleCount = 0;

    settingsBands.forEach((band) => {
      if (!(band instanceof HTMLElement)) return;
      if (!terms.length) {
        band.hidden = false;
        visibleCount += 1;
        return;
      }
      const hay = `${band.getAttribute("data-search-keywords") || ""} ${band.textContent || ""}`.toLowerCase();
      const matches = terms.every((t) => hay.includes(t));
      band.hidden = !matches;
      if (matches) visibleCount += 1;
    });

    if (settingsSearchClear instanceof HTMLElement) settingsSearchClear.hidden = !query;
    if (settingsSearchCount instanceof HTMLElement) {
      settingsSearchCount.hidden = !query;
      settingsSearchCount.textContent = `${visibleCount} / ${settingsBands.length} sections`;
    }
    if (settingsSearchEmpty instanceof HTMLElement) {
      settingsSearchEmpty.hidden = visibleCount > 0 || !query;
    }
    if (settingsSearchQueryLabel) {
      settingsSearchQueryLabel.textContent = String(rawQuery || "").trim();
    }
  }

  const resetSettingsSearch = (): void => {
    if (settingsSearchInput) settingsSearchInput.value = "";
    filterSettingsBands("");
    settingsSearchInput?.focus();
  };

  settingsSearchInput?.addEventListener("input", () => {
    filterSettingsBands(settingsSearchInput.value);
  });

  settingsSearchInput?.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && settingsSearchInput.value) {
      e.stopPropagation();
      resetSettingsSearch();
    }
  });

  settingsSearchClear?.addEventListener("click", resetSettingsSearch);
  settingsSearchResetBtn?.addEventListener("click", resetSettingsSearch);

  const openSettings = (): void => {
    if (settingsBackdrop instanceof HTMLElement) settingsBackdrop.hidden = false;
    requestAnimationFrame(() => settingsSearchInput?.focus());
  };

  document.getElementById("open-settings-modal-btn")?.addEventListener("click", openSettings);
  return openSettings;
}

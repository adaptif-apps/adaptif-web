/**
 * Attaches a sliding pill indicator to every `.cms-tabs-bar` in the document.
 * Watches `.is-active` class changes via MutationObserver so any tab bar
 * gets smooth spring-like pill transitions automatically.
 */
export function initCmsTabsIndicators(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const bars = Array.from(document.querySelectorAll<HTMLElement>(".cms-tabs-bar"));

  bars.forEach((bar) => {
    if (bar.dataset.tabsInit === "1") return;
    bar.dataset.tabsInit = "1";

    let indicator = bar.querySelector<HTMLElement>(".cms-tabs-indicator");
    if (!indicator) {
      indicator = document.createElement("span");
      indicator.className = "cms-tabs-indicator";
      indicator.setAttribute("aria-hidden", "true");
      bar.prepend(indicator);
    }

    bar.classList.add("has-indicator");

    const syncIndicator = () => {
      const activeTab = bar.querySelector<HTMLElement>(".cms-tab-btn.is-active");
      if (!activeTab || !indicator) {
        if (indicator) indicator.style.opacity = "0";
        return;
      }

      const x = activeTab.offsetLeft;
      const y = activeTab.offsetTop;
      const w = activeTab.offsetWidth;
      const h = activeTab.offsetHeight;

      if (w === 0 || h === 0) return;

      indicator.style.width = `${w}px`;
      indicator.style.height = `${h}px`;
      indicator.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      indicator.style.opacity = "1";
    };

    syncIndicator();
    requestAnimationFrame(() => {
      syncIndicator();
      requestAnimationFrame(() => {
        bar.classList.add("is-ready");
      });
    });

    const observer = new MutationObserver(() => {
      syncIndicator();
    });
    observer.observe(bar, {
      subtree: true,
      attributes: true,
      attributeFilter: ["class"],
    });

    window.addEventListener("resize", syncIndicator, { passive: true });
    if (document.fonts && typeof document.fonts.ready?.then === "function") {
      document.fonts.ready.then(syncIndicator);
    }
  });
}

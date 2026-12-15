/**
 * Initializes smooth sliding pill indicator animations for all `.adaptif-segmented`
 * controls within `root` (and watches for `.is-active` / size changes).
 */
export function initSegmentedToggles(root: ParentNode | Document = document): void {
  const containers = Array.from(root.querySelectorAll<HTMLElement>(".adaptif-segmented"));
  if (containers.length === 0) return;

  const rafMap = new WeakMap<HTMLElement, number>();

  const syncIndicator = (container: HTMLElement, instant = false) => {
    const activeBtn = container.querySelector<HTMLElement>(".adaptif-segmented-btn.is-active");
    if (!activeBtn || container.offsetParent === null) {
      if (!activeBtn) {
        container.style.setProperty("--seg-opacity", "0");
      }
      return;
    }

    const left = activeBtn.offsetLeft;
    const width = activeBtn.offsetWidth;
    if (width <= 0) return;

    if (instant) {
      container.classList.add("is-animating-init");
    }

    if (!container.classList.contains("has-indicator")) {
      container.classList.add("has-indicator");
    }
    container.style.setProperty("--seg-x", `${left}px`);
    container.style.setProperty("--seg-w", `${width}px`);
    container.style.setProperty("--seg-opacity", "1");

    if (instant) {
      void container.offsetWidth;
      requestAnimationFrame(() => {
        container.classList.remove("is-animating-init");
      });
    }
  };

  const scheduleSync = (container: HTMLElement) => {
    const prev = rafMap.get(container);
    if (prev) cancelAnimationFrame(prev);
    const id = requestAnimationFrame(() => {
      rafMap.delete(container);
      syncIndicator(container, false);
    });
    rafMap.set(container, id);
  };

  for (const container of containers) {
    if (container.dataset.segInit === "1") {
      scheduleSync(container);
      continue;
    }
    container.dataset.segInit = "1";

    syncIndicator(container, true);

    container.addEventListener("click", () => {
      scheduleSync(container);
    });

    const mo = new MutationObserver((mutations) => {
      for (const m of mutations) {
        const target = m.target as HTMLElement | null;
        if (target && target !== container && target.classList?.contains("adaptif-segmented-btn")) {
          scheduleSync(container);
          break;
        }
      }
    });
    mo.observe(container, {
      subtree: true,
      attributes: true,
      attributeFilter: ["class"],
    });

    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => {
        scheduleSync(container);
      });
      ro.observe(container);
    }
  }
}

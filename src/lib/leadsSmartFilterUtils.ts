export interface SmartFilterDropdownCallbacks {
  closeAllColFilters: () => void;
  toggleDropdownAnimated: (
    dd: Element | null,
    menu: Element | null,
    trigger: Element | null,
    open: boolean
  ) => void;
  focusMenuOption: (menu: Element, mode: "first" | "last" | "selected") => void;
  handleMenuArrowKeys: (menu: Element, e: KeyboardEvent) => void;
  openAddToListModal: (ids: string[]) => void;
  saveSmartFiltersState: () => void;
  applyFilters: (resetPage?: boolean) => void;
}

/**
 * Initializes keyboard, click, and outside-click behavior for the top Smart Filter Bar dropdowns.
 */
export function initSmartFilterBar(cb: SmartFilterDropdownCallbacks): void {
  const bar = document.getElementById("leads-smart-filter-bar");
  if (!bar) return;

  const closeSmartFilterMenus = (exceptMenu: Element | null = null) => {
    document.querySelectorAll(".smart-filter-dd").forEach((dd) => {
      const m = dd.querySelector(".outreach-dropdown-menu");
      const t = dd.querySelector(".smart-filter-trigger");
      if (m && m !== exceptMenu) {
        cb.toggleDropdownAnimated(dd, m, t, false);
      }
    });
  };

  bar.addEventListener("keydown", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;
    const dd = target.closest(".smart-filter-dd");
    if (!dd) return;
    const trigger = dd.querySelector(".smart-filter-trigger");
    const menu = dd.querySelector(".outreach-dropdown-menu");
    if (!menu) return;

    if (target.closest(".smart-filter-trigger")) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        e.stopPropagation();
        const isOpen = menu.classList.contains("is-open");
        const mode = e.key === "ArrowUp" ? "last" : "selected";
        if (!isOpen) {
          cb.closeAllColFilters();
          closeSmartFilterMenus(menu);
          cb.toggleDropdownAnimated(dd, menu, trigger, true);
        }
        cb.focusMenuOption(menu, mode);
      } else if (e.key === "Escape" && menu.classList.contains("is-open")) {
        e.preventDefault();
        e.stopPropagation();
        cb.toggleDropdownAnimated(dd, menu, trigger, false);
        if (trigger instanceof HTMLElement) trigger.focus();
      }
      return;
    }

    if (target.closest(".outreach-dropdown-menu")) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        cb.toggleDropdownAnimated(dd, menu, trigger, false);
        if (trigger instanceof HTMLElement) trigger.focus();
        return;
      }
      cb.handleMenuArrowKeys(menu, e);
    }
  });

  bar.addEventListener("click", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;
    const trigger = target.closest(".smart-filter-trigger");
    if (trigger) {
      e.stopPropagation();
      const dd = trigger.closest(".smart-filter-dd");
      const menu = dd?.querySelector(".outreach-dropdown-menu");
      if (!dd || !menu) return;
      const willOpen = !menu.classList.contains("is-open");
      cb.closeAllColFilters();
      closeSmartFilterMenus(willOpen ? menu : null);
      cb.toggleDropdownAnimated(dd, menu, trigger, willOpen);
      return;
    }

    const createTrig = target.closest("[data-create-list-trigger]");
    if (createTrig) {
      const dd = createTrig.closest(".smart-filter-dd");
      const menu = dd?.querySelector(".outreach-dropdown-menu");
      const trig = dd?.querySelector(".smart-filter-trigger");
      if (menu) cb.toggleDropdownAnimated(dd, menu, trig, false);
      cb.openAddToListModal([]);
      return;
    }

    const opt = target.closest("[data-smart-filter]");
    if (opt) {
      const kind = opt.getAttribute("data-smart-filter");
      const val = opt.getAttribute("data-val") || "all";
      const dd = opt.closest(".smart-filter-dd");
      const input = dd?.querySelector("input[type='hidden']");
      const lbl = dd?.querySelector(".outreach-dropdown-label");
      if (input instanceof HTMLInputElement) input.value = val;
      if (lbl) {
        const prefix = kind === "list" ? "List: " : kind === "reach" ? "Contact: " : "Size: ";
        const txt = (opt.textContent || "").trim();
        lbl.textContent = txt.startsWith(prefix) ? txt : `${prefix}${txt}`;
      }
      dd?.querySelectorAll(".outreach-dropdown-option").forEach((o) =>
        o.classList.toggle("is-selected", o === opt)
      );
      const menu = dd?.querySelector(".outreach-dropdown-menu");
      const trig = dd?.querySelector(".smart-filter-trigger");
      if (menu) cb.toggleDropdownAnimated(dd, menu, trig, false);
      cb.saveSmartFiltersState();
      cb.applyFilters(true);
    }
  });

  document.addEventListener("click", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target?.closest(".smart-filter-dd")) {
      closeSmartFilterMenus();
    }
  });
}

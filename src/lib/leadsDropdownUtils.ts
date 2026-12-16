export type FocusMenuMode = "first" | "last" | "selected";

export interface DropdownKeyboardOptions {
  trigger: HTMLElement | null | undefined;
  menu: HTMLElement | null | undefined;
  isOpen: () => boolean;
  toggleOpen: (open: boolean) => void;
}

type AnimatedMenuElement = HTMLElement & {
  _hideTimer?: ReturnType<typeof setTimeout> | number | null;
};

/**
 * Toggles an animated dropdown menu's open/closed state, syncing `hidden`,
 * `.is-open`, and `aria-expanded` across the menu, wrapper, and trigger.
 */
export function setAnimatedDropdownState(
  menu: AnimatedMenuElement | null | undefined,
  dropdown: HTMLElement | null | undefined,
  trigger: HTMLElement | null | undefined,
  open: boolean
): void {
  if (!menu) return;
  if (menu._hideTimer) {
    clearTimeout(menu._hideTimer);
    menu._hideTimer = null;
  }
  if (open) {
    menu.hidden = false;
    void menu.offsetWidth;
    requestAnimationFrame(() => {
      dropdown?.classList.add("is-open");
      menu.classList.add("is-open");
    });
  } else {
    dropdown?.classList.remove("is-open");
    menu.classList.remove("is-open");
    menu._hideTimer = setTimeout(() => {
      if (!menu.classList.contains("is-open")) {
        menu.hidden = true;
      }
    }, 190);
  }
  trigger?.setAttribute("aria-expanded", open ? "true" : "false");
}

/**
 * Parameter-order adapter for callers passing `(dropdown, menu, trigger, open)`.
 */
export function toggleDropdownAnimated(
  dropdown: HTMLElement | null | undefined,
  menu: AnimatedMenuElement | null | undefined,
  trigger: HTMLElement | null | undefined,
  open: boolean
): void {
  setAnimatedDropdownState(menu, dropdown, trigger, open);
}

/**
 * Returns visible interactive options inside a dropdown or column-toggle menu.
 */
export function getMenuOptions(menu: HTMLElement | null | undefined): HTMLElement[] {
  if (!menu) return [];
  return Array.from(
    menu.querySelectorAll(
      '.outreach-dropdown-option, [data-create-list-trigger], .columns-toggle-item input[type="checkbox"]'
    )
  ).filter((el): el is HTMLElement => el instanceof HTMLElement && !el.hidden && !el.closest("[hidden]"));
}

/**
 * Focuses the first, last, or currently selected option inside an open menu.
 */
export function focusMenuOption(menu: HTMLElement | null | undefined, mode: FocusMenuMode = "first"): void {
  const opts = getMenuOptions(menu);
  if (!opts.length) return;
  let targetOpt = opts[0];
  if (mode === "last") {
    targetOpt = opts[opts.length - 1];
  } else if (mode === "selected") {
    targetOpt = opts.find((el) => el.classList.contains("is-selected")) || opts[0];
  }
  requestAnimationFrame(() => targetOpt?.focus());
}

/**
 * Handles ArrowDown, ArrowUp, Home, and End navigation inside a dropdown menu.
 */
export function handleMenuArrowKeys(menu: HTMLElement | null | undefined, e: KeyboardEvent): boolean {
  const target = e.target;
  const inTextInput = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
  if (inTextInput && (target as HTMLInputElement).type !== "checkbox") {
    if (e.key === "ArrowUp") {
      const opts = getMenuOptions(menu);
      if (opts.length) {
        e.preventDefault();
        e.stopPropagation();
        opts[opts.length - 1].focus();
      }
    }
    return false;
  }
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return false;
  const opts = getMenuOptions(menu);
  if (!opts.length) return false;
  e.preventDefault();
  e.stopPropagation();
  const idx = document.activeElement instanceof HTMLElement ? opts.indexOf(document.activeElement) : -1;
  let nextIdx = 0;
  if (e.key === "ArrowDown") {
    nextIdx = idx >= 0 ? (idx + 1) % opts.length : 0;
  } else if (e.key === "ArrowUp") {
    nextIdx = idx >= 0 ? (idx - 1 + opts.length) % opts.length : opts.length - 1;
  } else if (e.key === "Home") {
    nextIdx = 0;
  } else if (e.key === "End") {
    nextIdx = opts.length - 1;
  }
  opts[nextIdx]?.focus();
  return true;
}

/**
 * Binds ArrowDown/ArrowUp/Home/End/Escape keyboard navigation to a trigger+menu pair.
 */
export function bindDropdownKeyboard({ trigger, menu, isOpen, toggleOpen }: DropdownKeyboardOptions): void {
  if (!trigger || !menu) return;
  trigger.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      e.stopPropagation();
      if (!isOpen()) toggleOpen(true);
      requestAnimationFrame(() => focusMenuOption(menu, e.key === "ArrowUp" ? "last" : "selected"));
    } else if (e.key === "Escape" && isOpen()) {
      e.preventDefault();
      e.stopPropagation();
      toggleOpen(false);
      trigger.focus();
    }
  });
  menu.addEventListener("keydown", (e) => {
    if (handleMenuArrowKeys(menu, e)) return;
    if (e.key === "Escape" && isOpen()) {
      e.preventDefault();
      e.stopPropagation();
      toggleOpen(false);
      trigger.focus();
    }
  });
}

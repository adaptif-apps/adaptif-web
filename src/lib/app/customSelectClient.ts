/**
 * Global custom dropdown enhancer for `.app-select` elements.
 * Replaces native OS `<select>` popups with a glassmorphic menu matching the
 * Adaptif design system while keeping the underlying `<select>` synced for FormData & change events.
 */

let activeMenu: {
  menu: HTMLElement;
  trigger: HTMLButtonElement;
  close: () => void;
} | null = null;

let globalListenersBound = false;

function closeActiveMenu() {
  if (!activeMenu) return;
  const current = activeMenu;
  activeMenu = null;
  current.close();
}

function bindGlobalListeners() {
  if (globalListenersBound) return;
  globalListenersBound = true;

  document.addEventListener("pointerdown", (e) => {
    if (!activeMenu) return;
    const t = e.target as Node | null;
    if (t && (activeMenu.menu.contains(t) || activeMenu.trigger.contains(t))) return;
    closeActiveMenu();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && activeMenu) {
      const trig = activeMenu.trigger;
      closeActiveMenu();
      trig.focus();
    }
  });

  window.addEventListener("resize", closeActiveMenu, { passive: true });
}

export function enhanceSelect(select: HTMLSelectElement) {
  if (select.dataset.cselectBound === "1") return;
  select.dataset.cselectBound = "1";
  bindGlobalListeners();

  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = `${select.className} app-cselect-trigger`;
  if (select.disabled) trigger.disabled = true;
  trigger.setAttribute("aria-haspopup", "listbox");
  trigger.setAttribute("aria-expanded", "false");

  const labelSpan = document.createElement("span");
  labelSpan.className = "app-cselect-label";
  trigger.appendChild(labelSpan);

  const chev = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  chev.setAttribute("class", "app-cselect-chevron");
  chev.setAttribute("width", "14");
  chev.setAttribute("height", "14");
  chev.setAttribute("viewBox", "0 0 24 24");
  chev.setAttribute("fill", "none");
  chev.setAttribute("stroke", "currentColor");
  chev.setAttribute("stroke-width", "2");
  chev.setAttribute("stroke-linecap", "round");
  chev.setAttribute("stroke-linejoin", "round");
  chev.setAttribute("aria-hidden", "true");
  chev.innerHTML = `<path d="m6 9 6 6 6-6"/>`;
  trigger.appendChild(chev);

  const syncTriggerLabel = () => {
    const opt = select.selectedOptions[0] || select.options[0];
    labelSpan.textContent = opt ? opt.textContent || "" : "";
    trigger.disabled = select.disabled;
  };
  syncTriggerLabel();

  select.classList.add("app-cselect-native");
  select.tabIndex = -1;
  select.setAttribute("aria-hidden", "true");
  select.insertAdjacentElement("afterend", trigger);

  // Keep trigger synced if select.value is changed programmatically
  select.addEventListener("change", syncTriggerLabel);

  const openMenu = () => {
    if (select.disabled) return;
    if (activeMenu && activeMenu.trigger === trigger) {
      closeActiveMenu();
      return;
    }
    closeActiveMenu();

    const menu = document.createElement("div");
    menu.className = "app-cselect-menu";
    menu.setAttribute("role", "listbox");
    menu.addEventListener("click", (e) => e.stopPropagation());

    Array.from(select.options).forEach((opt) => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "app-cselect-option";
      if (opt.value === select.value) item.classList.add("is-selected");
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", opt.value === select.value ? "true" : "false");
      item.disabled = opt.disabled;
      item.innerHTML = `<span class="app-cselect-check" aria-hidden="true">${
        opt.value === select.value
          ? `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`
          : ""
      }</span><span class="app-cselect-opt-text"></span>`;
      const textEl = item.querySelector(".app-cselect-opt-text");
      if (textEl) textEl.textContent = opt.textContent || "";

      item.addEventListener("click", () => {
        if (select.value !== opt.value) {
          select.value = opt.value;
          select.dispatchEvent(new Event("change", { bubbles: true }));
        } else {
          syncTriggerLabel();
        }
        closeActiveMenu();
        trigger.focus();
      });
      menu.appendChild(item);
    });

    document.body.appendChild(menu);

    const rect = trigger.getBoundingClientRect();
    const menuWidth = Math.max(rect.width, 160);
    menu.style.minWidth = `${menuWidth}px`;
    const menuRect = menu.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - 10;
    const openUp = spaceBelow < Math.min(menuRect.height, 220) && rect.top > spaceBelow;

    const top = openUp
      ? Math.max(8, rect.top - menuRect.height - 6)
      : Math.min(window.innerHeight - menuRect.height - 8, rect.bottom + 6);
    const left = Math.min(window.innerWidth - menuWidth - 8, Math.max(8, rect.left));

    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
    if (openUp) menu.classList.add("is-up");

    trigger.setAttribute("aria-expanded", "true");
    trigger.classList.add("is-open");

    requestAnimationFrame(() => {
      menu.classList.add("is-open");
    });

    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      trigger.setAttribute("aria-expanded", "false");
      trigger.classList.remove("is-open");
      menu.classList.remove("is-open");
      menu.classList.add("is-closing");
      window.setTimeout(() => menu.remove(), 180);
    };

    activeMenu = { menu, trigger, close };
  };

  trigger.addEventListener("click", openMenu);
  trigger.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openMenu();
    }
  });
}

export function initCustomSelects(root: ParentNode = document) {
  root.querySelectorAll<HTMLSelectElement>("select.app-select").forEach(enhanceSelect);
}

import { initSegmentedToggles } from "./segmentedToggle";

const dropdownMap = new WeakMap<HTMLSelectElement, () => void>();
let globalListenersAttached = false;

export function closeAllStudioDropdowns(except?: HTMLElement): void {
  document.querySelectorAll<HTMLElement>(".studio-dropdown.is-open").forEach((el) => {
    if (except && el === except) return;
    el.classList.remove("is-open");
    el.querySelector(".studio-dropdown-trigger")?.setAttribute("aria-expanded", "false");
  });
}

export function syncStudioDropdown(sel: HTMLSelectElement | null): void {
  if (!sel) return;
  const syncFn = dropdownMap.get(sel);
  if (syncFn) syncFn();
}

export function enhanceStudioSelect(sel: HTMLSelectElement): void {
  if (sel.hasAttribute("data-native-select")) return;
  if (dropdownMap.has(sel)) {
    syncStudioDropdown(sel);
    return;
  }

  sel.classList.add("is-enhanced-native");
  const wrapper = document.createElement("div");
  wrapper.className = "studio-dropdown";

  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "studio-dropdown-trigger";
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-haspopup", "listbox");

  const valueSpan = document.createElement("span");
  valueSpan.className = "studio-dropdown-value";

  const chevron = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  chevron.setAttribute("class", "studio-dropdown-chevron");
  chevron.setAttribute("width", "16");
  chevron.setAttribute("height", "16");
  chevron.setAttribute("viewBox", "0 0 24 24");
  chevron.setAttribute("fill", "none");
  chevron.setAttribute("stroke", "currentColor");
  chevron.setAttribute("stroke-width", "2");
  chevron.setAttribute("stroke-linecap", "round");
  chevron.setAttribute("stroke-linejoin", "round");
  chevron.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "m6 9 6 6 6-6");
  chevron.appendChild(path);

  trigger.appendChild(valueSpan);
  trigger.appendChild(chevron);

  const menu = document.createElement("div");
  menu.className = "studio-dropdown-menu";
  menu.setAttribute("role", "listbox");

  wrapper.appendChild(trigger);
  wrapper.appendChild(menu);
  sel.insertAdjacentElement("afterend", wrapper);

  const sync = () => {
    menu.innerHTML = "";
    const options = Array.from(sel.options);
    const selectedOpt = options.find((o) => o.value === sel.value) || options[0];
    valueSpan.textContent = selectedOpt ? selectedOpt.textContent : "Select...";
    trigger.classList.toggle("has-value", Boolean(selectedOpt && selectedOpt.value !== ""));

    options.forEach((opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "studio-dropdown-option";
      btn.setAttribute("role", "option");
      const isSelected = opt.value === sel.value;
      if (isSelected) btn.classList.add("is-selected");
      btn.setAttribute("aria-selected", String(isSelected));
      btn.textContent = opt.textContent || "";
      btn.addEventListener("click", () => {
        sel.value = opt.value;
        sel.dispatchEvent(new Event("change", { bubbles: true }));
        sync();
        closeAllStudioDropdowns();
      });
      menu.appendChild(btn);
    });
  };

  trigger.addEventListener("click", (e) => {
    e.stopPropagation();
    const willOpen = !wrapper.classList.contains("is-open");
    closeAllStudioDropdowns(wrapper);
    wrapper.classList.toggle("is-open", willOpen);
    trigger.setAttribute("aria-expanded", String(willOpen));
  });

  sel.addEventListener("change", sync);
  dropdownMap.set(sel, sync);
  sync();
}

export function initStudioDropdowns(root?: Element | null): void {
  if (!globalListenersAttached) {
    globalListenersAttached = true;
    document.addEventListener("click", (e) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest(".studio-dropdown")) {
        closeAllStudioDropdowns();
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeAllStudioDropdowns();
    });
  }

  const scope = root || document;
  scope.querySelectorAll<HTMLSelectElement>("select:not([data-native-select])").forEach((el) => {
    enhanceStudioSelect(el);
  });

  if (root) {
    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        m.addedNodes.forEach((node) => {
          if (node instanceof HTMLSelectElement) {
            enhanceStudioSelect(node);
          } else if (node instanceof Element) {
            node.querySelectorAll<HTMLSelectElement>("select:not([data-native-select])").forEach((s) => {
              enhanceStudioSelect(s);
            });
          }
        });
      }
    });
    observer.observe(root, { childList: true, subtree: true });
  }

  (window as any).__STUDIO_ENHANCE_SELECT__ = enhanceStudioSelect;
  (window as any).__STUDIO_SYNC_SELECT__ = syncStudioDropdown;
  initSegmentedToggles(document);
}

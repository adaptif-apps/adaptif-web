export const STATUS_SWATCHES = [
  "#64748b",
  "#48C8FF",
  "#818cf8",
  "#a78bfa",
  "#34d399",
  "#fbbf24",
  "#fb7185",
  "#22d3ee",
];

let activePopover: HTMLElement | null = null;
let boundGlobal = false;

function closeColorPopover() {
  if (!activePopover) return;
  const p = activePopover;
  activePopover = null;
  p.classList.remove("is-open");
  window.setTimeout(() => p.remove(), 160);
}

export function openStatusColorPopover(
  anchorEl: HTMLElement,
  currentColor: string,
  onPick: (hex: string) => void
) {
  if (!boundGlobal) {
    boundGlobal = true;
    document.addEventListener("pointerdown", (e) => {
      if (activePopover && !activePopover.contains(e.target as Node) && !(e.target as HTMLElement)?.closest?.(".k-col-dot.is-editable")) {
        closeColorPopover();
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeColorPopover();
    });
  }

  closeColorPopover();

  const pop = document.createElement("div");
  pop.className = "adaptif-popover k-color-popover";
  pop.innerHTML = `
    <div class="k-color-swatches">
      ${STATUS_SWATCHES.map(
        (hex) =>
          `<button type="button" class="k-color-swatch ${hex.toLowerCase() === currentColor.toLowerCase() ? "is-active" : ""}" data-color="${hex}" style="background:${hex}" aria-label="Color ${hex}"></button>`
      ).join("")}
    </div>
    <label class="k-color-custom">
      <span>Custom</span>
      <input type="color" value="${/^#[0-9a-f]{6}$/i.test(currentColor) ? currentColor : "#48C8FF"}" />
    </label>
  `;

  document.body.appendChild(pop);
  const r = anchorEl.getBoundingClientRect();
  pop.style.left = `${Math.min(window.innerWidth - 210, Math.max(10, r.left))}px`;
  pop.style.top = `${Math.min(window.innerHeight - 110, r.bottom + 8)}px`;

  requestAnimationFrame(() => pop.classList.add("is-open"));
  activePopover = pop;

  pop.querySelectorAll<HTMLButtonElement>(".k-color-swatch").forEach((btn) => {
    btn.addEventListener("click", () => {
      const hex = btn.dataset.color || "#48C8FF";
      closeColorPopover();
      onPick(hex);
    });
  });

  const colorInput = pop.querySelector<HTMLInputElement>("input[type='color']");
  colorInput?.addEventListener("change", () => {
    const hex = colorInput.value;
    closeColorPopover();
    onPick(hex);
  });
}

declare global {
  interface Window {
    AdaptifBoardStatusUi?: {
      openColorPopover: typeof openStatusColorPopover;
      swatches: string[];
    };
  }
}

if (typeof window !== "undefined") {
  window.AdaptifBoardStatusUi = {
    openColorPopover: openStatusColorPopover,
    swatches: STATUS_SWATCHES,
  };
}

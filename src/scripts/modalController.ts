/**
 * Reusable modal open/close animation controller.
 * Enforces the Adaptif global modal rules:
 * - Animated open/close (200ms, cubic-bezier(0.22, 1, 0.36, 1))
 * - Backdrop click-to-close with exit animation
 * - Escape key close with exit animation
 */
const CLOSE_MS = 210;

export function openModal(modal: HTMLElement | null): void {
  if (!modal) return;
  modal.classList.remove("is-closing");
  modal.hidden = false;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      modal.classList.add("is-open");
    });
  });
}

export function closeModal(modal: HTMLElement | null): void {
  if (!modal || modal.hidden || modal.classList.contains("is-closing")) return;
  // Clean up any active click ripple ring immediately so it never floats after modal exits
  document.querySelectorAll(".adaptif-field-glow-ring-host").forEach((el) => el.remove());
  modal.classList.remove("is-open");
  modal.classList.add("is-closing");
  window.setTimeout(() => {
    modal.hidden = true;
    modal.classList.remove("is-closing");
  }, CLOSE_MS);
}

export function bindModalDismiss(
  modal: HTMLElement | null,
  closeBtn?: HTMLElement | null
): void {
  if (!modal) return;
  closeBtn?.addEventListener("click", () => closeModal(modal));
  modal.addEventListener("click", (ev) => {
    if (ev.target === modal) closeModal(modal);
  });
}

let escBound = false;
export function bindGlobalModalEscape(getModals: () => Array<HTMLElement | null>): void {
  if (escBound || typeof document === "undefined") return;
  escBound = true;
  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Escape") return;
    getModals().forEach((m) => {
      if (m && !m.hidden) closeModal(m);
    });
  });
}

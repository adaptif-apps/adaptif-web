/**
 * Lightweight delegated cursor spotlight for .adaptif-frame--interactive cards.
 * Uses CSS variables (--spot-x, --spot-y) for zero-bloat GPU hover lighting.
 */
export function bindFrameSpotlights(root: Document | HTMLElement = document): void {
  root.addEventListener(
    "pointermove",
    (e) => {
      const target = e.target as HTMLElement | null;
      const card = target?.closest<HTMLElement>(".adaptif-frame--interactive");
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--spot-x", `${Math.round(e.clientX - rect.left)}px`);
      card.style.setProperty("--spot-y", `${Math.round(e.clientY - rect.top)}px`);
    },
    { passive: true }
  );
}

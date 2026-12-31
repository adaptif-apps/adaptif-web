/**
 * Smooth ease-out count-up animation for Score Meter and Metric Delta values.
 * Respects prefers-reduced-motion automatically.
 */
export function animateSlideCounters(root: HTMLElement | null): void {
  if (!root) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const targets = root.querySelectorAll<HTMLElement>(".iw-gauge-center strong, .iw-metric-value");
  targets.forEach((el) => {
    const raw = (el.dataset.targetValue || el.textContent || "").trim();
    const match = raw.match(/^([^\d.-]*)(\d+(?:\.\d+)?)(.*)$/);
    if (!match) return;

    const [, prefix, numStr, suffix] = match;
    const endVal = parseFloat(numStr);
    if (!Number.isFinite(endVal) || endVal === 0) return;

    const decimals = (numStr.split(".")[1] || "").length;
    el.dataset.targetValue = raw;

    const duration = 480;
    const startTime = performance.now();

    function step(now: number) {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = endVal * eased;
      el.textContent = `${prefix}${decimals > 0 ? current.toFixed(decimals) : Math.round(current)}${suffix}`;
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        el.textContent = raw;
      }
    }

    requestAnimationFrame(step);
  });
}

// Optimized atmospheric dot-wave renderer (inspired by clean slate-indigo generative wave aesthetic)
const activeDisposers = new WeakMap<HTMLElement, () => void>();

export function mountGeminiRenderLoops(root: HTMLElement | null): void {
  if (!root) return;
  const targets = root.querySelectorAll<HTMLElement>('[data-ig-shader="gemini-loop"]');

  targets.forEach((host) => {
    const existing = activeDisposers.get(host);
    if (existing) existing();

    const canvas = host.querySelector<HTMLCanvasElement>(".ig-three-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isInsideModal = Boolean(host.closest("#clg-preview-modal"));
    let rafId = 0;
    let isVisible = true;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let startTime = performance.now();
    let lastFrameTime = 0;

    function resize() {
      const rect = host.getBoundingClientRect();
      w = Math.max(1, Math.round(rect.width || 420));
      h = Math.max(1, Math.round(rect.height || 300));
      dpr = Math.min(window.devicePixelRatio || 1, isInsideModal ? 2 : 1.5);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drawFrame(now: number) {
      if (!isVisible) return;

      // Skip background thumbnail redraws while full preview modal is open
      if (!isInsideModal) {
        const openModal = document.querySelector("#clg-preview-modal.is-open");
        if (openModal) {
          rafId = requestAnimationFrame(drawFrame);
          return;
        }
      }

      // Smooth ~30fps cap for silky transitions and low CPU usage
      if (!prefersReduced && now - lastFrameTime < 32) {
        rafId = requestAnimationFrame(drawFrame);
        return;
      }
      lastFrameTime = now;

      const t = prefersReduced ? 0 : (now - startTime) * 0.00055;

      // 1. Calm atmospheric slate-navy to soft periwinkle glow
      const base = ctx.createLinearGradient(0, 0, 0, h);
      base.addColorStop(0, "#101a2e");
      base.addColorStop(0.55, "#233252");
      base.addColorStop(1, "#3d4672");
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);

      const glowA = ctx.createRadialGradient(
        w * (0.38 + Math.sin(t * 0.8) * 0.06),
        h * 0.96,
        0,
        w * 0.42,
        h * 0.92,
        Math.max(w, h) * 0.82
      );
      glowA.addColorStop(0, "rgba(154, 152, 214, 0.50)");
      glowA.addColorStop(0.45, "rgba(92, 114, 174, 0.24)");
      glowA.addColorStop(1, "rgba(16, 26, 46, 0)");
      ctx.fillStyle = glowA;
      ctx.fillRect(0, 0, w, h);

      const glowB = ctx.createRadialGradient(
        w * (0.72 + Math.cos(t * 0.7) * 0.05),
        h * 0.82,
        0,
        w * 0.72,
        h * 0.82,
        Math.max(w, h) * 0.58
      );
      glowB.addColorStop(0, "rgba(116, 154, 218, 0.26)");
      glowB.addColorStop(1, "rgba(16, 26, 46, 0)");
      ctx.fillStyle = glowB;
      ctx.fillRect(0, 0, w, h);

      // 2. Delicate stippled dot-wave mesh (fillRect is significantly faster than arc)
      const cols = isInsideModal ? Math.max(46, Math.round(w / 7)) : Math.max(28, Math.round(w / 10));
      const rows = isInsideModal ? Math.max(18, Math.round(h / 9)) : Math.max(12, Math.round(h / 12));
      const spacingX = w / (cols - 1);
      const waveBaseY = h * 0.62;
      const waveHeight = h * 0.36;

      for (let r = 0; r < rows; r++) {
        const v = r / (rows - 1);
        const verticalFade = Math.sin(Math.min(1, v * 1.15) * Math.PI);
        const driftX = Math.sin(v * 3.0 + t) * 4;
        const baseY = waveBaseY + v * waveHeight;

        for (let c = 0; c < cols; c++) {
          const u = c / (cols - 1);
          const dispA = Math.sin(u * 5.2 + v * 3.1 + t * 1.4) * 16;
          const dispB = Math.cos(u * 3.4 - v * 4.6 + t * 1.1) * 10;
          const arch = Math.sin(u * Math.PI) * 12;
          const x = c * spacingX + driftX;
          const y = baseY + dispA + dispB - arch * (1 - v);

          if (y < -4 || y > h + 4) continue;

          const edgeFade = Math.min(1, Math.min(u, 1 - u) * 5.5 + 0.18);
          const crestBoost = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(u * 7.0 - v * 4.0 + t * 1.5));
          const alpha = Math.max(0, Math.min(0.62, verticalFade * edgeFade * crestBoost * 0.58));
          if (alpha < 0.04) continue;

          const size = 1.2 + verticalFade * 1.0;
          ctx.fillStyle = `rgba(218, 228, 255, ${alpha.toFixed(2)})`;
          ctx.fillRect(x, y, size, size);
        }
      }

      // Draw static frame once for thumbnails to guarantee 1:1 visual parity at zero ongoing CPU cost
      if (isInsideModal && !prefersReduced) {
        rafId = requestAnimationFrame(drawFrame);
      }
    }

    resize();
    host.classList.add("is-three-active");
    drawFrame(performance.now());
    if (isInsideModal && !prefersReduced) {
      rafId = requestAnimationFrame(drawFrame);
    }

    const ro = new ResizeObserver(resize);
    ro.observe(host);

    const io = new IntersectionObserver(
      (entries) => {
        const nextVisible = entries.some((e) => e.isIntersecting);
        if (nextVisible === isVisible) return;
        isVisible = nextVisible;
        if (isVisible) {
          cancelAnimationFrame(rafId);
          rafId = requestAnimationFrame(drawFrame);
        } else {
          cancelAnimationFrame(rafId);
        }
      },
      { threshold: 0.01 }
    );
    io.observe(host);

    const dispose = () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      host.classList.remove("is-three-active");
      activeDisposers.delete(host);
    };

    activeDisposers.set(host, dispose);
  });
}

export function disposeGeminiRenderLoops(root: HTMLElement | null): void {
  if (!root) return;
  const targets = root.querySelectorAll<HTMLElement>('[data-ig-shader="gemini-loop"]');
  targets.forEach((host) => {
    const dispose = activeDisposers.get(host);
    if (dispose) dispose();
  });
}

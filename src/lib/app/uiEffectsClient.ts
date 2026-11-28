/**
 * Native CSS + TypeScript ports of React Bits UI effects for Adaptif App:
 *  - Spotlight Card: cursor-tracking radial cyan glow via CSS vars (--spot-x, --spot-y)
 *  - Click Spark: subtle 8-ray cyan spark burst on primary CTA clicks (Web Animations API)
 */

const SPOTLIGHT_SELECTOR = ".client-card, .k-card, .l-row";
const TRUNCATE_TIP_SELECTOR = ".sub-open-btn, [data-truncate-tip]";

let installed = false;
let activeTipEl: HTMLElement | null = null;
let activeTipTarget: HTMLElement | null = null;
let tipHideTimer: number | null = null;

function hideTruncateTooltip() {
  activeTipTarget = null;
  if (!activeTipEl) return;
  const el = activeTipEl;
  el.classList.remove("is-open");
  if (tipHideTimer) window.clearTimeout(tipHideTimer);
  tipHideTimer = window.setTimeout(() => {
    if (!el.classList.contains("is-open")) el.remove();
    if (activeTipEl === el) activeTipEl = null;
  }, 160);
}

function showTruncateTooltip(target: HTMLElement) {
  const isOverflowing =
    target.scrollWidth > target.clientWidth + 1 ||
    target.scrollHeight > target.clientHeight + 1;
  if (!isOverflowing) {
    hideTruncateTooltip();
    return;
  }
  const text = (target.dataset.truncateTip || target.textContent || "").replace(/^↳\s*/, "").trim();
  if (!text) return;

  if (tipHideTimer) {
    window.clearTimeout(tipHideTimer);
    tipHideTimer = null;
  }
  if (!activeTipEl) {
    activeTipEl = document.createElement("div");
    activeTipEl.className = "app-truncate-tooltip";
    activeTipEl.setAttribute("role", "tooltip");
    document.body.appendChild(activeTipEl);
  }
  activeTipTarget = target;
  activeTipEl.textContent = text;

  const rect = target.getBoundingClientRect();
  const tipRect = activeTipEl.getBoundingClientRect();
  const spaceAbove = rect.top - 10;
  const top =
    spaceAbove >= tipRect.height
      ? rect.top - tipRect.height - 6
      : Math.min(window.innerHeight - tipRect.height - 8, rect.bottom + 6);
  const left = Math.min(
    window.innerWidth - tipRect.width - 10,
    Math.max(10, rect.left)
  );
  activeTipEl.style.left = `${left}px`;
  activeTipEl.style.top = `${top}px`;

  requestAnimationFrame(() => {
    activeTipEl?.classList.add("is-open");
  });
}

function spawnClickSpark(x: number, y: number) {
  const container = document.createElement("div");
  container.className = "rt-click-spark";
  container.style.left = `${x}px`;
  container.style.top = `${y}px`;
  document.body.appendChild(container);

  const rays = 8;
  const radius = 22;
  const anims: Animation[] = [];

  for (let i = 0; i < rays; i++) {
    const angle = (i * 360) / rays;
    const ray = document.createElement("span");
    ray.className = "rt-spark-ray";
    ray.style.transform = `rotate(${angle}deg)`;
    container.appendChild(ray);

    const anim = ray.animate(
      [
        { opacity: 0.95, transform: `rotate(${angle}deg) translateX(3px) scaleX(0.5)` },
        { opacity: 0, transform: `rotate(${angle}deg) translateX(${radius}px) scaleX(1.15)` },
      ],
      {
        duration: 320,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        fill: "forwards",
      }
    );
    anims.push(anim);
  }

  Promise.all(anims.map((a) => a.finished)).finally(() => {
    container.remove();
  });
}

export function installUiEffects() {
  if (installed) return;
  installed = true;

  // Delegated Spotlight Card tracking (zero per-card listener overhead)
  document.addEventListener(
    "pointermove",
    (e) => {
      const target = e.target as HTMLElement | null;
      const card = target?.closest<HTMLElement>(SPOTLIGHT_SELECTOR);
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--spot-x", `${Math.round(e.clientX - rect.left)}px`);
      card.style.setProperty("--spot-y", `${Math.round(e.clientY - rect.top)}px`);
    },
    { passive: true }
  );

  // Delegated Click Spark on primary action buttons
  document.addEventListener("click", (e) => {
    const target = e.target as HTMLElement | null;
    const btn = target?.closest<HTMLElement>(".app-btn-primary");
    if (!btn) return;
    if (e.clientX === 0 && e.clientY === 0) {
      const r = btn.getBoundingClientRect();
      spawnClickSpark(r.left + r.width / 2, r.top + r.height / 2);
    } else {
      spawnClickSpark(e.clientX, e.clientY);
    }
  });

  // Delegated Truncated-Text Hover Tooltip (reveals full text only when truncated)
  document.addEventListener("pointerover", (e) => {
    const target = (e.target as HTMLElement | null)?.closest<HTMLElement>(TRUNCATE_TIP_SELECTOR);
    if (!target) return;
    if (activeTipTarget !== target) showTruncateTooltip(target);
  });
  document.addEventListener("pointerout", (e) => {
    if (!activeTipTarget) return;
    const related = e.relatedTarget as Node | null;
    if (related && activeTipTarget.contains(related)) return;
    const leaving = (e.target as HTMLElement | null)?.closest<HTMLElement>(TRUNCATE_TIP_SELECTOR);
    if (leaving === activeTipTarget) hideTruncateTooltip();
  });
  document.addEventListener("focusin", (e) => {
    const target = (e.target as HTMLElement | null)?.closest<HTMLElement>(TRUNCATE_TIP_SELECTOR);
    if (target) showTruncateTooltip(target);
  });
  document.addEventListener("focusout", (e) => {
    const target = (e.target as HTMLElement | null)?.closest<HTMLElement>(TRUNCATE_TIP_SELECTOR);
    if (target && target === activeTipTarget) hideTruncateTooltip();
  });
  window.addEventListener("scroll", hideTruncateTooltip, { passive: true, capture: true });
}

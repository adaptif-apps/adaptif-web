import type { AcademySlide } from "./academyDb";
import { escWidget, splitWidgetPair, wrapComponentChrome } from "./slideWidgetShell";

/**
 * 1. Metric + Trend Delta Card (Pure KPI + SVG sparkline widget)
 */
export function renderMetricDeltaSlide(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean
): string {
  const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const primary = splitWidgetPair(bullets[0] || "3.4x: Return on Ad Spend", "3.4x");
  const delta = splitWidgetPair(bullets[1] || "+42%: vs. prior 30-day baseline", "+42%");
  const secondaryA = splitWidgetPair(bullets[2] || "2.1%: Click-through rate", "2.1%");
  const secondaryB = splitWidgetPair(bullets[3] || "18s: Avg. watch time", "18s");

  const widgetHtml = `
    <div class="iw-metric-card">
      <div class="iw-metric-top">
        <div class="iw-metric-main">
          <span class="iw-metric-value"${edAttrs(isEditMode, idx, "bullet", 0)}>${escWidget(primary.label)}</span>
          <span class="iw-metric-label">${escWidget(primary.detail)}</span>
        </div>
        <span class="iw-delta-pill">${escWidget(delta.label)}</span>
      </div>

      <div class="iw-sparkline-wrap" aria-hidden="true">
        <svg viewBox="0 0 320 76" preserveAspectRatio="none" class="iw-sparkline-svg">
          <defs>
            <linearGradient id="iw-spark-fill-${idx}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.34" />
              <stop offset="100%" stop-color="#38bdf8" stop-opacity="0" />
            </linearGradient>
          </defs>
          <path d="M0,62 C44,58 64,46 108,42 C152,38 178,24 222,20 C264,16 286,8 320,6 L320,76 L0,76 Z" fill="url(#iw-spark-fill-${idx})" />
          <path d="M0,62 C44,58 64,46 108,42 C152,38 178,24 222,20 C264,16 286,8 320,6" fill="none" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round" />
          <circle cx="316" cy="6" r="4" fill="#38bdf8" />
        </svg>
        <span class="iw-spark-note">${escWidget(delta.detail)}</span>
      </div>

      <div class="iw-metric-subgrid">
        <div class="iw-mini-stat">
          <strong>${escWidget(secondaryA.label)}</strong>
          <span>${escWidget(secondaryA.detail)}</span>
        </div>
        <div class="iw-mini-stat">
          <strong>${escWidget(secondaryB.label)}</strong>
          <span>${escWidget(secondaryB.detail)}</span>
        </div>
      </div>
    </div>
  `;

  return wrapComponentChrome({ slide, idx, titleHtml, isEditMode, edAttrs, widgetHtml, modifierClass: "iw-shell" });
}

/**
 * 2. Before / After Visual Delta (Compact transformation widget)
 */
export function renderBeforeAfterDeltaSlide(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean
): string {
  const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const before = splitWidgetPair(bullets[0] || "Manual QA: 4.5 hours per campaign, high drift risk.", "Before");
  const after = splitWidgetPair(bullets[1] || "Automated Check: 12 minutes per launch, consistent specs.", "After");
  const gain = splitWidgetPair(bullets[2] || "95% faster: Zero missed brand or mobile rules.", "95% faster");

  const widgetHtml = `
    <div class="iw-ba-wrap">
      <div class="iw-ba-card iw-ba-card--before">
        <span class="iw-ba-badge is-before">Before</span>
        <strong>${escWidget(before.label)}</strong>
        <p${edAttrs(isEditMode, idx, "bullet", 0)}>${escWidget(before.detail)}</p>
      </div>

      <div class="iw-ba-bridge" aria-hidden="true">
        <span class="iw-ba-arrow">→</span>
      </div>

      <div class="iw-ba-card iw-ba-card--after">
        <span class="iw-ba-badge is-after">After</span>
        <strong>${escWidget(after.label)}</strong>
        <p${edAttrs(isEditMode, idx, "bullet", 1)}>${escWidget(after.detail)}</p>
      </div>

      <div class="iw-ba-gain">
        <span class="iw-delta-pill">${escWidget(gain.label)}</span>
        <span>${escWidget(gain.detail)}</span>
      </div>
    </div>
  `;

  return wrapComponentChrome({ slide, idx, titleHtml, isEditMode, edAttrs, widgetHtml, modifierClass: "iw-shell" });
}

/**
 * 3. Compact Process Timeline Strip (Horizontal full / Vertical half)
 */
export function renderTimelineStripSlide(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean
): string {
  const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const items = (bullets.length > 0
    ? bullets
    : [
        "Day 01 · Brief: Lock audience tension and proof asset.",
        "Day 02 · Draft: Build modular deck and landing copy.",
        "Day 03 · QA: Audit mobile density and light contrast.",
        "Day 04 · Ship: Launch campaign kit with tracking links.",
      ]
  ).slice(0, 4);

  const widgetHtml = `
    <div class="iw-tl-track">
      ${items
        .map((item, i) => {
          const { label, detail } = splitWidgetPair(item, `Step 0${i + 1}`);
          return `
            <div class="iw-tl-step">
              <div class="iw-tl-marker">
                <span class="iw-tl-dot">0${i + 1}</span>
                ${i < items.length - 1 ? `<span class="iw-tl-line" aria-hidden="true"></span>` : ""}
              </div>
              <div class="iw-tl-copy">
                <strong>${escWidget(label)}</strong>
                <p${edAttrs(isEditMode, idx, "bullet", i)}>${escWidget(detail)}</p>
              </div>
            </div>
          `;
        })
        .join("")}
    </div>
  `;

  return wrapComponentChrome({ slide, idx, titleHtml, isEditMode, edAttrs, widgetHtml, modifierClass: "iw-shell" });
}

/**
 * 4. Score / Readiness Meter (Radial gauge + breakdown bars)
 */
export function renderScoreMeterSlide(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean
): string {
  const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const bars = [
    { ...splitWidgetPair(bullets[0] || "Clarity: 92", "Clarity"), pct: 92, color: "#38bdf8" },
    { ...splitWidgetPair(bullets[1] || "Contrast: 96", "Contrast"), pct: 96, color: "#34d399" },
    { ...splitWidgetPair(bullets[2] || "Mobile Fit: 88", "Mobile Fit"), pct: 88, color: "#a78bfa" },
  ].map((b) => {
    const parsed = parseInt(b.detail, 10);
    const pct = Number.isFinite(parsed) ? Math.max(8, Math.min(100, parsed)) : b.pct;
    return { ...b, pct };
  });

  const avg = Math.round(bars.reduce((acc, b) => acc + b.pct, 0) / bars.length);
  const circumference = 251.2;
  const dashOffset = circumference - (circumference * avg) / 100;

  const widgetHtml = `
    <div class="iw-meter-wrap">
      <div class="iw-gauge-box">
        <svg viewBox="0 0 100 100" class="iw-gauge-svg" aria-hidden="true">
          <circle cx="50" cy="50" r="40" class="iw-gauge-track" />
          <circle
            cx="50"
            cy="50"
            r="40"
            class="iw-gauge-arc"
            style="stroke-dasharray:${circumference};stroke-dashoffset:${dashOffset};"
          />
        </svg>
        <div class="iw-gauge-center">
          <strong>${avg}</strong>
          <span>/ 100</span>
        </div>
      </div>

      <div class="iw-meter-bars">
        ${bars
          .map(
            (b, i) => `
              <div class="iw-bar-row">
                <div class="iw-bar-head">
                  <strong${edAttrs(isEditMode, idx, "bullet", i)}>${escWidget(b.label)}</strong>
                  <span>${b.pct}%</span>
                </div>
                <div class="iw-bar-rail">
                  <span class="iw-bar-fill" style="width:${b.pct}%;background:${b.color};"></span>
                </div>
              </div>
            `
          )
          .join("")}
      </div>
    </div>
  `;

  return wrapComponentChrome({ slide, idx, titleHtml, isEditMode, edAttrs, widgetHtml, modifierClass: "iw-shell" });
}

import type { AcademySlide } from "./academyDb";
import { escWidget, splitWidgetPair, wrapComponentChrome } from "./slideWidgetShell";

/**
 * Messaging Hierarchy Pyramid / Pillar Stack (Creative Strategy flagship component)
 * Top: Single Core Promise (L4 Volume) -> Glowing connector -> 3 Strategic Pillars (L3 Volume + L1 Proof Wells)
 */
export function renderMessagingPillarsSlide(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean
): string {
  const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const core = splitWidgetPair(
    bullets[0] || "Core Promise: Ship campaign-ready brand systems 3x faster without losing strategic sharpness.",
    "Core Promise"
  );
  const pillars = [
    splitWidgetPair(bullets[1] || "Category Tension: Name the costly habit buyers outgrew before pitching features.", "Pillar 01"),
    splitWidgetPair(bullets[2] || "Proof Engine: Anchor every claim in a concrete metric, visual delta, or workflow artifact.", "Pillar 02"),
    splitWidgetPair(bullets[3] || "Tone & Ritual: Repeat one memorable phrase and visual frame across every channel.", "Pillar 03"),
  ];

  const widgetHtml = `
    <div class="cs-pillars-wrap">
      <div class="cs-core-banner">
        <span class="cs-core-kicker">${escWidget(core.label)}</span>
        <strong class="cs-core-text"${edAttrs(isEditMode, idx, "bullet", 0)}>${escWidget(core.detail)}</strong>
      </div>

      <div class="cs-beam-rail" aria-hidden="true">
        <span class="cs-beam-stem"></span>
        <div class="cs-beam-branch">
          <i></i><i></i><i></i>
        </div>
      </div>

      <div class="cs-pillars-grid">
        ${pillars
          .map(
            (p, pIdx) => `
              <article class="cs-pillar-card">
                <span class="cs-pillar-num">0${pIdx + 1}</span>
                <strong class="cs-pillar-title">${escWidget(p.label)}</strong>
                <p class="cs-pillar-desc"${edAttrs(isEditMode, idx, "bullet", pIdx + 1)}>${escWidget(p.detail)}</p>
              </article>
            `
          )
          .join("")}
      </div>
    </div>
  `;

  return wrapComponentChrome({ slide, idx, titleHtml, isEditMode, edAttrs, widgetHtml, modifierClass: "cs-shell" });
}

import type { AcademySlide } from "./academyDb";
import { escWidget, splitWidgetPair } from "./slideWidgetShell";

/**
 * Full-Bleed Split Media Layouts:
 * - renderMediaRightSlide: Content/component left + full-bleed edge-to-edge photo right
 * - renderMediaLeftSlide:  Full-bleed edge-to-edge photo left + content/component right
 */
function renderMediaSplitSlide(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean,
  side: "left" | "right"
): string {
  const bullets = Array.isArray(slide.bullets) ? slide.bullets.slice(0, 4) : [];
  const defaultImg = side === "right" ? "/images/node-graphs/img-hero.jpg" : "/images/node-graphs/img-macro.jpg";
  const imgSrc = slide.image || defaultImg;

  const contentHtml = `
    <div class="msl-content">
      ${slide.eyebrow ? `<span class="slide-eyebrow"${edAttrs(isEditMode, idx, "eyebrow")}>${escWidget(slide.eyebrow)}</span>` : ""}
      <h2 class="slide-title msl-title"${edAttrs(isEditMode, idx, "title")}>${titleHtml}</h2>
      ${slide.body ? `<p class="msl-body"${edAttrs(isEditMode, idx, "body")}>${escWidget(slide.body)}</p>` : ""}
      ${
        bullets.length > 0
          ? `<ul class="msl-points">
              ${bullets
                .map((b, i) => {
                  const { label, detail } = splitWidgetPair(b, `0${i + 1}`);
                  return `
                    <li class="msl-point">
                      <span class="msl-point-num">0${i + 1}</span>
                      <div class="msl-point-copy">
                        <strong>${escWidget(label)}</strong>
                        ${detail ? `<span${edAttrs(isEditMode, idx, "bullet", i)}>${escWidget(detail)}</span>` : ""}
                      </div>
                    </li>
                  `;
                })
                .join("")}
            </ul>`
          : ""
      }
      ${slide.callout ? `<div class="sc-chrome-callout msl-callout"${edAttrs(isEditMode, idx, "callout")}>${escWidget(slide.callout)}</div>` : ""}
    </div>
  `;

  const mediaHtml = `
    <div class="msl-media">
      <img src="${escWidget(imgSrc)}" alt="${escWidget(slide.title || "Editorial visual")}" loading="lazy" />
    </div>
  `;

  return `
    <div class="msl-split msl-split--${side}">
      ${side === "left" ? `${mediaHtml}${contentHtml}` : `${contentHtml}${mediaHtml}`}
    </div>
  `;
}

export function renderMediaRightSlide(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean
): string {
  return renderMediaSplitSlide(slide, idx, edAttrs, titleHtml, isEditMode, "right");
}

export function renderMediaLeftSlide(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean
): string {
  return renderMediaSplitSlide(slide, idx, edAttrs, titleHtml, isEditMode, "left");
}

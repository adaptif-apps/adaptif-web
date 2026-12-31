import type { AcademySlide } from "./academyDb";

export function escWidget(str: unknown): string {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function splitWidgetPair(raw: string, fallbackLabel: string): { label: string; detail: string } {
  const s = String(raw || "").trim();
  const idx = s.indexOf(":");
  if (idx > 0 && idx < 38) {
    return { label: s.slice(0, idx).trim(), detail: s.slice(idx + 1).trim() };
  }
  return { label: fallbackLabel, detail: s };
}

export interface WidgetShellOptions {
  slide: AcademySlide;
  idx: number;
  titleHtml: string;
  isEditMode: boolean;
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string;
  widgetHtml: string;
  modifierClass?: string;
}

/**
 * Single shared wrapper separating optional slide chrome (title, body, callout)
 * from the pure infographic widget body.
 * Toggling [data-view-mode="widget"] hides chrome automatically in CSS so any
 * widget can be previewed or composed standalone inside multi-widget slides.
 */
export function wrapComponentChrome({
  slide,
  idx,
  titleHtml,
  isEditMode,
  edAttrs,
  widgetHtml,
  modifierClass = "",
}: WidgetShellOptions): string {
  return `
    <div class="sc-slide-shell ${modifierClass}">
      <div class="sc-chrome-head">
        <h2 class="slide-title"${edAttrs(isEditMode, idx, "title")}>${titleHtml}</h2>
        ${slide.body ? `<p class="sc-chrome-sub"${edAttrs(isEditMode, idx, "body")}>${escWidget(slide.body)}</p>` : ""}
      </div>
      <div class="sc-widget-body">${widgetHtml}</div>
      ${slide.callout ? `<div class="sc-chrome-callout"${edAttrs(isEditMode, idx, "callout")}>${escWidget(slide.callout)}</div>` : ""}
    </div>
  `;
}

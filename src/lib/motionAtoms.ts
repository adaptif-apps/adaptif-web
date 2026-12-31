import type { AcademySlide } from "./academyDb";
import { escWidget } from "./slideWidgetShell";

/**
 * Splits the last 1-2 words into italic serif accent so headlines carry
 * Adaptif's editorial typographic rhythm automatically.
 */
function formatEditorialHeading(rawTitle: string): string {
  const clean = String(rawTitle || "").trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length <= 2) return escWidget(clean);
  const tail = words.slice(-2).join(" ");
  const head = words.slice(0, -2).join(" ");
  return `${escWidget(head)} <em>${escWidget(tail)}</em>`;
}

/**
 * Motion Atom #1: Editorial Title + Description
 * Plays a crisp 1.15s build-up sequence and settles into a clean static frame
 * ready for PDF export (@media print / [data-mg-state="settled"]).
 */
export function renderMotionTitleBlockSlide(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean
): string {
  const eyebrow = slide.eyebrow || "KEY CONCEPT";
  const headingContent = isEditMode ? titleHtml : formatEditorialHeading(slide.title || "Design systems that scale");
  const desc =
    slide.body ||
    "Every motion element enters in a clear editorial sequence and settles into a crisp, export-ready frame for PDF delivery.";

  return `
    <div class="sc-slide-shell">
      <div class="sc-widget-body">
        <div class="mg-title-atom" data-mg-atom="title-block">
          <span class="mg-title-eyebrow"${edAttrs(isEditMode, idx, "eyebrow")}>
            <i class="mg-title-dot" aria-hidden="true"></i>
            ${escWidget(eyebrow)}
          </span>
          <div class="mg-title-mask">
            <h2 class="mg-title-heading"${edAttrs(isEditMode, idx, "title")}>${headingContent}</h2>
          </div>
          <div class="mg-title-rule" aria-hidden="true"></div>
          <p class="mg-title-desc"${edAttrs(isEditMode, idx, "body")}>${escWidget(desc)}</p>
        </div>
      </div>
    </div>
  `;
}

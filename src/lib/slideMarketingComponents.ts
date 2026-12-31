import type { AcademySlide } from "./academyDb";

function esc(str: unknown): string {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function splitLabelDetail(raw: string, fallback: string): { label: string; detail: string } {
  const s = String(raw || "").trim();
  const idx = s.indexOf(":");
  if (idx > 0 && idx < 38) {
    return { label: s.slice(0, idx).trim(), detail: s.slice(idx + 1).trim() };
  }
  return { label: fallback, detail: s };
}

/**
 * 1. Hook Matrix (3x4 testing matrix visual for Meta/TikTok creative production)
 */
export function renderHookMatrixSlide(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean
): string {
  const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const rows = [
    bullets[0] || "Problem Angle: Call out the exact costly mistake in frame 1.",
    bullets[1] || "Proof Angle: Lead with a concrete metric or side-by-side result.",
    bullets[2] || "Contrarian Angle: Challenge the default habit most buyers accept.",
    bullets[3] || "Demo Angle: Show the outcome in motion before explaining how.",
  ];
  const cols = ["Static", "UGC Video", "Founder"];

  return `
    <div class="mkt-slide-wrap">
      <div class="mkt-head">
        <h2 class="slide-title"${edAttrs(isEditMode, idx, "title")}>${titleHtml}</h2>
        ${slide.body ? `<p class="mkt-sub"${edAttrs(isEditMode, idx, "body")}>${esc(slide.body)}</p>` : ""}
      </div>

      <div class="mkt-matrix-card">
        <div class="mkt-matrix-row mkt-matrix-row--head">
          <span>Angle</span>
          ${cols.map((c) => `<span>${c}</span>`).join("")}
        </div>
        ${rows
          .map((r, i) => {
            const { label, detail } = splitLabelDetail(r, `Angle 0${i + 1}`);
            return `
              <div class="mkt-matrix-row">
                <div class="mkt-matrix-angle">
                  <strong>${esc(label)}</strong>
                  <small${edAttrs(isEditMode, idx, "bullet", i)}>${esc(detail)}</small>
                </div>
                ${cols
                  .map(
                    (_, cIdx) =>
                      `<div class="mkt-matrix-cell"><span>V${i + 1}.${cIdx + 1}</span></div>`
                  )
                  .join("")}
              </div>
            `;
          })
          .join("")}
      </div>

      ${slide.callout ? `<div class="mkt-callout"${edAttrs(isEditMode, idx, "callout")}>${esc(slide.callout)}</div>` : ""}
    </div>
  `;
}

/**
 * 2. Kill / Scale Decision Table (Performance marketing threshold rules)
 */
export function renderKillScaleTableSlide(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean
): string {
  const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const rules = [
    { tone: "kill", badge: "KILL", text: bullets[0] || "Thumbstop < 22% after 1,500 impressions: pause and replace hook." },
    { tone: "iterate", badge: "ITERATE", text: bullets[1] || "Thumbstop > 30% but CTR < 1.0%: keep hook, rewrite mid-body & CTA." },
    { tone: "scale", badge: "SCALE", text: bullets[2] || "CPA below target after 2x target spend: duplicate into broad scaling set." },
    { tone: "refresh", badge: "REFRESH", text: bullets[3] || "Frequency > 2.8 with rising CPM: rotate new visual angle within 48h." },
  ];

  return `
    <div class="mkt-slide-wrap">
      <div class="mkt-head">
        <h2 class="slide-title"${edAttrs(isEditMode, idx, "title")}>${titleHtml}</h2>
        ${slide.body ? `<p class="mkt-sub"${edAttrs(isEditMode, idx, "body")}>${esc(slide.body)}</p>` : ""}
      </div>

      <div class="mkt-rules-table">
        ${rules
          .map((r, i) => {
            const { label, detail } = splitLabelDetail(r.text, `Rule ${i + 1}`);
            return `
              <div class="mkt-rule-row mkt-rule-row--${r.tone}">
                <span class="mkt-status-pill mkt-status-pill--${r.tone}">${r.badge}</span>
                <strong class="mkt-rule-trigger">${esc(label)}</strong>
                <span class="mkt-rule-action"${edAttrs(isEditMode, idx, "bullet", i)}>${esc(detail)}</span>
              </div>
            `;
          })
          .join("")}
      </div>

      ${slide.callout ? `<div class="mkt-callout"${edAttrs(isEditMode, idx, "callout")}>${esc(slide.callout)}</div>` : ""}
    </div>
  `;
}

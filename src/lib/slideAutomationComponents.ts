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
 * 1. Node Flow Diagram (Trigger -> Enrich -> Guard -> Execute -> Alert)
 */
export function renderNodeFlowSlide(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean
): string {
  const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const defaultSteps = [
    "Trigger: New webhook event enters queue with idempotency key.",
    "Enrich: Fetch customer profile and validate required fields.",
    "Decision: Route high-value requests to human approval gate.",
    "Action: Execute API call and log payload to audit table.",
  ];
  const nodes = (bullets.length > 0 ? bullets : defaultSteps).slice(0, 4);

  return `
    <div class="aut-slide-wrap">
      <div class="aut-head">
        <h2 class="slide-title"${edAttrs(isEditMode, idx, "title")}>${titleHtml}</h2>
        ${slide.body ? `<p class="aut-sub"${edAttrs(isEditMode, idx, "body")}>${esc(slide.body)}</p>` : ""}
      </div>

      <div class="aut-flow-track">
        ${nodes
          .map((n, i) => {
            const { label, detail } = splitLabelDetail(n, `Step 0${i + 1}`);
            return `
              <div class="aut-node">
                <span class="aut-node-num">0${i + 1}</span>
                <strong>${esc(label)}</strong>
                <p${edAttrs(isEditMode, idx, "bullet", i)}>${esc(detail)}</p>
              </div>
              ${i < nodes.length - 1 ? `<span class="aut-arrow" aria-hidden="true">→</span>` : ""}
            `;
          })
          .join("")}
      </div>

      ${slide.callout ? `<div class="aut-callout"${edAttrs(isEditMode, idx, "callout")}>${esc(slide.callout)}</div>` : ""}
    </div>
  `;
}

/**
 * 2. Error / Retry Matrix (Reliability rules for agents & webhooks)
 */
export function renderRetryMatrixSlide(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean
): string {
  const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const rows = [
    { sev: "retry", badge: "429 / 503", text: bullets[0] || "Rate limit hit: Exponential backoff (2s, 6s, 18s) then dead-letter." },
    { sev: "pause", badge: "400 / 422", text: bullets[1] || "Invalid schema: Never auto-retry; alert owner with payload diff." },
    { sev: "fallback", badge: "TIMEOUT", text: bullets[2] || "Provider stall (>20s): Fail over to secondary model or cached draft." },
    { sev: "ok", badge: "DUPLICATE", text: bullets[3] || "Repeated webhook: Deduplicate by event ID and return HTTP 200." },
  ];

  return `
    <div class="aut-slide-wrap">
      <div class="aut-head">
        <h2 class="slide-title"${edAttrs(isEditMode, idx, "title")}>${titleHtml}</h2>
        ${slide.body ? `<p class="aut-sub"${edAttrs(isEditMode, idx, "body")}>${esc(slide.body)}</p>` : ""}
      </div>

      <div class="aut-retry-table">
        ${rows
          .map((r, i) => {
            const { label, detail } = splitLabelDetail(r.text, `Scenario ${i + 1}`);
            return `
              <div class="aut-retry-row">
                <span class="aut-sev-pill aut-sev-pill--${r.sev}">${r.badge}</span>
                <strong>${esc(label)}</strong>
                <span${edAttrs(isEditMode, idx, "bullet", i)}>${esc(detail)}</span>
              </div>
            `;
          })
          .join("")}
      </div>

      ${slide.callout ? `<div class="aut-callout"${edAttrs(isEditMode, idx, "callout")}>${esc(slide.callout)}</div>` : ""}
    </div>
  `;
}

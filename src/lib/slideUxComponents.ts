import type { AcademySlide } from "./academyDb";

function esc(str: unknown): string {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Splits a bullet string like "Header nav: 11 links compete for attention"
 * into a crisp label + explanation pair.
 */
function splitPoint(raw: string, fallbackLabel: string): { label: string; detail: string } {
  const s = String(raw || "").trim();
  const idx = s.indexOf(":");
  if (idx > 0 && idx < 38) {
    return { label: s.slice(0, idx).trim(), detail: s.slice(idx + 1).trim() };
  }
  return { label: fallbackLabel, detail: s };
}

/**
 * 1. Annotated UI Wireframe (Do vs. Don't with numbered pins)
 * Ideal for Hick's Law, Jakob's Law, visual hierarchy, and checkout audits.
 */
export function renderAnnotatedWireframeSlide(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean
): string {
  const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const half = Math.max(1, Math.ceil(bullets.length / 2));
  const dontItems = bullets.slice(0, half).slice(0, 3);
  const doItems = bullets.slice(half).slice(0, 3);

  const renderPins = (items: string[], tone: "dont" | "do", offset: number) =>
    items
      .map((item, i) => {
        const { label, detail } = splitPoint(item, tone === "dont" ? `Issue ${i + 1}` : `Fix ${i + 1}`);
        return `
          <div class="uxc-pin-note">
            <span class="uxc-pin uxc-pin--${tone}">${i + 1}</span>
            <div>
              <strong>${esc(label)}</strong>
              <span${edAttrs(isEditMode, idx, "bullet", offset + i)}>${esc(detail)}</span>
            </div>
          </div>
        `;
      })
      .join("");

  return `
    <div class="uxc-slide-wrap">
      <div class="uxc-head">
        <h2 class="slide-title"${edAttrs(isEditMode, idx, "title")}>${titleHtml}</h2>
        ${slide.body ? `<p class="uxc-sub"${edAttrs(isEditMode, idx, "body")}>${esc(slide.body)}</p>` : ""}
      </div>

      <div class="uxc-wire-grid">
        <section class="uxc-wire-card uxc-wire-card--dont">
          <div class="uxc-wire-card-head">
            <span class="uxc-badge uxc-badge--dont">DON'T · Friction</span>
            <span class="uxc-badge-meta">${dontItems.length} issues</span>
          </div>
          <div class="uxc-frame uxc-frame--dont" aria-hidden="true">
            <div class="uxc-nav-clutter">
              <span></span><span></span><span></span><span></span><span></span><span></span>
              <b class="uxc-pin uxc-pin--dont uxc-pin--abs" style="top:-6px;right:8px;">1</b>
            </div>
            <div class="uxc-body-blocks">
              <div class="uxc-block-row"><i></i><i></i><i></i></div>
              <div class="uxc-block-wide">
                <b class="uxc-pin uxc-pin--dont uxc-pin--abs" style="top:6px;left:50%;transform:translateX(-50%);">2</b>
              </div>
              <div class="uxc-cta-row">
                <i class="uxc-cta-ghost"></i><i class="uxc-cta-ghost"></i><i class="uxc-cta-ghost"></i>
                ${dontItems.length >= 3 ? `<b class="uxc-pin uxc-pin--dont uxc-pin--abs" style="bottom:-6px;right:12px;">3</b>` : ""}
              </div>
            </div>
          </div>
          <div class="uxc-pin-list">${renderPins(dontItems, "dont", 0)}</div>
        </section>

        <section class="uxc-wire-card uxc-wire-card--do">
          <div class="uxc-wire-card-head">
            <span class="uxc-badge uxc-badge--do">DO · Clear Hierarchy</span>
            <span class="uxc-badge-meta">${doItems.length} fixes</span>
          </div>
          <div class="uxc-frame uxc-frame--do" aria-hidden="true">
            <div class="uxc-nav-clean">
              <span class="uxc-logo-bar"></span>
              <div><span></span><span></span><span></span></div>
              <b class="uxc-pin uxc-pin--do uxc-pin--abs" style="top:-6px;right:8px;">1</b>
            </div>
            <div class="uxc-body-clean">
              <div class="uxc-hero-lines"><i></i><i></i></div>
              <div class="uxc-cta-primary">
                <b class="uxc-pin uxc-pin--do uxc-pin--abs" style="top:-8px;right:-8px;">2</b>
              </div>
              ${doItems.length >= 3 ? `<div class="uxc-trust-bar"><b class="uxc-pin uxc-pin--do uxc-pin--abs" style="bottom:-6px;left:18px;">3</b></div>` : ""}
            </div>
          </div>
          <div class="uxc-pin-list">${renderPins(doItems, "do", half)}</div>
        </section>
      </div>
      ${slide.callout ? `<div class="uxc-callout"${edAttrs(isEditMode, idx, "callout")}>${esc(slide.callout)}</div>` : ""}
    </div>
  `;
}

/**
 * 2. Thumb Zone / Heatmap Canvas
 * Ideal for Fitts's Law, mobile reachability, and CTA placement.
 */
export function renderThumbZoneSlide(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean
): string {
  const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const zones = [
    { key: "natural", label: "Natural Thumb Zone", desc: bullets[0] || "Place primary CTAs, bottom nav, and high-frequency actions here." },
    { key: "stretch", label: "Stretch Zone", desc: bullets[1] || "Secondary filters, tab bars, and supporting cards live comfortably here." },
    { key: "hard", label: "Hard-to-Reach Zone", desc: bullets[2] || "Reserve top corners for passive info, brand mark, or infrequent actions." },
  ];

  return `
    <div class="uxc-slide-wrap">
      <div class="uxc-thumb-grid">
        <div class="uxc-thumb-copy">
          <h2 class="slide-title"${edAttrs(isEditMode, idx, "title")}>${titleHtml}</h2>
          ${slide.body ? `<p class="uxc-sub"${edAttrs(isEditMode, idx, "body")}>${esc(slide.body)}</p>` : ""}
          <div class="uxc-zone-legend">
            ${zones
              .map(
                (z, i) => `
                  <div class="uxc-zone-item">
                    <span class="uxc-zone-dot uxc-zone-dot--${z.key}"></span>
                    <div>
                      <strong>${z.label}</strong>
                      <span${edAttrs(isEditMode, idx, "bullet", i)}>${esc(z.desc)}</span>
                    </div>
                  </div>
                `
              )
              .join("")}
          </div>
          ${slide.callout ? `<div class="uxc-callout"${edAttrs(isEditMode, idx, "callout")}>${esc(slide.callout)}</div>` : ""}
        </div>

        <div class="uxc-phone-stage" aria-hidden="true">
          <div class="uxc-phone">
            <div class="uxc-phone-notch"></div>
            <div class="uxc-phone-screen">
              <div class="uxc-heatmap-hard">
                <span>HARD</span>
              </div>
              <div class="uxc-heatmap-stretch">
                <span>STRETCH</span>
              </div>
              <div class="uxc-heatmap-natural">
                <span>NATURAL</span>
                <div class="uxc-phone-cta">Primary CTA</div>
              </div>
            </div>
            <div class="uxc-phone-home"></div>
          </div>
        </div>
      </div>
    </div>
  `;
}

/**
 * 3. Principle Card (Formula + Rule + Real UI Example)
 * Ideal for summarizing any UX law, heuristic, or cognitive bias in one glance.
 */
export function renderPrincipleCardSlide(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean
): string {
  const cleanPrefix = (raw: string) =>
    String(raw || "")
      .replace(/^(formula\/rule|formula|rule|design rule|real ui application|ui application|what to avoid|avoid)\s*:\s*/i, "")
      .trim();

  const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const formula = cleanPrefix(bullets[0] || "Decision Time = a + b · log2(n + 1)");
  const rule = cleanPrefix(bullets[1] || "Limit primary choices to the smallest set that satisfies user intent.");
  const example = cleanPrefix(bullets[2] || "Collapse 12 top-nav links into 4 grouped menus + 1 clear CTA.");
  const avoid = cleanPrefix(bullets[3] || "Avoid exposing every feature or secondary link at equal visual weight.");

  return `
    <div class="uxc-slide-wrap">
      <div class="uxc-principle-card">
        <div class="uxc-principle-top">
          <div>
            <h2 class="slide-title uxc-principle-title"${edAttrs(isEditMode, idx, "title")}>${titleHtml}</h2>
            ${slide.body ? `<p class="uxc-sub"${edAttrs(isEditMode, idx, "body")}>${esc(slide.body)}</p>` : ""}
          </div>
          <div class="uxc-formula-box">
            <span class="uxc-formula-label">RULE / FORMULA</span>
            <code${edAttrs(isEditMode, idx, "bullet", 0)}>${esc(formula)}</code>
          </div>
        </div>

        <div class="uxc-principle-cols">
          <div class="uxc-pcol uxc-pcol--rule">
            <span class="uxc-pcol-kicker">01 · Design Rule</span>
            <p${edAttrs(isEditMode, idx, "bullet", 1)}>${esc(rule)}</p>
          </div>
          <div class="uxc-pcol uxc-pcol--example">
            <span class="uxc-pcol-kicker">02 · UI Application</span>
            <p${edAttrs(isEditMode, idx, "bullet", 2)}>${esc(example)}</p>
          </div>
          <div class="uxc-pcol uxc-pcol--avoid">
            <span class="uxc-pcol-kicker">03 · What to Avoid</span>
            <p${edAttrs(isEditMode, idx, "bullet", 3)}>${esc(avoid)}</p>
          </div>
        </div>

        ${slide.callout ? `<div class="uxc-callout"${edAttrs(isEditMode, idx, "callout")}>${esc(slide.callout)}</div>` : ""}
      </div>
    </div>
  `;
}

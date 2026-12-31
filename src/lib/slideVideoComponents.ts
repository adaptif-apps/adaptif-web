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
 * 1. Storyboard Timeline (Shot-by-shot camera, visual & audio beats)
 */
export function renderStoryboardTimelineSlide(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean
): string {
  const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const defaultShots = [
    "00s - 03s Hook: Tight push-in on problem moment with bold caption.",
    "03s - 07s Agitate: Quick handheld B-roll cuts matching spoken pain point.",
    "07s - 12s Reveal: Slow orbit shot showcasing hero product in motion.",
    "12s - 15s CTA: Clean locked frame with single offer line & voiceover.",
  ];
  const shots = (bullets.length > 0 ? bullets : defaultShots).slice(0, 4);

  return `
    <div class="vid-slide-wrap">
      <div class="vid-head">
        <h2 class="slide-title"${edAttrs(isEditMode, idx, "title")}>${titleHtml}</h2>
        ${slide.body ? `<p class="vid-sub"${edAttrs(isEditMode, idx, "body")}>${esc(slide.body)}</p>` : ""}
      </div>

      <div class="vid-storyboard-grid">
        ${shots
          .map((sh, i) => {
            const { label, detail } = splitLabelDetail(sh, `Shot 0${i + 1}`);
            return `
              <article class="vid-shot-card">
                <div class="vid-shot-frame" aria-hidden="true">
                  <span class="vid-shot-time">${esc(label.split(" ")[0] || `0${i + 1}`)}</span>
                  <div class="vid-play-dot"></div>
                </div>
                <div class="vid-shot-body">
                  <strong>${esc(label)}</strong>
                  <p${edAttrs(isEditMode, idx, "bullet", i)}>${esc(detail)}</p>
                </div>
              </article>
            `;
          })
          .join("")}
      </div>

      ${slide.callout ? `<div class="vid-callout"${edAttrs(isEditMode, idx, "callout")}>${esc(slide.callout)}</div>` : ""}
    </div>
  `;
}

/**
 * 2. Cut Pacing Guide (Visual timeline track showing rhythm, cuts, camera, and audio)
 */
export function renderCutPacingGuideSlide(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean
): string {
  const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const rules = [
    { key: "video", label: "VISUAL CUTS", text: bullets[0] || "2.0s max per cut: Change framing before retention drops." },
    { key: "camera", label: "CAMERA MOVE", text: bullets[1] || "Slow dolly (0.3x): Keep subject locked while background glides." },
    { key: "audio", label: "AUDIO / SFX", text: bullets[2] || "Hit riser at 02.5s: Sync whoosh & caption pop on every cut." },
    { key: "caption", label: "TEXT OVERLAY", text: bullets[3] || "3-5 words max: High-contrast center-safe zone for 9:16 feeds." },
  ];

  return `
    <div class="vid-slide-wrap">
      <div class="vid-head">
        <h2 class="slide-title"${edAttrs(isEditMode, idx, "title")}>${titleHtml}</h2>
        ${slide.body ? `<p class="vid-sub"${edAttrs(isEditMode, idx, "body")}>${esc(slide.body)}</p>` : ""}
      </div>

      <div class="vid-ruler" aria-hidden="true">
        <span>00s</span><span>03s</span><span>06s</span><span>09s</span><span>12s</span><span>15s</span>
      </div>

      <div class="vid-tracks">
        ${rules
          .map((r, i) => {
            const { label, detail } = splitLabelDetail(r.text, `Track ${i + 1}`);
            return `
              <div class="vid-track-row">
                <span class="vid-track-tag vid-track-tag--${r.key}">${r.label}</span>
                <div class="vid-track-bar vid-track-bar--${r.key}">
                  <strong>${esc(label)}</strong>
                  <span${edAttrs(isEditMode, idx, "bullet", i)}>${esc(detail)}</span>
                </div>
              </div>
            `;
          })
          .join("")}
      </div>

      ${slide.callout ? `<div class="vid-callout"${edAttrs(isEditMode, idx, "callout")}>${esc(slide.callout)}</div>` : ""}
    </div>
  `;
}

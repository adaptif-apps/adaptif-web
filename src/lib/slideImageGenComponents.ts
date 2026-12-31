import type { AcademySlide } from "./academyDb";
import { escWidget, splitWidgetPair, wrapComponentChrome } from "./slideWidgetShell";

const IMG_NODE_PREVIEWS = [
  "/images/node-graphs/img-ref.jpg",
  "/images/node-graphs/img-ref.jpg",
  "/images/node-graphs/img-sampler.jpg",
  "/images/node-graphs/img-hero.jpg",
];

const VID_NODE_PREVIEWS = [
  { src: "/images/node-graphs/img-ref.jpg", dur: "00:03" },
  { src: "/images/node-graphs/img-sampler.jpg", dur: "00:06" },
  { src: "/images/node-graphs/img-macro.jpg", dur: "00:12" },
  { src: "/images/node-graphs/img-hero.jpg", dur: "00:15" },
];

const PLAY_SVG = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l10-6.5L8 5.5z"/></svg>`;

function renderLinearMediaNodeGraph(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean,
  mode: "image" | "video"
): string {
  const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const defaults =
    mode === "video"
      ? [
          "Keyframes: Lock hero bottle & warm rim lighting.",
          "Motion Prompt: Slow 0.3x orbit push-in, mist drift.",
          "Frame Gen: 24 fps · Optical flow smoothing.",
          "Final Cut: Color grade & 4K export ready.",
        ]
      : [
          "Prompt: Editorial glass bottle, warm rim light, 85mm.",
          "Style Ref: Match studio palette & soft shadow ratio.",
          "Sampler: CFG 5.5 · 24 steps · Euler A.",
          "Upscale 4K: Creativity 0.35 · Texture guard ON.",
        ];
  const nodes = (bullets.length > 0 ? bullets : defaults).slice(0, 4);
  const metaTags = mode === "video" ? ["KEYFRAME", "MOTION", "INTERP", "EXPORT"] : ["TEXT", "REF", "LATENT", "OUTPUT"];

  const widgetHtml = `
    <div class="ig-node-canvas">
      <div class="ig-node-grid-bg" aria-hidden="true"></div>
      <div class="ig-node-flow ig-node-flow--visual">
        ${nodes
          .map((n, i) => {
            const { label, detail } = splitWidgetPair(n, `Node 0${i + 1}`);
            const customImages = Array.isArray(slide.images) ? slide.images.filter(Boolean) : [];
            const isPromptNode = mode === "image" && i === 0;
            const mediaSrc =
              customImages.length > 0
                ? customImages[i % customImages.length]
                : mode === "video"
                  ? VID_NODE_PREVIEWS[i]?.src
                  : IMG_NODE_PREVIEWS[i];
            const dur = mode === "video" ? VID_NODE_PREVIEWS[i]?.dur || "00:03" : "";
            return `
              <div class="ig-node-card ig-node-card--visual ig-node-card--${i}">
                <div class="ig-node-media${mode === "video" ? " is-video" : ""}${isPromptNode ? " is-prompt-preview" : ""}">
                  ${
                    isPromptNode
                      ? `<div class="ig-prompt-tile">
                          <span class="ig-prompt-kicker">PROMPT</span>
                          <span>"Editorial glass bottle, warm rim light, 85mm"</span>
                        </div>`
                      : `<img src="${mediaSrc}" alt="${escWidget(label)}" loading="lazy" />
                         ${
                           mode === "video"
                             ? `<span class="ig-video-play">${PLAY_SVG}</span>
                                <span class="ig-video-dur">${dur}</span>`
                             : ""
                         }`
                  }
                </div>
                <div class="ig-node-body">
                  <div class="ig-node-head">
                    <span class="ig-node-tag">${metaTags[i] || "NODE"}</span>
                  </div>
                  <strong>${escWidget(label)}</strong>
                  <p${edAttrs(isEditMode, idx, "bullet", i)}>${escWidget(detail)}</p>
                </div>
                <span class="ig-node-port ig-node-port--in" aria-hidden="true"></span>
                <span class="ig-node-port ig-node-port--out" aria-hidden="true"></span>
              </div>
              ${
                i < nodes.length - 1
                  ? `<div class="ig-wire ig-wire--visual" aria-hidden="true">
                      <svg viewBox="0 0 42 18" class="ig-wire-svg">
                        <path d="M0,9 C14,9 28,9 42,9" class="ig-wire-path" />
                        <circle r="3" class="ig-wire-pulse">
                          <animateMotion dur="1.8s" begin="${(i * 0.45).toFixed(2)}s" repeatCount="indefinite" path="M0,9 C14,9 28,9 42,9" />
                        </circle>
                      </svg>
                    </div>`
                  : ""
              }
            `;
          })
          .join("")}
      </div>
    </div>
  `;

  return wrapComponentChrome({ slide, idx, titleHtml, isEditMode, edAttrs, widgetHtml, modifierClass: "ig-shell" });
}

/**
 * 1. Image Generation Node Graph (Magnific / Higgsfield / ComfyUI style)
 */
export function renderImageNodeGraphSlide(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean
): string {
  return renderLinearMediaNodeGraph(slide, idx, edAttrs, titleHtml, isEditMode, "image");
}

/**
 * 1b. Video Generation Node Graph (Linear clip pipeline)
 */
export function renderVideoNodeGraphSlide(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean
): string {
  return renderLinearMediaNodeGraph(slide, idx, edAttrs, titleHtml, isEditMode, "video");
}

/**
 * 2. Live Image Render / Denoise Progress Preview (Subtle animated scan)
 */
export function renderImageProgressSlide(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean
): string {
  const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const res = splitWidgetPair(bullets[0] || "Resolution: 2048 × 2560 px (4:5)", "Resolution");
  const steps = splitWidgetPair(bullets[1] || "Sampler: Step 18 / 24 · 75% denoised", "Sampler");
  const seed = splitWidgetPair(bullets[2] || "Seed: 4829104 · Locked", "Seed");
  const guidance = splitWidgetPair(bullets[3] || "Prompt Lock: CFG 5.5 · High fidelity", "Prompt Lock");

  const widgetHtml = `
    <div class="ig-render-wrap">
      <div class="ig-render-frame">
        <div class="ig-render-art" data-ig-shader="gemini-loop" aria-hidden="true">
          <div class="ig-gemini-orb ig-gemini-orb--a"></div>
          <div class="ig-gemini-orb ig-gemini-orb--b"></div>
          <div class="ig-gemini-orb ig-gemini-orb--c"></div>
          <div class="ig-gemini-shimmer"></div>
          <canvas class="ig-three-canvas"></canvas>
          <div class="ig-scan-bar"></div>
        </div>
        <div class="ig-render-hud">
          <span class="ig-live-pill"><i class="ig-live-dot"></i>Rendering</span>
        </div>
      </div>

      <div class="ig-render-meta">
        ${[res, steps, seed, guidance]
          .map(
            (m, i) => `
              <div class="ig-meta-row">
                <span class="ig-meta-key">${escWidget(m.label)}</span>
                <strong${edAttrs(isEditMode, idx, "bullet", i)}>${escWidget(m.detail)}</strong>
              </div>
            `
          )
          .join("")}
      </div>
    </div>
  `;

  return wrapComponentChrome({ slide, idx, titleHtml, isEditMode, edAttrs, widgetHtml, modifierClass: "ig-shell" });
}

/**
 * 3. AI Model Selector UI (Compare image models by speed, fidelity, cost)
 */
export function renderAiModelSelectorSlide(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean
): string {
  const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const models = [
    { raw: bullets[0] || "Flux 1.1 Pro: Best typography & clean product reflections", tag: "PRO", speed: "Fast", cost: "$$", active: true },
    { raw: bullets[1] || "Midjourney v7: Strongest editorial mood & film lighting", tag: "ART", speed: "Med", cost: "$$", active: false },
    { raw: bullets[2] || "Nano Banana: Instant concept iteration & batch edits", tag: "FAST", speed: "Ultra", cost: "$", active: false },
    { raw: bullets[3] || "Recraft v3: Crisp vector icons & brand-safe palettes", tag: "VEC", speed: "Fast", cost: "$", active: false },
  ];

  const widgetHtml = `
    <div class="ig-model-panel">
      <div class="ig-model-head">
        <span class="ig-model-eyebrow">Active Model Selector</span>
        <span class="ig-model-chip">Image · v2</span>
      </div>
      <div class="ig-model-list">
        ${models
          .map((m, i) => {
            const { label, detail } = splitWidgetPair(m.raw, `Model ${i + 1}`);
            return `
              <div class="ig-model-row${m.active ? " is-selected" : ""}">
                <span class="ig-radio" aria-hidden="true"></span>
                <div class="ig-model-copy">
                  <div class="ig-model-title-row">
                    <strong>${escWidget(label)}</strong>
                    <span class="ig-model-tag">${m.tag}</span>
                  </div>
                  <p${edAttrs(isEditMode, idx, "bullet", i)}>${escWidget(detail)}</p>
                </div>
                <div class="ig-model-stats">
                  <span>${m.speed}</span>
                  <span>${m.cost}</span>
                </div>
              </div>
            `;
          })
          .join("")}
      </div>
    </div>
  `;

  return wrapComponentChrome({ slide, idx, titleHtml, isEditMode, edAttrs, widgetHtml, modifierClass: "ig-shell" });
}

/**
 * 4. Aspect Ratio & Safe-Zone Framing Guide (1:1, 4:5, 9:16, 16:9)
 */
export function renderAspectRatioGuideSlide(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean
): string {
  const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const specs = [
    { ratio: "1:1", cls: "is-sq", px: "1080 × 1080", raw: bullets[0] || "Feed Square: Carousels & catalog cards." },
    { ratio: "4:5", cls: "is-port", px: "1080 × 1350", raw: bullets[1] || "Social Portrait: Highest Meta feed height." },
    { ratio: "9:16", cls: "is-vert", px: "1080 × 1920", raw: bullets[2] || "Reels / Story: Keep copy inside center 70%." },
    { ratio: "16:9", cls: "is-wide", px: "1920 × 1080", raw: bullets[3] || "Hero / Deck: Landing pages & widescreens." },
  ];

  const widgetHtml = `
    <div class="ig-ratio-grid">
      ${specs
        .map((s, i) => {
          const { label, detail } = splitWidgetPair(s.raw, s.ratio);
          return `
            <div class="ig-ratio-card">
              <div class="ig-ratio-stage">
                <div class="ig-ratio-box ${s.cls}">
                  <span class="ig-ratio-safe" aria-hidden="true"></span>
                  <strong>${s.ratio}</strong>
                </div>
              </div>
              <div class="ig-ratio-info">
                <span class="ig-ratio-px">${s.px}</span>
                <strong>${escWidget(label)}</strong>
                <p${edAttrs(isEditMode, idx, "bullet", i)}>${escWidget(detail)}</p>
              </div>
            </div>
          `;
        })
        .join("")}
    </div>
  `;

  return wrapComponentChrome({ slide, idx, titleHtml, isEditMode, edAttrs, widgetHtml, modifierClass: "ig-shell" });
}

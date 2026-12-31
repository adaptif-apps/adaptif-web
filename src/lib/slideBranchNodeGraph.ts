import type { AcademySlide } from "./academyDb";
import { escWidget, splitWidgetPair, wrapComponentChrome } from "./slideWidgetShell";

const PLAY_SVG = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l10-6.5L8 5.5z"/></svg>`;

function renderBranchMediaThumb(src: string, alt: string, mode: "image" | "video", dur?: string): string {
  return `
    <div class="bng-media${mode === "video" ? " is-video" : ""}">
      <img src="${src}" alt="${escWidget(alt)}" loading="lazy" />
      ${
        mode === "video"
          ? `<span class="bng-play">${PLAY_SVG}</span>${dur ? `<span class="bng-dur">${dur}</span>` : ""}`
          : ""
      }
    </div>
  `;
}

function renderBranchTree(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean,
  mode: "image" | "video"
): string {
  const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const root = splitWidgetPair(
    bullets[0] || (mode === "video" ? "Master Shot: Base hero plate & scene mood" : "Concept: Core campaign prompt & brief"),
    mode === "video" ? "Master" : "Root"
  );
  const b1 = splitWidgetPair(
    bullets[1] || (mode === "video" ? "Track A: Slow dolly & atmospheric haze" : "Branch A: Visual direction & lighting"),
    mode === "video" ? "Track A" : "Branch A"
  );
  const b2 = splitWidgetPair(
    bullets[2] || (mode === "video" ? "Track B: Fast handheld hook & cuts" : "Branch B: Copy angles & composition"),
    mode === "video" ? "Track B" : "Branch B"
  );
  const l1 = splitWidgetPair(bullets[3] || (mode === "video" ? "Cut 01: Wide reveal 16:9" : "Out 01: Hero editorial wide frame"), mode === "video" ? "00:05" : "Out 01");
  const l2 = splitWidgetPair(bullets[4] || (mode === "video" ? "Cut 02: Macro liquid glide" : "Out 02: Tight macro texture detail"), mode === "video" ? "00:08" : "Out 02");
  const l3 = splitWidgetPair(bullets[5] || (mode === "video" ? "Cut 03: Hook tease 9:16" : "Out 03: Pain-led hook variant"), mode === "video" ? "00:03" : "Out 03");
  const l4 = splitWidgetPair(bullets[6] || (mode === "video" ? "Cut 04: End-frame CTA lock" : "Out 04: Proof-led metric variant"), mode === "video" ? "00:04" : "Out 04");

  const customImgs = Array.isArray(slide.images) ? slide.images.filter(Boolean) : [];
  const pickImg = (fallback: string, slotIdx: number) =>
    customImgs.length > 0 ? customImgs[slotIdx % customImgs.length] : fallback;

  const widgetHtml = `
    <div class="bng-canvas">
      <div class="bng-grid">
        <!-- Column 1: Root (1) -->
        <div class="bng-col bng-col--root">
          <div class="bng-node bng-node--root">
            ${renderBranchMediaThumb(pickImg("/images/node-graphs/img-ref.jpg", 0), root.label, mode, "00:15")}
            <div class="bng-body">
              <span class="bng-tag">${escWidget(root.label)}</span>
              <strong${edAttrs(isEditMode, idx, "bullet", 0)}>${escWidget(root.detail)}</strong>
            </div>
          </div>
        </div>

        <!-- Connector 1 -> 2 -->
        <div class="bng-conn bng-conn--1to2" aria-hidden="true">
          <svg viewBox="0 0 60 220" preserveAspectRatio="none" class="bng-svg">
            <path d="M 0 110 C 30 110, 30 55, 60 55" class="bng-path" />
            <path d="M 0 110 C 30 110, 30 165, 60 165" class="bng-path" />
          </svg>
        </div>

        <!-- Column 2: Branches (2) -->
        <div class="bng-col bng-col--mid">
          <div class="bng-node bng-node--mid">
            ${renderBranchMediaThumb(pickImg("/images/node-graphs/img-sampler.jpg", 1), b1.label, mode, "00:08")}
            <div class="bng-body">
              <span class="bng-tag">${escWidget(b1.label)}</span>
              <strong${edAttrs(isEditMode, idx, "bullet", 1)}>${escWidget(b1.detail)}</strong>
            </div>
          </div>
          <div class="bng-node bng-node--mid">
            ${renderBranchMediaThumb(pickImg("/images/node-graphs/img-hero.jpg", 2), b2.label, mode, "00:07")}
            <div class="bng-body">
              <span class="bng-tag">${escWidget(b2.label)}</span>
              <strong${edAttrs(isEditMode, idx, "bullet", 2)}>${escWidget(b2.detail)}</strong>
            </div>
          </div>
        </div>

        <!-- Connector 2 -> 4 -->
        <div class="bng-conn bng-conn--2to4" aria-hidden="true">
          <svg viewBox="0 0 60 260" preserveAspectRatio="none" class="bng-svg">
            <path d="M 0 65 C 30 65, 30 28, 60 28" class="bng-path" />
            <path d="M 0 65 C 30 65, 30 100, 60 100" class="bng-path" />
            <path d="M 0 195 C 30 195, 30 160, 60 160" class="bng-path" />
            <path d="M 0 195 C 30 195, 30 232, 60 232" class="bng-path" />
          </svg>
        </div>

        <!-- Column 3: Outputs (4) -->
        <div class="bng-col bng-col--leaves">
          <div class="bng-node bng-node--leaf">
            ${renderBranchMediaThumb(pickImg("/images/node-graphs/img-hero.jpg", 2), l1.label, mode, "00:05")}
            <div class="bng-leaf-copy">
              <span class="bng-tag">${escWidget(l1.label)}</span>
              <strong${edAttrs(isEditMode, idx, "bullet", 3)}>${escWidget(l1.detail)}</strong>
            </div>
          </div>
          <div class="bng-node bng-node--leaf">
            ${renderBranchMediaThumb(pickImg("/images/node-graphs/img-macro.jpg", 3), l2.label, mode, "00:08")}
            <div class="bng-leaf-copy">
              <span class="bng-tag">${escWidget(l2.label)}</span>
              <strong${edAttrs(isEditMode, idx, "bullet", 4)}>${escWidget(l2.detail)}</strong>
            </div>
          </div>
          <div class="bng-node bng-node--leaf">
            ${renderBranchMediaThumb(pickImg("/images/node-graphs/img-sampler.jpg", 1), l3.label, mode, "00:03")}
            <div class="bng-leaf-copy">
              <span class="bng-tag">${escWidget(l3.label)}</span>
              <strong${edAttrs(isEditMode, idx, "bullet", 5)}>${escWidget(l3.detail)}</strong>
            </div>
          </div>
          <div class="bng-node bng-node--leaf">
            ${renderBranchMediaThumb(pickImg("/images/node-graphs/img-ref.jpg", 0), l4.label, mode, "00:04")}
            <div class="bng-leaf-copy">
              <span class="bng-tag">${escWidget(l4.label)}</span>
              <strong${edAttrs(isEditMode, idx, "bullet", 6)}>${escWidget(l4.detail)}</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  return wrapComponentChrome({ slide, idx, titleHtml, isEditMode, edAttrs, widgetHtml, modifierClass: "bng-shell" });
}

export function renderBranchNodeGraphSlide(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean
): string {
  return renderBranchTree(slide, idx, edAttrs, titleHtml, isEditMode, "image");
}

export function renderVideoBranchNodeGraphSlide(
  slide: AcademySlide,
  idx: number,
  edAttrs: (isEdit: boolean, i: number, field: string, bIdx?: number) => string,
  titleHtml: string,
  isEditMode: boolean
): string {
  return renderBranchTree(slide, idx, edAttrs, titleHtml, isEditMode, "video");
}

import { escapeHtml } from "../academy/fileParser";

export interface HubPieceDef {
  key: "course-landing" | "slides" | "guide" | "blog" | "launch-kit";
  stepKey: "course" | "guide" | "blog" | "launch-kit";
  title: string;
  kicker: string;
  statusLabel: string;
  dotClass: string;
  previewTitle: string;
  coverImage?: string;
  previewMode?: "live-hero" | "cover";
  version?: string;
  openHref?: string;
  editHref?: string;
  openModalId?: string;
  badgeText?: string;
  qualityScore?: number | null;
  qualityCourseId?: string;
  exists: boolean;
}

export function renderCampaignGalleryCardHtml(
  cmp: any,
  packName: string,
  pieceCount: number,
  accentColor = "#48c8ff"
): string {
  const dotClass =
    cmp.status === "active"
      ? "adaptif-status-dot--verified"
      : cmp.status === "archived"
        ? "adaptif-status-dot--pending"
        : "adaptif-status-dot--inferred";
  const statusLabel = cmp.status === "active" ? "Live" : cmp.status === "archived" ? "Archived" : "Draft";

  let thumb: string;
  if (cmp.previewPath) {
    const snapUrl = `/api/campaigns/preview-snapshot?path=${encodeURIComponent(cmp.previewPath)}&v=${encodeURIComponent(cmp.previewVersion || "1")}`;
    const fallbackAttr = cmp.coverImage
      ? ` onerror="this.onerror=null;this.src='${escapeHtml(cmp.coverImage)}'"`
      : "";
    thumb = `<img src="${snapUrl}" alt="${escapeHtml(cmp.title)}" loading="eager" decoding="async"${fallbackAttr} />`;
  } else if (cmp.coverImage) {
    thumb = `<img src="${escapeHtml(cmp.coverImage)}" alt="${escapeHtml(cmp.title)}" />`;
  } else {
    thumb = `<span class="cmp-gallery-thumb-label">${escapeHtml(packName)}</span>`;
  }

  return `
    <div class="cmp-gallery-card" data-cmp-open="${escapeHtml(cmp.id)}" role="button" tabindex="0" style="--cmp-pack-accent:${escapeHtml(accentColor)};">
      <div class="cmp-gallery-thumb">
        ${thumb}
        <button type="button" class="cms-btn cms-btn--danger cmp-gallery-del-btn" data-cmp-delete="${escapeHtml(cmp.id)}" aria-label="Delete ${escapeHtml(cmp.title)}" title="Delete campaign">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 6h18" />
            <path d="M8 6V4h8v2" />
            <path d="M19 6l-1 14H6L5 6" />
          </svg>
        </button>
      </div>
      <div class="cmp-gallery-body">
        <div class="cmp-gallery-card-top">
          <h3 class="cmp-gallery-card-title">${escapeHtml(cmp.title)}</h3>
          <span class="cmp-meta-pill"><span class="adaptif-status-dot ${dotClass}"></span>${statusLabel}</span>
        </div>
        <div class="cmp-gallery-card-meta">
          <span class="cmp-pack-dot" aria-hidden="true"></span>
          <span>${escapeHtml(packName)}</span>
          <span aria-hidden="true">·</span>
          <span>${pieceCount} ${pieceCount === 1 ? "piece" : "pieces"}</span>
        </div>
      </div>
    </div>
  `;
}

export function renderCampaignPieceCardHtml(piece: HubPieceDef): string {
  let thumbInner: string;
  if (piece.previewMode === "live-hero" && piece.exists && piece.openHref) {
    const snapUrl = `/api/campaigns/preview-snapshot?path=${encodeURIComponent(piece.openHref.split("?")[0])}&v=${encodeURIComponent(piece.version || "1")}`;
    const fallbackAttr = piece.coverImage
      ? ` onerror="this.onerror=null;this.src='${escapeHtml(piece.coverImage)}'"`
      : "";
    thumbInner = `<img class="cmp-piece-thumb-snap" src="${snapUrl}" alt="${escapeHtml(piece.title)} preview" loading="eager" decoding="async"${fallbackAttr} />`;
  } else if (piece.coverImage) {
    thumbInner = `<img src="${escapeHtml(piece.coverImage)}" alt="${escapeHtml(piece.title)}" />`;
  } else {
    thumbInner = `<div class="cmp-piece-thumb-fallback">
         <span class="cmp-piece-thumb-kicker">${escapeHtml(piece.kicker)}</span>
         <span class="cmp-piece-thumb-title">${escapeHtml(piece.previewTitle)}</span>
       </div>`;
  }

  const thumbTag = piece.exists && piece.openHref
    ? `<a class="cmp-piece-thumb" href="${escapeHtml(piece.openHref)}" target="_blank" rel="noopener noreferrer">${thumbInner}</a>`
    : `<div class="cmp-piece-thumb">${thumbInner}</div>`;

  const qaPill =
    typeof piece.qualityScore === "number" && piece.qualityCourseId
      ? `<button type="button" class="cmp-piece-lang-pill" data-quality-modal="${escapeHtml(piece.qualityCourseId)}" title="Inspect quality audit" style="cursor:pointer;border:none;">Q ${piece.qualityScore}</button>`
      : "";

  const statusHtml = piece.badgeText
    ? `<span class="cmp-piece-lang-pill">${escapeHtml(piece.badgeText)}</span><span class="cmp-piece-status"><span class="adaptif-status-dot ${piece.dotClass}"></span>${escapeHtml(piece.statusLabel)}</span>${qaPill}`
    : `<span class="cmp-piece-status"><span class="adaptif-status-dot ${piece.dotClass}"></span>${escapeHtml(piece.statusLabel)}</span>${qaPill}`;

  const regenBtn = `<button type="button" class="cms-btn cmp-piece-btn" data-regen-step="${piece.stepKey}" title="Regenerate this piece" aria-label="Regenerate ${escapeHtml(piece.title)}" style="width:30px;padding:0;">
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M16 16h5v5" />
    </svg>
  </button>`;

  const actionsHtml = piece.exists
    ? piece.openModalId
      ? `${regenBtn}<button type="button" class="cms-btn cms-btn--save cmp-piece-btn" data-open-piece-modal="${escapeHtml(piece.openModalId)}">Open Kit</button>`
      : `
        ${regenBtn}
        <a class="cms-btn cmp-piece-btn" href="${escapeHtml(piece.openHref || "#")}" target="_blank" rel="noopener noreferrer">Open ↗</a>
        <a class="cms-btn cms-btn--save cmp-piece-btn" href="${escapeHtml(piece.editHref || "#")}" target="_blank" rel="noopener noreferrer">Edit</a>
      `
    : `<button type="button" class="cms-btn cms-btn--save cmp-piece-btn" data-regen-step="${piece.stepKey}">Generate</button>`;

  return `
    <article class="cmp-piece-card" data-piece-key="${piece.key}">
      ${thumbTag}
      <div class="cmp-piece-body">
        <h3 class="cmp-piece-name">${escapeHtml(piece.title)}</h3>
        <div class="cmp-piece-foot">
          <div style="display:inline-flex;align-items:center;gap:8px;min-width:0;">${statusHtml}</div>
          <div class="cmp-piece-btns">${actionsHtml}</div>
        </div>
      </div>
    </article>
  `;
}

export function renderAddPieceCardHtml(): string {
  return `
    <button type="button" class="cmp-add-piece-card" id="btn-cmp-add-piece">
      <span class="cmp-add-piece-ico" aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <path d="M12 5v14" />
          <path d="M5 12h14" />
        </svg>
      </span>
      <strong>Add Piece</strong>
      <span>Course, Guide, Blog or Launch Kit</span>
    </button>
  `;
}

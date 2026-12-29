import { escapeHtml } from "../academy/fileParser";

export interface HubPieceDef {
  key: "course-landing" | "slides" | "guide" | "blog";
  stepKey: "course" | "guide" | "blog";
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
  badgeText?: string;
  exists: boolean;
}

export function renderCampaignGalleryCardHtml(cmp: any, packName: string, pieceCount: number): string {
  const dotClass =
    cmp.status === "active"
      ? "adaptif-status-dot--verified"
      : cmp.status === "archived"
        ? "adaptif-status-dot--pending"
        : "adaptif-status-dot--inferred";
  const statusLabel = cmp.status === "active" ? "Live" : cmp.status === "archived" ? "Archived" : "Draft";
  const thumb = cmp.coverImage
    ? `<img src="${escapeHtml(cmp.coverImage)}" alt="${escapeHtml(cmp.title)}" />`
    : `<span class="cmp-gallery-thumb-label">${escapeHtml(packName)}</span>`;

  return `
    <button type="button" class="cmp-gallery-card" data-cmp-open="${escapeHtml(cmp.id)}">
      <div class="cmp-gallery-thumb">${thumb}</div>
      <div class="cmp-gallery-body">
        <div class="cmp-gallery-card-top">
          <h3 class="cmp-gallery-card-title">${escapeHtml(cmp.title)}</h3>
          <span class="cmp-meta-pill"><span class="adaptif-status-dot ${dotClass}"></span>${statusLabel}</span>
        </div>
        <div class="cmp-gallery-card-meta">
          <span>${escapeHtml(packName)}</span>
          <span aria-hidden="true">·</span>
          <span>${pieceCount} ${pieceCount === 1 ? "piece" : "pieces"}</span>
        </div>
      </div>
    </button>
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

  const statusHtml = piece.badgeText
    ? `<span class="cmp-piece-lang-pill">${escapeHtml(piece.badgeText)}</span><span class="cmp-piece-status">${escapeHtml(piece.statusLabel)}</span>`
    : `<span class="cmp-piece-status"><span class="adaptif-status-dot ${piece.dotClass}"></span>${escapeHtml(piece.statusLabel)}</span>`;

  const actionsHtml = piece.exists
    ? `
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
      <span>Course, Guide, or Blog</span>
    </button>
  `;
}

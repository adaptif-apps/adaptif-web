import { escapeHtml } from "./fileParser";

export type AcademyStatusFilter = "all" | "published" | "draft";

export function hasSpanishTranslation(item: any): boolean {
  return Array.isArray(item?.landingData?.slidesEs) && item.landingData.slidesEs.length > 0;
}

export interface SidebarListParams {
  items: any[];
  activeKind: "course" | "guide";
  selectedId: string | null;
  query: string;
  statusFilter: AcademyStatusFilter;
  esOnly: boolean;
}

export function renderAcademySidebarHtml(params: SidebarListParams): {
  html: string;
  hasAnyEs: boolean;
  count: number;
} {
  const { items, activeKind, selectedId, query, statusFilter, esOnly } = params;
  const q = query.trim().toLowerCase();
  const pool = items.filter((i) => i.kind === activeKind);
  const hasAnyEs = pool.some(hasSpanishTranslation);

  const filtered = pool.filter((it) => {
    const matchesQuery =
      !q || (it.title || "").toLowerCase().includes(q) || (it.category || "").toLowerCase().includes(q);
    const matchesStatus =
      statusFilter === "all"
        ? true
        : statusFilter === "published"
          ? it.status === "published"
          : it.status !== "published";
    const matchesEs = !esOnly || hasSpanishTranslation(it);
    return matchesQuery && matchesStatus && matchesEs;
  });

  if (filtered.length === 0) {
    const isFiltered = Boolean(q) || statusFilter !== "all" || esOnly;
    return {
      html: `<div class="nav-acd-empty">${isFiltered ? `No matching ${activeKind}s` : `No ${activeKind}s yet`}</div>`,
      hasAnyEs,
      count: 0
    };
  }

  const html = filtered
    .map((it) => {
      const isActive = it.id === selectedId;
      const dotClass =
        it.status === "published"
          ? "adaptif-status-dot--verified"
          : it.status === "scheduled"
            ? "adaptif-status-dot--inferred"
            : "adaptif-status-dot--pending";
      const statusText =
        it.status === "published" ? "Published" : it.status === "scheduled" ? "Scheduled" : "Draft";
      const slidesCount = Array.isArray(it.slides) ? it.slides.length : 0;
      const hasEs = hasSpanishTranslation(it);
      return `
        <button type="button" class="adaptif-sidebar-item acd-list-item ${isActive ? "is-active" : ""}" data-acd-item-id="${it.id}" title="${escapeHtml(it.title)}">
          <span class="acd-li-title">${escapeHtml(it.title)}</span>
          <span class="acd-li-meta">
            <span style="display:inline-flex;align-items:center;gap:5px;"><span class="adaptif-status-dot ${dotClass}"></span>${statusText}${hasEs ? `<span class="acd-es-badge" title="Spanish translation available">ES</span>` : ""}</span>
            <span>${slidesCount} ${slidesCount === 1 ? "slide" : "slides"}</span>
          </span>
        </button>
      `;
    })
    .join("");

  return { html, hasAnyEs, count: filtered.length };
}

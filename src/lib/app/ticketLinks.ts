export interface TicketLinkItem {
  label: string;
  url: string;
}

export function normalizeTicketLinks(raw: unknown): TicketLinkItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item: any) => {
      const label = String(item?.label || "").trim();
      const url = String(item?.url || "").trim();
      if (!label || !url) return null;
      return { label, url };
    })
    .filter((x): x is TicketLinkItem => Boolean(x));
}

export function getTicketLinkIconSvg(label: string): string {
  const key = label.toLowerCase();
  if (key.includes("chat") || key.includes("slack") || key.includes("discord")) {
    return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;
  }
  if (key.includes("almacen") || key.includes("storage") || key.includes("drive") || key.includes("carpeta") || key.includes("folder")) {
    return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`;
  }
  if (key.includes("conten") || key.includes("copy") || key.includes("doc")) {
    return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`;
  }
  if (key.includes("dise") || key.includes("design") || key.includes("figma") || key.includes("ui")) {
    return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/></svg>`;
  }
  if (key.includes("report") || key.includes("informe") || key.includes("analytic") || key.includes("metric")) {
    return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`;
  }
  if (key.includes("web") || key.includes("site") || key.includes("sitio")) {
    return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`;
  }
  return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`;
}

export function getFaviconUrl(rawUrl: string): string | null {
  try {
    if (!/^https?:\/\//i.test(rawUrl)) return null;
    const u = new URL(rawUrl);
    if (!u.hostname || u.hostname === "localhost" || u.hostname.endsWith(".local")) return null;
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(u.hostname)}&sz=32`;
  } catch {
    return null;
  }
}

export function renderTicketLinkIconHtml(label: string, url: string): string {
  const fallbackSvg = getTicketLinkIconSvg(label);
  const favicon = getFaviconUrl(url);
  if (!favicon) return fallbackSvg;
  return `<img class="tfs-link-favicon" src="${favicon}" width="14" height="14" alt="" loading="lazy" decoding="async" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='inline-flex';" /><span class="tfs-link-icon-fallback" style="display:none">${fallbackSvg}</span>`;
}

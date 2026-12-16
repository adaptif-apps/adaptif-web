export interface ActivityLogEntry {
  id: string;
  channel: string;
  subject?: string;
  body?: string;
  status?: string;
  createdAt: string;
}

export interface RenderActivityParams {
  logs: ActivityLogEntry[];
  activeFilter: string;
  query: string;
  statusLabels: Record<string, string>;
  listEl: HTMLElement | null;
  countEl: HTMLElement | null;
  filtersWrap: HTMLElement | null;
  clearBtn: HTMLElement | null;
}

const esc = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Returns true if raw HTML or plain text contains non-whitespace visible content.
 */
export function hasRichTextContent(raw: unknown): boolean {
  const plain = String(raw ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .trim();
  return plain.length > 0;
}

function stripHtmlForSearch(raw: unknown): string {
  return String(raw ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatActivityBodyHtml(raw: unknown): string {
  const str = String(raw ?? "");
  const rt = typeof window !== "undefined" ? (window as any).AdaptifRichText : null;
  if (rt && typeof rt.sanitize === "function") {
    return rt.sanitize(str);
  }
  return esc(str).replace(/\n/g, "<br>");
}

const chLabel = (ch: string) =>
  ch === "whatsapp"
    ? "WhatsApp"
    : ch === "sms"
    ? "SMS"
    : ch === "status"
    ? "Pipeline"
    : ch === "call"
    ? "Call Log"
    : ch === "note"
    ? "Note"
    : "Email";

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

/**
 * Renders the filtered and grouped lead activity timeline inside the drawer.
 */
export function renderActivityHistory({
  logs,
  activeFilter,
  query,
  statusLabels,
  listEl,
  countEl,
  filtersWrap,
  clearBtn,
}: RenderActivityParams): void {
  if (!listEl) return;
  if (filtersWrap) {
    filtersWrap.classList.toggle("is-empty", logs.length === 0);
  }
  const q = (query || "").trim().toLowerCase();
  if (clearBtn) {
    clearBtn.hidden = !q;
  }
  const filtered = logs.filter((log) => {
    if (activeFilter === "note") {
      if (log.channel !== "note" && log.channel !== "call") return false;
    } else if (activeFilter !== "all" && log.channel !== activeFilter) {
      return false;
    }
    if (!q) return true;
    const hay = `${log.channel} ${log.subject || ""} ${stripHtmlForSearch(log.body || "")} ${log.status || ""}`.toLowerCase();
    return hay.includes(q);
  });

  if (countEl) {
    countEl.textContent = logs.length > 0 ? `${filtered.length} of ${logs.length} events` : "";
  }

  if (filtered.length === 0) {
    const msg =
      logs.length === 0 ? "No outreach activity logged yet." : "No activity matches your filter.";
    listEl.innerHTML = `<div class="drawer-activity-empty-card">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <polyline points="12 7 12 12 15 14" />
      </svg>
      <p class="drawer-activity-empty">${msg}</p>
    </div>`;
    return;
  }

  const groups: Array<{
    groupKey: string;
    log: ActivityLogEntry;
    summary: string;
    items: Array<{ log: ActivityLogEntry; summary: string }>;
  }> = [];

  for (const log of filtered) {
    const summary =
      log.channel === "status"
        ? `Marked as ${statusLabels[log.body || ""] || log.body || log.status || ""}`
        : log.subject || log.body || "Sent message";
    const groupKey = `${log.channel}::${summary}`;
    const prev = groups[groups.length - 1];
    if (prev && prev.groupKey === groupKey) {
      prev.items.push({ log, summary });
    } else {
      groups.push({ groupKey, log, summary, items: [{ log, summary }] });
    }
  }

  const chevronSvg = `<svg class="lead-act-group-chevron" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`;

  listEl.innerHTML = groups
    .map((grp) => {
      const { log, summary, items } = grp;
      const count = items.length;
      const dt = fmtTime(log.createdAt);

      if (log.channel === "status") {
        const subItemsHtml =
          count > 1
            ? `<div class="lead-act-group-drawer">
                <div class="lead-act-group-drawer-inner">
                  <div class="lead-act-group-list">
                    ${items
                      .map(
                        (sub) => `<div class="lead-act-group-item">
                          <span>${esc(sub.summary)}</span>
                          <time class="lead-act-time">${esc(fmtTime(sub.log.createdAt))}</time>
                        </div>`
                      )
                      .join("")}
                  </div>
                </div>
              </div>`
            : "";

        return `<div class="lead-act-event ${count > 1 ? "is-group" : ""}">
          <span class="lead-act-dot" aria-hidden="true"></span>
          <div class="lead-act-event-body">
            ${
              count > 1
                ? `<button type="button" class="lead-act-group-toggle" aria-expanded="false">
                    <strong>Pipeline</strong> ${esc(summary)}
                    <span class="lead-act-repeat">×${count} ${chevronSvg}</span>
                  </button>`
                : `<span><strong>Pipeline</strong> ${esc(summary)}</span>`
            }
            <time class="lead-act-time">${esc(dt)}</time>
            ${subItemsHtml}
          </div>
        </div>`;
      }

      const snippet =
        log.subject && log.body
          ? `<p class="lead-act-snippet">${esc(log.body.slice(0, 140))}${log.body.length > 140 ? "..." : ""}</p>`
          : "";
      const reuseBtn =
        log.body && log.channel !== "note" && log.channel !== "call"
          ? `<button type="button" class="drawer-activity-reuse-btn" data-reuse-log-id="${esc(log.id)}">Reuse</button>`
          : "";
      const tagClass =
        log.channel === "call"
          ? "adaptif-tag--green"
          : log.channel === "note"
          ? "adaptif-tag--muted"
          : "adaptif-tag--cyan";
      const repeatToggle =
        count > 1
          ? `<button type="button" class="lead-act-group-toggle" aria-expanded="false"><span class="lead-act-repeat">×${count} ${chevronSvg}</span></button>`
          : "";
      const isRichNote = log.channel === "note" || log.channel === "call";
      const renderSummaryHtml = (text: string) =>
        isRichNote ? formatActivityBodyHtml(text) : esc(text);
      const subMsgsHtml =
        count > 1
          ? `<div class="lead-act-group-drawer">
              <div class="lead-act-group-drawer-inner">
                <div class="lead-act-group-list">
                  ${items
                    .map(
                      (sub) => `<div class="lead-act-group-item">
                        <span class="${isRichNote ? "rt-view" : ""}">${renderSummaryHtml(sub.summary)}</span>
                        <time class="lead-act-time">${esc(fmtTime(sub.log.createdAt))}</time>
                      </div>`
                    )
                    .join("")}
                </div>
              </div>
            </div>`
          : "";

      return `<div class="lead-act-comment ${count > 1 ? "is-group" : ""}">
        <div class="lead-act-comment-head">
          <div class="lead-act-comment-left">
            <span class="adaptif-tag ${tagClass}">${chLabel(log.channel)}</span>
            ${repeatToggle}
          </div>
          <div class="lead-act-comment-meta">
            ${reuseBtn}
            <time class="lead-act-time">${esc(dt)}</time>
          </div>
        </div>
        <div class="lead-act-comment-body${isRichNote ? " rt-view" : ""}">${renderSummaryHtml(summary)}</div>
        ${snippet}
        ${subMsgsHtml}
      </div>`;
    })
    .join("");
}

/**
 * Posts a new internal note or call log for a lead and returns the created entry.
 */
export async function submitLeadActivityNote(
  leadId: string,
  noteType: "note" | "call",
  body: string
): Promise<ActivityLogEntry | null> {
  const res = await fetch("/api/leads/outreach", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "note", leadId, noteType, body }),
  });
  const data = await res.json();
  return data?.ok && data?.log ? (data.log as ActivityLogEntry) : null;
}

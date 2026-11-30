/**
 * Unified Single-Module Ticket View (Side Panel 380px <-> Full-Screen Split-Pane)
 * Eliminates dual-module lag by rendering the exact same .tfs-workspace DOM
 * and toggling between responsive Panel tabs (Details | Activity) and 2-column Full-Screen in 0ms.
 */

import { getTicketLinkIconSvg, normalizeTicketLinks, renderTicketLinkIconHtml, type TicketLinkItem } from "./ticketLinks";
import { initCustomSelects } from "./customSelectClient";
import { escapeHtml as esc } from "./html";

function fmtShort(iso: unknown): string {
  if (!iso) return "";
  try {
    return new Date(String(iso)).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function renderAttachmentPillHtml(a: any): string {
  const url = String(a?.file_url || "#");
  const name = String(a?.file_name || "Attachment");
  const isImg =
    String(a?.file_type || "").startsWith("image/") ||
    /\.(webp|png|jpe?g|gif|avif)$/i.test(name || url);
  if (isImg) {
    return `<a href="${esc(url)}" target="_blank" rel="noopener" class="att-pill att-pill-img" data-img-viewer="1" data-img-src="${esc(url)}" data-img-title="${esc(name)}"><img src="${esc(url)}" alt="${esc(name)}" class="att-pill-thumb" loading="lazy" /><span>${esc(name)}</span></a>`;
  }
  return `<a href="${esc(url)}" target="_blank" rel="noopener" class="att-pill"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg><span>${esc(name)}</span></a>`;
}

export interface TicketViewOptions {
  container: HTMLElement;
  detail: any;
  statuses: any[];
  allStatuses?: any[];
  brandsList?: any[];
  isNew?: boolean;
  membersList: any[];
  userRole: string;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  clientSlug: string;
  clientName: string;
  mode: "panel" | "expanded";
  onClose?: () => void;
  onModeChange?: (nextMode: "panel" | "expanded", ticketId: number) => void;
  onTicketCreated?: (newTicket: any) => void;
  onTicketUpdated?: (updatedTicket: any) => void;
  onTicketDeleted?: (ticketId: number) => void;
  onOpenSubTicket?: (subId: number) => void;
  onInvalidateCache?: (ticketId: number) => void;
  onChecklistChanged?: (ticketId: number, done: number, total: number) => void;
}

export function renderUnifiedTicketView(opts: TicketViewOptions) {
  const {
    container,
    detail,
    statuses,
    allStatuses,
    brandsList,
    isNew,
    membersList,
    userRole,
    canCreate,
    canEdit,
    canDelete,
    clientSlug,
    clientName,
    onClose,
    onModeChange,
    onTicketCreated,
    onTicketUpdated,
    onTicketDeleted,
    onOpenSubTicket,
    onInvalidateCache,
    onChecklistChanged,
  } = opts;

  const ticket = detail.ticket || {};
  const ticketId = Number(ticket.id || 0);
  const isNewDraft = Boolean(isNew) || !ticketId;
  let liveTicketId = ticketId;
  const allowEdit = isNewDraft ? canCreate : canEdit;
  const subTickets = Array.isArray(detail.subTickets) ? detail.subTickets : [];
  const comments = Array.isArray(detail.comments) ? detail.comments : [];
  const attachments = Array.isArray(detail.attachments) ? detail.attachments : [];
  const activity = Array.isArray(detail.activity) ? detail.activity : [];
  let checklistItems: any[] = Array.isArray(detail.checklistItems) ? [...detail.checklistItems] : [];
  let selectedAssigneeIds: number[] = Array.isArray(ticket.assignees) && ticket.assignees.length > 0
    ? ticket.assignees.map((a: any) => Number(a.id)).filter((n: number) => Number.isFinite(n) && n > 0)
    : ticket.assignee_id
      ? [Number(ticket.assignee_id)]
      : [];
  const rt = (window as any).AdaptifRichText;

  let currentMode: "panel" | "expanded" = opts.mode;
  let activePanelTab: "details" | "activity" = "details";

  const startVal = ticket.start_date ? String(ticket.start_date).slice(0, 10) : "";
  const startTimeVal = String(ticket.start_time || "");
  const dueVal = ticket.due_date ? String(ticket.due_date).slice(0, 10) : "";
  const dueTimeVal = String(ticket.due_time || "");
  const accountName = String(ticket.account_name || "").trim();
  const accountSlug = String(ticket.account_slug || "").trim();
  const brandName = String(ticket.client_name || clientName || "").trim();
  const brandSlug = String(ticket.client_slug || clientSlug || "").trim();
  const clientCrumbHtml = [
    accountName
      ? accountSlug
        ? `<a href="/app/clients/${esc(accountSlug)}" data-astro-prefetch="hover" data-optimistic-kind="client" data-optimistic-title="${esc(accountName)}" data-optimistic-sub="/${esc(accountSlug)}" class="tfs-crumb-link">${esc(accountName)}</a>`
        : `<span>${esc(accountName)}</span>`
      : "",
    brandName
      ? brandSlug
        ? `<a href="/app/brands/${esc(brandSlug)}" data-astro-prefetch="hover" data-optimistic-kind="brand" data-optimistic-title="${esc(brandName)}" data-optimistic-sub="/${esc(brandSlug)}${accountName ? ` · ${esc(accountName)}` : ""}" class="tfs-crumb-link">${esc(brandName)}</a>`
        : `<span>${esc(brandName)}</span>`
      : "",
  ]
    .filter(Boolean)
    .join(`<span class="tfs-crumb-sep" aria-hidden="true">›</span>`);
  const brandChatRoomId = ticket.brand_chat_room_id ? Number(ticket.brand_chat_room_id) : null;
  const brandWebsiteUrl = String(ticket.client_website_url || "").trim();
  let ticketLinks: TicketLinkItem[] = normalizeTicketLinks(ticket.links);

  const renderLinksGridHtml = () => {
    const brandPills: string[] = [];
    if (brandChatRoomId) {
      brandPills.push(
        `<div class="tfs-link-pill is-brand"><a href="/app/chat/${brandChatRoomId}">${getTicketLinkIconSvg("chat")}<span>Brand Chat</span></a></div>`
      );
    }
    if (brandWebsiteUrl) {
      const safeSite = /^https?:\/\//i.test(brandWebsiteUrl) ? brandWebsiteUrl : `https://${brandWebsiteUrl}`;
      brandPills.push(
        `<div class="tfs-link-pill is-brand"><a href="${esc(safeSite)}" target="_blank" rel="noopener">${renderTicketLinkIconHtml("website", safeSite)}<span>Website</span></a></div>`
      );
    }
    const customPills = ticketLinks.map(
      (lnk, idx) => `
      <div class="tfs-link-pill" data-link-idx="${idx}">
        <a href="${esc(lnk.url)}" target="_blank" rel="noopener">${renderTicketLinkIconHtml(lnk.label, lnk.url)}<span>${esc(lnk.label)}</span></a>
        ${canEdit ? `<button type="button" class="tfs-link-remove" data-remove-idx="${idx}" title="Remove link" aria-label="Remove ${esc(lnk.label)}">×</button>` : ""}
      </div>
    `
    );
    const all = [...brandPills, ...customPills];
    return all.length > 0 ? all.join("") : `<p class="l-empty">No links yet.</p>`;
  };

  const rawTimeline = [
    ...activity.map((a: any) => ({
      kind: "update" as const,
      actor: a.actor_name || "Team",
      summary: a.summary || a.action,
      plainText: `${a.actor_name || "Team"} ${a.summary || a.action}`.toLowerCase(),
      isInternal: Boolean(a.is_internal),
      createdAt: a.created_at ? new Date(a.created_at).toISOString() : "",
      count: 1,
      items: [
        {
          actor: a.actor_name || "Team",
          summary: a.summary || a.action,
          createdAt: a.created_at ? new Date(a.created_at).toISOString() : "",
        },
      ],
    })),
    ...comments.map((c: any) => ({
      kind: "comment" as const,
      actor: c.author_name || "User",
      bodyHtml: rt ? rt.sanitize(c.body) : esc(c.body),
      plainText: `${c.author_name || "User"} ${String(c.body || "").replace(/<[^>]+>/g, " ")}`.toLowerCase(),
      isInternal: Boolean(c.is_internal),
      createdAt: c.created_at ? new Date(c.created_at).toISOString() : "",
      count: 1,
      items: [] as Array<{ actor: string; summary: string; createdAt: string }>,
    })),
  ].sort((a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime());

  const timeline: typeof rawTimeline = [];
  for (const item of rawTimeline) {
    const prev = timeline[timeline.length - 1];
    if (
      item.kind === "update" &&
      prev &&
      prev.kind === "update" &&
      prev.actor === item.actor &&
      prev.summary === item.summary &&
      prev.isInternal === item.isInternal
    ) {
      prev.count += 1;
      prev.items.push(...item.items);
      if (item.createdAt) prev.createdAt = item.createdAt;
    } else {
      timeline.push({ ...item, items: [...item.items] });
    }
  }

  if (timeline.length === 0) {
    timeline.push({
      kind: "update",
      actor: "System",
      summary: "created this ticket",
      plainText: "system created this ticket",
      isInternal: false,
      createdAt: ticket.created_at ? new Date(ticket.created_at).toISOString() : "",
      count: 1,
      items: [],
    });
  }

  const expandSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`;
  const compressSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`;

  container.innerHTML = `
    <div class="tfs-workspace ${currentMode === "panel" ? "is-panel" : "is-expanded"}" data-panel-tab="${activePanelTab}">
      <!-- STATIONARY TOP-RIGHT CONTROLS (Same exact spot in Panel & Full-Screen) -->
      <div class="tfs-dock-controls">
        <button id="utv-act-search-btn" type="button" class="tfs-act-icon-btn" title="Search comments" aria-label="Search comments">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
        </button>
        <button type="button" class="tfs-act-icon-btn" id="utv-toggle-mode" title="${currentMode === "panel" ? "Expand to full screen" : "Collapse to side panel"}" aria-label="${currentMode === "panel" ? "Expand to full screen" : "Collapse to side panel"}">
          ${currentMode === "panel" ? expandSvg : compressSvg}
        </button>
        <button type="button" class="tfs-act-icon-btn" id="utv-close-btn" title="Close" aria-label="Close">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>

      <!-- PANEL MODE TOP BAR (Tabs: Details | Activity) -->
      <div class="tfs-panel-bar">
        <div class="tfs-panel-tabs" role="tablist" aria-label="Ticket sections">
          <button type="button" class="tfs-panel-tab is-active" data-tab="details">Details</button>
          <button type="button" class="tfs-panel-tab" data-tab="activity">
            Activity
          </button>
        </div>
      </div>

      <!-- LEFT PRIMARY DOCUMENT PANE -->
      <div class="tfs-main-pane">
        <div class="tfs-header">
          <div class="tfs-breadcrumb">
            <span class="tfs-client-crumb">${clientCrumbHtml}</span>
          </div>
          <div class="tfs-actions">
            ${
              canDelete && !isNewDraft
                ? `<button id="utv-delete-btn" type="button" class="app-btn-ghost" style="color:#fca5a5;border-color:rgba(239,68,68,0.35);">Delete</button>`
                : ""
            }
          </div>
        </div>

        <form id="utv-edit-form" class="tfs-doc-form">
          <div class="tfs-client-line">
            ${clientCrumbHtml}
          </div>
          <input name="title" type="text" class="tfs-title-bare" value="${esc(ticket.title || "")}" placeholder="New ticket title..." aria-label="Ticket title" ${allowEdit ? "" : "disabled"} />

          <div class="tfs-props-strip">
            ${
              isNewDraft && Array.isArray(brandsList) && brandsList.length > 0
                ? `<div class="tfs-prop-item">
                    <label class="tfs-prop-label">Brand</label>
                    <select name="clientId" id="utv-brand-select" class="app-select tfs-prop-control">
                      ${brandsList
                        .map(
                          (b: any) =>
                            `<option value="${b.id}" ${Number(b.id) === Number(ticket.client_id) ? "selected" : ""}>${esc(b.account_name ? `${b.account_name} › ${b.name}` : b.name)}</option>`
                        )
                        .join("")}
                    </select>
                  </div>`
                : ""
            }
            <div class="tfs-prop-item">
              <label class="tfs-prop-label">Status</label>
              <select name="statusId" id="utv-status-select" class="app-select tfs-prop-control" ${allowEdit ? "" : "disabled"}>
                ${statuses.map((s) => `<option value="${s.id}" ${Number(s.id) === Number(ticket.status_id) ? "selected" : ""}>${esc(s.name)}</option>`).join("")}
              </select>
            </div>
            <div class="tfs-prop-item">
              <label class="tfs-prop-label">Priority</label>
              <select name="priority" class="app-select tfs-prop-control" ${allowEdit ? "" : "disabled"}>
                <option value="low" ${ticket.priority === "low" ? "selected" : ""}>Low</option>
                <option value="medium" ${!ticket.priority || ticket.priority === "medium" ? "selected" : ""}>Medium</option>
                <option value="high" ${ticket.priority === "high" ? "selected" : ""}>High</option>
                <option value="urgent" ${ticket.priority === "urgent" ? "selected" : ""}>Urgent</option>
              </select>
            </div>
            <div class="tfs-prop-item tfs-prop-assignees">
              <label class="tfs-prop-label">Assignees</label>
              <div class="tfs-multi-assignee" id="utv-assignees-wrap">
                <button type="button" id="utv-assignees-trigger" class="app-input tfs-assignees-trigger" ${allowEdit ? "" : "disabled"} aria-expanded="false">
                  <span id="utv-assignees-chips" class="tfs-assignees-chips"></span>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
                </button>
                <div id="utv-assignees-menu" class="tfs-assignees-menu" hidden>
                  ${membersList
                    .map(
                      (m) => `
                    <label class="tfs-assignee-opt">
                      <input type="checkbox" class="utv-assignee-cb" value="${m.id}" ${selectedAssigneeIds.includes(Number(m.id)) ? "checked" : ""} />
                      <span>${esc(m.name)}</span>
                    </label>
                  `
                    )
                    .join("")}
                </div>
              </div>
            </div>
            <div class="tfs-prop-item tfs-prop-dt">
              <label class="tfs-prop-label">Start</label>
              <div class="dt-input-pair">
                <input name="startDate" type="date" class="app-input tfs-prop-control" value="${startVal}" ${allowEdit ? "" : "disabled"} />
                <input name="startTime" type="time" class="app-input tfs-prop-control dt-time-input" value="${esc(startTimeVal)}" aria-label="Start time" ${allowEdit ? "" : "disabled"} />
              </div>
            </div>
            <div class="tfs-prop-item tfs-prop-dt">
              <label class="tfs-prop-label">Due</label>
              <div class="dt-input-pair">
                <input name="dueDate" type="date" class="app-input tfs-prop-control" value="${dueVal}" ${allowEdit ? "" : "disabled"} />
                <input name="dueTime" type="time" class="app-input tfs-prop-control dt-time-input" value="${esc(dueTimeVal)}" aria-label="Due time" ${allowEdit ? "" : "disabled"} />
              </div>
            </div>
          </div>

          <section class="tfs-section" id="utv-links-section">
            <div class="tfs-section-head">
              <h2 class="tfs-section-label">Links</h2>
              ${canEdit ? `<button type="button" id="utv-link-toggle" class="tfs-link-add-btn">+ Add link</button>` : ""}
            </div>
            <div id="utv-links-grid" class="tfs-links-grid">
              ${renderLinksGridHtml()}
            </div>
            ${
              canEdit
                ? `
              <div id="utv-links-composer" class="tfs-links-composer" hidden>
                <div class="tfs-link-presets">
                  <button type="button" class="tfs-link-preset" data-preset="Storage">Storage</button>
                  <button type="button" class="tfs-link-preset" data-preset="Content">Content</button>
                  <button type="button" class="tfs-link-preset" data-preset="Design">Design</button>
                  <button type="button" class="tfs-link-preset" data-preset="Report">Report</button>
                </div>
                <div class="tfs-links-fields">
                  <input id="utv-link-label" type="text" class="app-input" placeholder="Label (e.g. Storage)" />
                  <input id="utv-link-url" type="text" class="app-input" placeholder="https://..." />
                  <button type="button" id="utv-link-submit" class="app-btn-secondary">Add</button>
                </div>
              </div>
            `
                : ""
            }
          </section>

          <div class="tfs-section">
            <div class="tfs-section-head">
              <label class="tfs-section-label">Description</label>
              ${canEdit ? `<span id="utv-save-status" class="user-save-status"></span>` : ""}
            </div>
            <textarea name="description" data-richtext="description" class="app-textarea" rows="5" placeholder="Add context, deliverables, or links..." ${canEdit ? "" : "disabled"}>${esc(ticket.description)}</textarea>
          </div>
        </form>

        <section class="tfs-section" id="utv-checklist-section">
          <div class="tfs-section-head">
            <h2 class="tfs-section-label" id="utv-cl-heading">Checklist (${checklistItems.filter((i) => i.is_done).length}/${checklistItems.length})</h2>
            <div class="tfs-cl-bar" id="utv-cl-bar" ${checklistItems.length === 0 ? "hidden" : ""}><div id="utv-cl-fill" class="tfs-cl-fill" style="width:${checklistItems.length ? Math.round((checklistItems.filter((i) => i.is_done).length / checklistItems.length) * 100) : 0}%"></div></div>
          </div>
          <div id="utv-cl-list" class="tfs-cl-list"></div>
          ${
            canEdit
              ? `<form id="utv-cl-add-form" class="inline-add-form"><input name="title" type="text" class="app-input" placeholder="+ Add checklist item..." required /><button type="submit" class="app-btn-ghost">Add</button></form>`
              : ""
          }
        </section>

        ${
          !ticket.parent_ticket_id
            ? `
          <section class="tfs-section">
            <h2 class="tfs-section-label">Sub-tickets (${subTickets.length})</h2>
            <div class="sub-list">
              ${
                subTickets.length === 0
                  ? `<p class="l-empty">No sub-tickets yet.</p>`
                  : subTickets
                      .map(
                        (st: any) => `
                  <div class="sub-item">
                    <button type="button" class="sub-open-btn" data-sub-id="${st.id}">↳ ${esc(st.title)}</button>
                    <span class="status-dot-pill" style="border-color:${st.status_color || "#48C8FF"}55;color:${st.status_color || "#48C8FF"}">${esc(st.status_name || "")}</span>
                  </div>
                `
                      )
                      .join("")
              }
            </div>
            ${
              canCreate
                ? `<form id="utv-add-sub-form" class="inline-add-form"><input name="title" type="text" class="app-input" placeholder="+ New sub-ticket..." required /><button type="submit" class="app-btn-ghost">Add</button></form>`
                : ""
            }
          </section>
        `
            : ""
        }

        <section class="tfs-section">
          <h2 class="tfs-section-label">Attachments (${attachments.length})</h2>
          <div class="att-list">
            ${
              attachments.length === 0
                ? `<p class="l-empty">No attachments yet.</p>`
                : attachments.map((a: any) => renderAttachmentPillHtml(a)).join("")
            }
          </div>
          <form id="utv-att-form" class="tfs-att-upload-form">
            <input id="utv-att-file" type="file" name="file" hidden />
            <button id="utv-att-upload-btn" type="button" class="app-btn-ghost tfs-att-upload-btn">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
              <span>Upload</span>
            </button>
          </form>
        </section>
      </div>

      <!-- RIGHT CLICKUP-STYLE ACTIVITY PANEL -->
      <aside class="tfs-activity-pane" aria-label="Activity">
        <div class="tfs-act-head">
          <h2 class="tfs-act-title">Activity</h2>
        </div>

        <div id="utv-act-search-bar" class="tfs-act-search-bar" hidden>
          <input id="utv-act-search-input" type="search" class="app-input" placeholder="Search comments..." />
        </div>

        <div id="utv-act-feed" class="tfs-act-feed">
          ${timeline
            .map((item) =>
              item.kind === "update"
                ? item.count > 1
                  ? `
              <div class="tfs-act-event is-group" data-act-kind="update" data-act-text="${esc(item.plainText)}">
                <span class="tfs-act-dot" aria-hidden="true"></span>
                <div class="tfs-act-event-body">
                  <button type="button" class="tfs-act-group-toggle" aria-expanded="false">
                    <strong>${esc(item.actor)}</strong> ${esc(item.summary)}<span class="tfs-act-repeat">×${item.count} <svg class="tfs-act-group-chevron" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg></span>
                  </button>
                  ${item.createdAt ? `<time class="tfs-act-time">${fmtShort(item.createdAt)}</time>` : ""}
                  <div class="tfs-act-group-drawer">
                    <div class="tfs-act-group-drawer-inner">
                      <div class="tfs-act-group-list">
                        ${item.items
                          .map(
                            (sub) => `
                          <div class="tfs-act-group-item">
                            <span>${esc(sub.summary)}</span>
                            ${sub.createdAt ? `<time class="tfs-act-time">${fmtShort(sub.createdAt)}</time>` : ""}
                          </div>
                        `
                          )
                          .join("")}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            `
                  : `
              <div class="tfs-act-event" data-act-kind="update" data-act-text="${esc(item.plainText)}">
                <span class="tfs-act-dot" aria-hidden="true"></span>
                <div class="tfs-act-event-body">
                  <span><strong>${esc(item.actor)}</strong> ${esc(item.summary)}</span>
                  ${item.createdAt ? `<time class="tfs-act-time">${fmtShort(item.createdAt)}</time>` : ""}
                </div>
              </div>
            `
                : `
              <div class="tfs-act-comment ${item.isInternal ? "is-internal" : ""}" data-act-kind="comment" data-act-text="${esc(item.plainText)}">
                <div class="tfs-act-comment-head">
                  <strong>${esc(item.actor)}</strong>
                  <div class="tfs-act-comment-meta">
                    ${item.isInternal ? `<span class="internal-badge">Internal note</span>` : ""}
                    ${item.createdAt ? `<time class="tfs-act-time">${fmtShort(item.createdAt)}</time>` : ""}
                  </div>
                </div>
                <div class="rt-view tfs-act-comment-body">${item.bodyHtml}</div>
              </div>
            `
            )
            .join("")}
        </div>

        <form id="utv-comment-form" class="tfs-act-composer">
          <textarea name="body" data-richtext="comment" class="app-textarea" rows="2" placeholder="Write a comment..." required></textarea>
          <div class="tfs-act-composer-foot">
            ${
              userRole !== "client"
                ? `<label class="internal-check"><input type="checkbox" name="isInternal" /><span>Adaptif team only</span></label>`
                : `<span></span>`
            }
            <button type="submit" class="app-btn-primary" style="padding:7px 14px;font-size:0.8rem;">Send</button>
          </div>
        </form>
      </aside>
    </div>
  `;

  rt?.initAll(container);
  initCustomSelects(container);

  const ws = container.querySelector<HTMLElement>(".tfs-workspace");
  const feed = container.querySelector<HTMLElement>("#utv-act-feed");
  feed?.addEventListener("click", (e) => {
    const toggle = (e.target as HTMLElement)?.closest<HTMLButtonElement>(".tfs-act-group-toggle");
    if (!toggle) return;
    const row = toggle.closest<HTMLElement>(".tfs-act-event.is-group");
    if (!row) return;
    const expanded = row.classList.toggle("is-expanded");
    toggle.setAttribute("aria-expanded", expanded ? "true" : "false");
  });

  const updateTabCount = () => {};

  // Panel mode tabs (Details | Activity)
  container.querySelectorAll<HTMLButtonElement>(".tfs-panel-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      activePanelTab = (tab.dataset.tab as "details" | "activity") || "details";
      if (ws) ws.dataset.panelTab = activePanelTab;
      container.querySelectorAll(".tfs-panel-tab").forEach((t) => t.classList.toggle("is-active", t === tab));
    });
  });

  // 0ms Expand <-> Side Panel toggle on the exact same DOM node & stationary button
  const handleToggleMode = (e: Event) => {
    e.stopPropagation();
    currentMode = currentMode === "panel" ? "expanded" : "panel";
    if (ws) {
      ws.classList.toggle("is-panel", currentMode === "panel");
      ws.classList.toggle("is-expanded", currentMode === "expanded");
    }
    const toggleBtn = container.querySelector<HTMLButtonElement>("#utv-toggle-mode");
    if (toggleBtn) {
      toggleBtn.innerHTML = currentMode === "panel" ? expandSvg : compressSvg;
      const label = currentMode === "panel" ? "Expand to full screen" : "Collapse to side panel";
      toggleBtn.title = label;
      toggleBtn.setAttribute("aria-label", label);
    }
    onModeChange?.(currentMode, ticketId);
  };
  container.querySelector("#utv-toggle-mode")?.addEventListener("click", handleToggleMode);
  // ClickUp/Figma-style silent live sync (coalesced background PATCH, flush on blur/close/pagehide)
  const editForm = container.querySelector<HTMLFormElement>("#utv-edit-form");
  const saveStatus = container.querySelector<HTMLElement>("#utv-save-status");
  container.querySelector("#utv-close-btn")?.addEventListener("click", () => {
    editForm?.dispatchEvent(new Event("utv:flush"));
    onClose?.();
  });
  if (editForm && allowEdit) {
    if (isNewDraft) {
      const titleInput = editForm.querySelector<HTMLInputElement>('input[name="title"]');
      requestAnimationFrame(() => titleInput?.focus());

      const brandSel = editForm.querySelector<HTMLSelectElement>("#utv-brand-select");
      const statusSel = editForm.querySelector<HTMLSelectElement>("#utv-status-select");
      if (brandSel && statusSel && Array.isArray(allStatuses)) {
        brandSel.addEventListener("change", () => {
          const cid = Number(brandSel.value);
          const brandList = allStatuses.filter((s) => Number(s.client_id) === cid);
          const list = brandList.length ? brandList : allStatuses.filter((s) => s.client_id == null);
          statusSel.innerHTML = list
            .map((s, i) => `<option value="${s.id}" ${i === 0 ? "selected" : ""}>${esc(s.name)}</option>`)
            .join("");
          statusSel.dispatchEvent(new Event("change"));
        });
      }
    }

    let saveTimer: number | null = null;
    let isSaving = false;
    let queuedSave = false;
    let lastSavedJson = JSON.stringify({
      title: ticket.title || "",
      description: ticket.description || "",
      statusId: Number(ticket.status_id || 0),
      priority: ticket.priority || "medium",
      assigneeIds: selectedAssigneeIds,
      startDate: startVal || null,
      startTime: startTimeVal || "",
      dueDate: dueVal || null,
      dueTime: dueTimeVal || "",
    });

    const readPayload = () => {
      const fd = new FormData(editForm);
      const sDate = fd.get("startDate") ? String(fd.get("startDate")) : null;
      const dDate = fd.get("dueDate") ? String(fd.get("dueDate")) : null;
      const rawTitle = String(fd.get("title") || "").trim();
      return {
        clientId: fd.get("clientId") ? Number(fd.get("clientId")) : Number(ticket.client_id || 0),
        title: isNewDraft && !liveTicketId ? rawTitle : rawTitle || ticket.title,
        description: String(fd.get("description") || ""),
        statusId: Number(fd.get("statusId")),
        priority: String(fd.get("priority") || "medium"),
        assigneeIds: selectedAssigneeIds,
        startDate: sDate,
        startTime: sDate ? String(fd.get("startTime") || "") : "",
        dueDate: dDate,
        dueTime: dDate ? String(fd.get("dueTime") || "") : "",
      };
    };

    const performAutosave = async (keepalive = false) => {
      if (saveTimer) {
        window.clearTimeout(saveTimer);
        saveTimer = null;
      }
      if (isSaving) {
        queuedSave = true;
        return;
      }
      const payload = readPayload();
      if (!liveTicketId && !payload.title) {
        return;
      }
      const nextJson = JSON.stringify(payload);
      if (nextJson === lastSavedJson) return;

      isSaving = true;
      lastSavedJson = nextJson;
      if (saveStatus && saveStatus.textContent) saveStatus.textContent = "";

      try {
        if (!liveTicketId) {
          const r = await fetch("/api/app/tickets", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: nextJson,
            keepalive,
          });
          const d = await r.json().catch(() => ({}));
          if (r.ok && d.ticket) {
            liveTicketId = Number(d.ticket.id);
            ticket.id = liveTicketId;
            ticket.title = d.ticket.title;
            onTicketCreated?.(d.ticket);
          } else {
            lastSavedJson = "";
            if (saveStatus) {
              saveStatus.textContent = "Could not create";
              saveStatus.style.color = "#fca5a5";
            }
          }
        } else {
          const r = await fetch(`/api/app/tickets/${liveTicketId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: nextJson,
            keepalive,
          });
          const d = await r.json().catch(() => ({}));
          if (r.ok && d.ticket) {
            onInvalidateCache?.(liveTicketId);
            onTicketUpdated?.(d.ticket);
          } else {
            lastSavedJson = "";
            if (saveStatus) {
              saveStatus.textContent = "Sync failed";
              saveStatus.style.color = "#fca5a5";
            }
          }
        }
      } catch {
        lastSavedJson = "";
        if (saveStatus) {
          saveStatus.textContent = "Sync failed";
          saveStatus.style.color = "#fca5a5";
        }
      } finally {
        isSaving = false;
        if (queuedSave) {
          queuedSave = false;
          void performAutosave(keepalive);
        }
      }
    };

    const scheduleAutosave = (delayMs: number) => {
      if (saveTimer) window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(() => {
        void performAutosave();
      }, delayMs);
    };

    editForm.addEventListener("utv:flush", () => void performAutosave(true));
    editForm.addEventListener("submit", (e) => {
      e.preventDefault();
      void performAutosave();
    });
    editForm.querySelectorAll("select, input[type='date'], input[type='time']").forEach((el) => {
      el.addEventListener("change", () => void performAutosave());
    });

    // Multi-assignee picker
    const assigneesWrap = container.querySelector<HTMLElement>("#utv-assignees-wrap");
    const assigneesTrigger = container.querySelector<HTMLButtonElement>("#utv-assignees-trigger");
    const assigneesChips = container.querySelector<HTMLElement>("#utv-assignees-chips");
    const assigneesMenu = container.querySelector<HTMLElement>("#utv-assignees-menu");

    const renderAssigneeChips = () => {
      if (!assigneesChips) return;
      const chosen = membersList.filter((m) => selectedAssigneeIds.includes(Number(m.id)));
      if (chosen.length === 0) {
        assigneesChips.innerHTML = `<span class="tfs-assignee-empty">Unassigned</span>`;
        return;
      }
      assigneesChips.innerHTML = chosen
        .map((m) => `<span class="tfs-assignee-chip">${esc(m.name)}</span>`)
        .join("");
    };
    renderAssigneeChips();

    assigneesTrigger?.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!assigneesMenu) return;
      const open = assigneesMenu.hidden;
      assigneesMenu.hidden = !open;
      assigneesTrigger.setAttribute("aria-expanded", open ? "true" : "false");
    });

    assigneesMenu?.querySelectorAll<HTMLInputElement>(".utv-assignee-cb").forEach((cb) => {
      cb.addEventListener("change", () => {
        selectedAssigneeIds = Array.from(assigneesMenu.querySelectorAll<HTMLInputElement>(".utv-assignee-cb:checked"))
          .map((el) => Number(el.value))
          .filter((n) => Number.isFinite(n) && n > 0);
        renderAssigneeChips();
        void performAutosave();
      });
    });

    document.addEventListener("click", (e) => {
      if (assigneesMenu && !assigneesMenu.hidden && assigneesWrap && !assigneesWrap.contains(e.target as Node)) {
        assigneesMenu.hidden = true;
        assigneesTrigger?.setAttribute("aria-expanded", "false");
      }
    });
    editForm.querySelectorAll("input[name='title'], textarea[name='description']").forEach((el) => {
      el.addEventListener("input", () => scheduleAutosave(300));
      el.addEventListener("blur", () => void performAutosave());
    });
    window.addEventListener("pagehide", () => void performAutosave(true), { once: true });
  }

  // Links (add / remove + instant sync)
  const linksGrid = container.querySelector<HTMLElement>("#utv-links-grid");
  const linksComposer = container.querySelector<HTMLElement>("#utv-links-composer");
  const linkLabelEl = container.querySelector<HTMLInputElement>("#utv-link-label");
  const linkUrlEl = container.querySelector<HTMLInputElement>("#utv-link-url");
  const syncLinksToServer = async (next: TicketLinkItem[]) => {
    ticketLinks = next;
    if (linksGrid) linksGrid.innerHTML = renderLinksGridHtml();
    await fetch(`/api/app/tickets/${ticketId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ links: ticketLinks }),
    });
    onInvalidateCache?.(ticketId);
  };
  const submitNewLink = async () => {
    const label = String(linkLabelEl?.value || "").trim();
    let url = String(linkUrlEl?.value || "").trim();
    if (!label || !url) return;
    if (!/^https?:\/\//i.test(url) && !url.startsWith("/")) url = `https://${url}`;
    if (linkLabelEl) linkLabelEl.value = "";
    if (linkUrlEl) linkUrlEl.value = "";
    if (linksComposer) linksComposer.hidden = true;
    await syncLinksToServer([...ticketLinks, { label, url }]);
  };
  container.querySelector("#utv-link-toggle")?.addEventListener("click", () => {
    if (!linksComposer) return;
    linksComposer.hidden = !linksComposer.hidden;
    if (!linksComposer.hidden) linkLabelEl?.focus();
  });
  linksComposer?.querySelectorAll<HTMLButtonElement>(".tfs-link-preset").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (linkLabelEl) {
        linkLabelEl.value = btn.dataset.preset || "";
        linkUrlEl?.focus();
      }
    });
  });
  container.querySelector("#utv-link-submit")?.addEventListener("click", () => void submitNewLink());
  [linkLabelEl, linkUrlEl].forEach((el) => {
    el?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        void submitNewLink();
      }
    });
  });
  linksGrid?.addEventListener("click", async (e) => {
    const rm = (e.target as HTMLElement)?.closest<HTMLButtonElement>(".tfs-link-remove");
    if (!rm) return;
    const idx = Number(rm.dataset.removeIdx);
    if (Number.isNaN(idx)) return;
    await syncLinksToServer(ticketLinks.filter((_, i) => i !== idx));
  });

  // Delete
  container.querySelector("#utv-delete-btn")?.addEventListener("click", async () => {
    if (!confirm("Delete this ticket?")) return;
    const r = await fetch(`/api/app/tickets/${ticketId}`, { method: "DELETE" });
    if (r.ok) {
      onInvalidateCache?.(ticketId);
      onTicketDeleted?.(ticketId);
    }
  });

  // Checklist
  const clListEl = container.querySelector<HTMLElement>("#utv-cl-list");
  const clHeadingEl = container.querySelector<HTMLElement>("#utv-cl-heading");
  const clBarEl = container.querySelector<HTMLElement>("#utv-cl-bar");
  const clFillEl = container.querySelector<HTMLElement>("#utv-cl-fill");
  const clAddForm = container.querySelector<HTMLFormElement>("#utv-cl-add-form");

  const renderChecklist = () => {
    const done = checklistItems.filter((i) => i.is_done).length;
    const total = checklistItems.length;
    if (clHeadingEl) clHeadingEl.textContent = `Checklist (${done}/${total})`;
    if (clBarEl) clBarEl.hidden = total === 0;
    if (clFillEl) clFillEl.style.width = `${total ? Math.round((done / total) * 100) : 0}%`;
    if (!clListEl) return;
    if (total === 0) {
      clListEl.innerHTML = `<p class="l-empty">No checklist items yet.</p>`;
      return;
    }
    clListEl.innerHTML = checklistItems
      .map(
        (item) => `
        <div class="tfs-cl-item ${item.is_done ? "is-done" : ""}" data-cl-id="${item.id}">
          <button type="button" class="tfs-cl-check" aria-pressed="${item.is_done ? "true" : "false"}" aria-label="Toggle ${esc(item.title)}" ${canEdit ? "" : "disabled"}>
            ${item.is_done ? `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>` : ""}
          </button>
          <span class="tfs-cl-title">${esc(item.title)}</span>
          ${canEdit ? `<button type="button" class="tfs-cl-del" aria-label="Remove item">×</button>` : ""}
        </div>
      `
      )
      .join("");
  };
  renderChecklist();

  clListEl?.addEventListener("click", async (e) => {
    if (!canEdit) return;
    const row = (e.target as HTMLElement)?.closest<HTMLElement>(".tfs-cl-item");
    if (!row) return;
    const itemId = Number(row.dataset.clId);
    const idx = checklistItems.findIndex((i) => Number(i.id) === itemId);
    if (idx < 0) return;

    if ((e.target as HTMLElement)?.closest(".tfs-cl-del")) {
      const removed = checklistItems.splice(idx, 1)[0];
      renderChecklist();
      onChecklistChanged?.(ticketId, checklistItems.filter((i) => i.is_done).length, checklistItems.length);
      const r = await fetch(`/api/app/tickets/${ticketId}/checklists?itemId=${itemId}`, { method: "DELETE" });
      if (!r.ok && removed) {
        checklistItems.splice(idx, 0, removed);
        renderChecklist();
      } else {
        onInvalidateCache?.(ticketId);
      }
      return;
    }

    if ((e.target as HTMLElement)?.closest(".tfs-cl-check")) {
      const nextDone = !checklistItems[idx].is_done;
      checklistItems[idx] = { ...checklistItems[idx], is_done: nextDone };
      renderChecklist();
      onChecklistChanged?.(ticketId, checklistItems.filter((i) => i.is_done).length, checklistItems.length);
      const r = await fetch(`/api/app/tickets/${ticketId}/checklists`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, isDone: nextDone }),
      });
      if (!r.ok) {
        checklistItems[idx] = { ...checklistItems[idx], is_done: !nextDone };
        renderChecklist();
      } else {
        onInvalidateCache?.(ticketId);
      }
    }
  });

  clAddForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = clAddForm.querySelector<HTMLInputElement>("input[name='title']");
    const title = String(input?.value || "").trim();
    if (!title) return;
    if (input) input.value = "";
    const r = await fetch(`/api/app/tickets/${ticketId}/checklists`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    if (r.ok) {
      const d = await r.json();
      if (d.item) {
        checklistItems.push(d.item);
        renderChecklist();
        onChecklistChanged?.(ticketId, checklistItems.filter((i) => i.is_done).length, checklistItems.length);
        onInvalidateCache?.(ticketId);
      }
    }
  });

  // Sub-tickets
  container.querySelectorAll<HTMLButtonElement>(".sub-open-btn").forEach((btn) => {
    btn.addEventListener("click", () => onOpenSubTicket?.(Number(btn.dataset.subId)));
  });

  container.querySelector<HTMLFormElement>("#utv-add-sub-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const sForm = e.currentTarget;
    const input = sForm.querySelector<HTMLInputElement>("input[name='title']");
    const title = String(input?.value || "").trim();
    if (!title) return;
    if (input) input.value = "";

    const subList = sForm.closest(".tfs-section")?.querySelector(".sub-list");
    subList?.querySelector(".l-empty")?.remove();
    const row = document.createElement("div");
    row.className = "sub-item";
    row.innerHTML = `<button type="button" class="sub-open-btn">↳ ${esc(title)}</button><span class="status-dot-pill" style="border-color:#48C8FF55;color:#48C8FF">Backlog</span>`;
    subList?.appendChild(row);

    const r = await fetch("/api/app/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId: ticket.client_id, parentTicketId: ticketId, title }),
    });
    if (r.ok) {
      const d = await r.json();
      const btn = row.querySelector<HTMLButtonElement>(".sub-open-btn");
      if (btn && d.ticket?.id) {
        btn.addEventListener("click", () => onOpenSubTicket?.(Number(d.ticket.id)));
      }
      onInvalidateCache?.(ticketId);
    } else {
      row.remove();
    }
  });

  // Flush pending autosave before navigating via Client › Brand breadcrumb links
  container.querySelectorAll<HTMLAnchorElement>(".tfs-crumb-link").forEach((lnk) => {
    lnk.addEventListener("click", () => {
      editForm?.dispatchEvent(new Event("utv:flush"));
    });
  });

  // Attachments (single-button browse + auto-upload)
  const attForm = container.querySelector<HTMLFormElement>("#utv-att-form");
  const attFileInput = container.querySelector<HTMLInputElement>("#utv-att-file");
  const attUploadBtn = container.querySelector<HTMLButtonElement>("#utv-att-upload-btn");
  const attSection = attForm?.closest(".tfs-section");
  const attSectionTitle = attSection?.querySelector<HTMLElement>(".tfs-section-label");
  const attList = attSection?.querySelector<HTMLElement>(".att-list");

  attUploadBtn?.addEventListener("click", () => {
    attFileInput?.click();
  });

  attFileInput?.addEventListener("change", async () => {
    const file = attFileInput.files?.[0];
    if (!file || !attForm) return;
    const fd = new FormData();
    fd.append("file", file);
    attFileInput.value = "";

    const labelSpan = attUploadBtn?.querySelector("span");
    if (attUploadBtn) attUploadBtn.disabled = true;
    if (labelSpan) labelSpan.textContent = "Uploading…";

    try {
      const r = await fetch(`/api/app/tickets/${ticketId}/attachments`, { method: "POST", body: fd });
      if (r.ok) {
        const d = await r.json();
        attList?.querySelector(".l-empty")?.remove();
        if (d.attachment) {
          attList?.insertAdjacentHTML("afterbegin", renderAttachmentPillHtml(d.attachment));
          if (attSectionTitle && attList) {
            attSectionTitle.textContent = `Attachments (${attList.querySelectorAll(".att-pill").length})`;
          }
        }
        onInvalidateCache?.(ticketId);
      }
    } finally {
      if (attUploadBtn) attUploadBtn.disabled = false;
      if (labelSpan) labelSpan.textContent = "Upload";
    }
  });

  // Activity Send (0ms optimistic + iMessage/Telegram send animation)
  container.querySelector<HTMLFormElement>("#utv-comment-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const cForm = e.currentTarget;
    const bodyField = cForm.querySelector<HTMLTextAreaElement>("[name='body']");
    const internalCb = cForm.querySelector<HTMLInputElement>("input[name='isInternal']");
    const rawBody = String(bodyField?.value || "").trim();
    if (!rawBody) return;
    const isInternal = Boolean(internalCb?.checked);

    const safeHtml = rt ? rt.sanitize(rawBody) : esc(rawBody);
    const el = document.createElement("div");
    el.className = `tfs-act-comment is-just-sent ${isInternal ? "is-internal" : ""}`;
    el.dataset.actKind = "comment";
    el.dataset.actText = `you ${rawBody.replace(/<[^>]+>/g, " ")}`.toLowerCase();
    el.innerHTML = `
      <div class="tfs-act-comment-head">
        <strong>You</strong>
        <div class="tfs-act-comment-meta">
          ${isInternal ? `<span class="internal-badge">Internal note</span>` : ""}
          <time class="tfs-act-time">${fmtShort(new Date().toISOString())}</time>
        </div>
      </div>
      <div class="rt-view tfs-act-comment-body">${safeHtml}</div>
    `;
    feed?.appendChild(el);
    if (feed) feed.scrollTop = feed.scrollHeight;
    updateTabCount();

    if (rt && bodyField) rt.clearField(bodyField);
    else if (bodyField) bodyField.value = "";

    const r = await fetch(`/api/app/tickets/${ticketId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: rawBody, isInternal }),
    });
    if (r.ok) {
      onInvalidateCache?.(ticketId);
    } else {
      el.remove();
      updateTabCount();
    }
  });

  // Activity Search (comments only when searching)
  const searchBtn = container.querySelector<HTMLButtonElement>("#utv-act-search-btn");
  const searchBar = container.querySelector<HTMLElement>("#utv-act-search-bar");
  const searchInput = container.querySelector<HTMLInputElement>("#utv-act-search-input");

  const applyFilter = () => {
    const q = (searchInput?.value || "").trim().toLowerCase();
    feed?.querySelectorAll<HTMLElement>("[data-act-kind]").forEach((el) => {
      if (!q) {
        el.hidden = false;
      } else {
        const isComment = el.dataset.actKind === "comment";
        const matchText = (el.dataset.actText || "").includes(q);
        el.hidden = !(isComment && matchText);
      }
    });
  };

  searchBtn?.addEventListener("click", () => {
    if (!searchBar) return;
    if (currentMode === "panel" && activePanelTab !== "activity") {
      activePanelTab = "activity";
      if (ws) ws.dataset.panelTab = "activity";
      container.querySelectorAll(".tfs-panel-tab").forEach((t) => {
        t.classList.toggle("is-active", (t as HTMLElement).dataset.tab === "activity");
      });
      searchBar.hidden = false;
      searchBtn.classList.add("is-active");
      searchInput?.focus();
      return;
    }
    searchBar.hidden = !searchBar.hidden;
    searchBtn.classList.toggle("is-active", !searchBar.hidden);
    if (!searchBar.hidden) searchInput?.focus();
    else if (searchInput) {
      searchInput.value = "";
      applyFilter();
    }
  });
  searchInput?.addEventListener("input", applyFilter);
}

export function installTicketViewGlobal() {
  (window as any).AdaptifTicketView = { render: renderUnifiedTicketView };
}

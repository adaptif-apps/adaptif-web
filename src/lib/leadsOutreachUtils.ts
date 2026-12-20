const OUTREACH_DRAFTS_KEY = "adaptif_leads_outreach_drafts";

export interface OutreachDraftEntry {
  subject: string;
  body: string;
}

/** Loads a saved per-lead, per-channel outreach draft from localStorage (with sessionStorage fallback). */
export function loadOutreachDraftSession(leadId: string, channel: string): OutreachDraftEntry | null {
  if (!leadId) return null;
  try {
    const raw = localStorage.getItem(OUTREACH_DRAFTS_KEY) || sessionStorage.getItem(OUTREACH_DRAFTS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw);
    const entry = map?.[`${leadId}::${channel}`];
    if (!entry || typeof entry.body !== "string") return null;
    return { subject: String(entry.subject || ""), body: String(entry.body || "") };
  } catch {
    return null;
  }
}

/** Saves a per-lead, per-channel outreach draft to localStorage. */
export function saveOutreachDraftSession(
  leadId: string,
  channel: string,
  draft: OutreachDraftEntry
): void {
  if (!leadId) return;
  try {
    const raw = localStorage.getItem(OUTREACH_DRAFTS_KEY) || sessionStorage.getItem(OUTREACH_DRAFTS_KEY);
    const map = raw ? JSON.parse(raw) : {};
    map[`${leadId}::${channel}`] = {
      subject: String(draft.subject || ""),
      body: String(draft.body || ""),
    };
    localStorage.setItem(OUTREACH_DRAFTS_KEY, JSON.stringify(map));
  } catch {}
}

/** Clears a saved per-lead, per-channel draft after sending. */
export function clearOutreachDraftSession(leadId: string, channel: string): void {
  if (!leadId) return;
  try {
    const raw = localStorage.getItem(OUTREACH_DRAFTS_KEY) || sessionStorage.getItem(OUTREACH_DRAFTS_KEY);
    if (!raw) return;
    const map = JSON.parse(raw);
    delete map[`${leadId}::${channel}`];
    localStorage.setItem(OUTREACH_DRAFTS_KEY, JSON.stringify(map));
    sessionStorage.removeItem(OUTREACH_DRAFTS_KEY);
  } catch {}
}

const discardedDraftsMemory = new Map<string, OutreachDraftEntry>();

/** Discards a saved draft while keeping a 1-click undo copy in memory for this session. */
export function discardAndStashOutreachDraft(leadId: string, channel: string): OutreachDraftEntry | null {
  if (!leadId) return null;
  const existing = loadOutreachDraftSession(leadId, channel);
  if (existing) {
    discardedDraftsMemory.set(`${leadId}::${channel}`, existing);
  }
  clearOutreachDraftSession(leadId, channel);
  return existing;
}

/** Returns true if a discarded draft can be undone for this lead and channel. */
export function hasDiscardedOutreachDraft(leadId: string, channel: string): boolean {
  if (!leadId) return false;
  return discardedDraftsMemory.has(`${leadId}::${channel}`);
}

/** Restores the last discarded draft for this lead and channel back into localStorage. */
export function restoreDiscardedOutreachDraft(leadId: string, channel: string): OutreachDraftEntry | null {
  if (!leadId) return null;
  const key = `${leadId}::${channel}`;
  const entry = discardedDraftsMemory.get(key) || null;
  if (!entry) return null;
  discardedDraftsMemory.delete(key);
  saveOutreachDraftSession(leadId, channel, entry);
  return entry;
}

/** Returns true when the current Outreach Composer has enough info to send. */
export function canSendOutreachMessage(params: {
  channel: string;
  toValue: string;
  leadEmail: string;
  bodyPlain: string;
}): boolean {
  const hasBody = String(params.bodyPlain || "").trim().length > 0;
  if (!hasBody) return false;
  if (params.channel === "email") {
    const to = (params.toValue || params.leadEmail || "").trim();
    return to.includes("@");
  }
  return true;
}

/** Copies the formatted outreach message to clipboard and updates button label. */
export function copyOutreachMessageText(params: {
  channel: string;
  subject: string;
  plain: string;
  labelEl: HTMLElement | null;
}): void {
  const text =
    params.channel === "email" && params.subject
      ? `Subject: ${params.subject}\n\n${params.plain}`
      : params.plain;
  navigator.clipboard.writeText(text).catch(() => {});
  if (params.labelEl) {
    params.labelEl.textContent = "Copied";
    setTimeout(() => {
      if (params.labelEl) params.labelEl.textContent = "Copy Message";
    }, 1400);
  }
}

/** Formats a live character counter for WhatsApp or SMS outreach drafts. */
export function formatOutreachCharCounter(channel: string, text: string): string {
  const len = String(text || "").length;
  if (channel === "sms") {
    const segs = Math.max(1, Math.ceil(len / 160));
    return `${len} / 160 · ${segs} SMS`;
  }
  return `${len} ${len === 1 ? "char" : "chars"}`;
}

/** Updates the email verification status pill next to the Outreach Composer To field. */
export function syncRecipientEmailBadge(
  badgeEl: HTMLElement | null,
  emailStatus?: string
): void {
  if (!badgeEl) return;
  const st = String(emailStatus || "pending").toLowerCase();
  badgeEl.classList.remove("is-verified", "is-inferred", "is-pending");
  if (st === "verified") {
    badgeEl.textContent = "Verified";
    badgeEl.classList.add("is-verified");
  } else if (st === "inferred") {
    badgeEl.textContent = "Inferred";
    badgeEl.classList.add("is-inferred");
  } else {
    badgeEl.textContent = "Pending";
    badgeEl.classList.add("is-pending");
  }
}

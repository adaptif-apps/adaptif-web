const OUTREACH_DRAFTS_KEY = "adaptif_leads_outreach_drafts";

export interface OutreachDraftEntry {
  subject: string;
  body: string;
}

/** Loads a saved per-lead, per-channel outreach draft from sessionStorage. */
export function loadOutreachDraftSession(leadId: string, channel: string): OutreachDraftEntry | null {
  if (!leadId) return null;
  try {
    const raw = sessionStorage.getItem(OUTREACH_DRAFTS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw);
    const entry = map?.[`${leadId}::${channel}`];
    if (!entry || typeof entry.body !== "string") return null;
    return { subject: String(entry.subject || ""), body: String(entry.body || "") };
  } catch {
    return null;
  }
}

/** Saves a per-lead, per-channel outreach draft to sessionStorage. */
export function saveOutreachDraftSession(
  leadId: string,
  channel: string,
  draft: OutreachDraftEntry
): void {
  if (!leadId) return;
  try {
    const raw = sessionStorage.getItem(OUTREACH_DRAFTS_KEY);
    const map = raw ? JSON.parse(raw) : {};
    map[`${leadId}::${channel}`] = {
      subject: String(draft.subject || ""),
      body: String(draft.body || ""),
    };
    sessionStorage.setItem(OUTREACH_DRAFTS_KEY, JSON.stringify(map));
  } catch {}
}

/** Clears a saved per-lead, per-channel draft after sending. */
export function clearOutreachDraftSession(leadId: string, channel: string): void {
  if (!leadId) return;
  try {
    const raw = sessionStorage.getItem(OUTREACH_DRAFTS_KEY);
    if (!raw) return;
    const map = JSON.parse(raw);
    delete map[`${leadId}::${channel}`];
    sessionStorage.setItem(OUTREACH_DRAFTS_KEY, JSON.stringify(map));
  } catch {}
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

import { escapeHtml } from "./html";

function getResendConfig() {
  const resendKey =
    (import.meta.env.RESEND_API_KEY as string | undefined) ||
    process.env.RESEND_API_KEY ||
    "";
  const fromEmail =
    (import.meta.env.APP_FROM_EMAIL as string | undefined) ||
    process.env.APP_FROM_EMAIL ||
    (import.meta.env.ACADEMY_FROM_EMAIL as string | undefined) ||
    process.env.ACADEMY_FROM_EMAIL ||
    "Adaptif Workspace <onboarding@resend.dev>";
  const rawBase =
    (import.meta.env.APP_BASE_URL as string | undefined) ||
    process.env.APP_BASE_URL ||
    (import.meta.env.SITE_URL as string | undefined) ||
    process.env.SITE_URL ||
    "https://adaptif.co";
  const baseUrl = String(rawBase).replace(/\/+$/, "");
  return { resendKey, fromEmail, baseUrl };
}

export function isNotificationEmailConfigured(): boolean {
  return Boolean(getResendConfig().resendKey);
}

const KIND_LABELS: Record<string, string> = {
  assigned: "Ticket Assigned",
  mention: "Mention",
  comment: "New Comment",
  status: "Status Update",
  priority: "Priority Update",
  due_date: "Due Date Update",
  attachment: "New Attachment",
  created: "Ticket Created",
  chat_dm: "Direct Message",
  chat_room: "Chat Message",
};

export async function sendNotificationEmail(params: {
  toEmail: string;
  toName: string;
  title: string;
  body?: string;
  kind: string;
  brandName?: string | null;
  href: string;
}): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
  const { resendKey, fromEmail, baseUrl } = getResendConfig();
  if (!resendKey || !params.toEmail) {
    return { sent: false, skipped: true };
  }

  const kindLabel = KIND_LABELS[params.kind] || "Notification";
  const eyebrow = params.brandName
    ? `Adaptif Workspace · ${escapeHtml(params.brandName)} · ${escapeHtml(kindLabel)}`
    : `Adaptif Workspace · ${escapeHtml(kindLabel)}`;

  const actionUrl = params.href.startsWith("http")
    ? params.href
    : `${baseUrl}${params.href.startsWith("/") ? params.href : `/${params.href}`}`;
  const prefsUrl = `${baseUrl}/app/notifications/preferences`;

  const bodyBlock = params.body
    ? `<p style="margin:0 0 22px;padding:12px 14px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);border-radius:10px;font-size:14px;line-height:1.55;color:#cbd5e1;">${escapeHtml(params.body)}</p>`
    : "";

  const html = `
    <div style="background:#010307;color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:36px 24px;">
      <div style="max-width:560px;margin:0 auto;background:#04091a;border:1px solid rgba(72,200,255,0.28);border-radius:18px;padding:32px;">
        <p style="margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#48C8FF;">${eyebrow}</p>
        <h1 style="margin:0 0 14px;font-size:20px;line-height:1.35;color:#ffffff;">${escapeHtml(params.title)}</h1>
        ${bodyBlock}
        <a href="${escapeHtml(actionUrl)}" style="display:inline-block;background:#48C8FF;color:#02050e;font-weight:700;font-size:14px;text-decoration:none;padding:12px 22px;border-radius:999px;">
          Open in Adaptif App →
        </a>
        <p style="margin:24px 0 0;font-size:12px;color:#64748b;">
          You received this based on your notification settings.
          <a href="${escapeHtml(prefsUrl)}" style="color:#48C8FF;text-decoration:none;">Manage notification preferences</a>
        </p>
      </div>
    </div>
  `;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [params.toEmail],
        subject: params.title,
        html,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return { sent: false, error: errText || `HTTP ${res.status}` };
    }
    return { sent: true };
  } catch (err: any) {
    return { sent: false, error: err?.message || "Failed to send notification email" };
  }
}

import type { AppRole } from "./permissions";
import { escapeHtml } from "./html";

export async function sendAppInvitationEmail(params: {
  toEmail: string;
  toName: string;
  role: AppRole;
  clientName?: string | null;
  inviteUrl: string;
}): Promise<{ emailSent: boolean; emailError?: string }> {
  const { toEmail, toName, role, clientName, inviteUrl } = params;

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

  if (!resendKey) {
    return {
      emailSent: false,
      emailError: "RESEND_API_KEY is not configured (you can copy the invitation link manually).",
    };
  }

  const roleLabel =
    role === "admin" ? "Admin" : role === "employee" ? "Adaptif Team" : "Client";
  const brandLine = clientName
    ? `You have been invited to join <strong>${escapeHtml(clientName)}</strong> in Adaptif App.`
    : `You have been invited to join <strong>Adaptif App</strong>.`;

  const html = `
    <div style="background:#010307;color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:36px 24px;">
      <div style="max-width:560px;margin:0 auto;background:#04091a;border:1px solid rgba(72,200,255,0.28);border-radius:18px;padding:32px;">
        <p style="margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#48C8FF;">Adaptif Workspace · Invitation</p>
        <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;color:#ffffff;">Hi${toName ? `, ${escapeHtml(toName)}` : ""}</h1>
        <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#cbd5e1;">
          ${brandLine}
        </p>
        <p style="margin:0 0 24px;font-size:13px;color:#94a3b8;">
          Assigned role: <strong style="color:#f8fafc;">${roleLabel}</strong>
        </p>
        <a href="${inviteUrl}" style="display:inline-block;background:#48C8FF;color:#02050e;font-weight:700;font-size:14px;text-decoration:none;padding:13px 24px;border-radius:999px;">
          Accept invitation &amp; set up access →
        </a>
        <p style="margin:24px 0 0;font-size:12px;color:#64748b;word-break:break-all;">
          If the button doesn't work, copy this link:<br/>
          <a href="${inviteUrl}" style="color:#48C8FF;">${inviteUrl}</a>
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
        to: [toEmail],
        subject: clientName
          ? `Your access to ${clientName} — Adaptif App`
          : `Invitation to Adaptif App`,
        html,
      }),
    });

    if (res.ok) return { emailSent: true };
    const errText = await res.text();
    return { emailSent: false, emailError: errText || `HTTP ${res.status}` };
  } catch (err: any) {
    return { emailSent: false, emailError: err?.message || "Failed to send email" };
  }
}

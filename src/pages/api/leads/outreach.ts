import type { APIRoute } from "astro";
import type { LeadOutreachStatus } from "../../../data/leadsSample";
import { recordOutreachEvent, updateLeadOutreachStatus } from "../../../lib/leadsDb";

export const prerender = false;

const VALID_STATUSES = new Set<LeadOutreachStatus>([
  "new",
  "contacted",
  "replied",
  "interested",
  "bounced",
]);

export const POST: APIRoute = async ({ request }) => {
  try {
    const payload = await request.json();
    const leadId = String(payload?.leadId || "").trim();
    if (!leadId) {
      return new Response(JSON.stringify({ ok: false, error: "leadId is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const action = String(payload?.action || "send");

    if (action === "status") {
      const rawStatus = String(payload?.status || "new") as LeadOutreachStatus;
      const status = VALID_STATUSES.has(rawStatus) ? rawStatus : "new";
      const result = await updateLeadOutreachStatus(leadId, status);
      return new Response(JSON.stringify({ ok: true, ...result }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    const channel = payload?.channel === "whatsapp" ? "whatsapp" : "email";
    const templateId = String(payload?.templateId || "");
    const to = String(payload?.to || "").trim();
    const subject = String(payload?.subject || "").trim();
    const body = String(payload?.body || "").trim();

    let sentVia: "resend" | "mailto" | "whatsapp" = channel === "whatsapp" ? "whatsapp" : "mailto";
    const resendKey = process.env.RESEND_API_KEY || import.meta.env.RESEND_API_KEY;
    const resendFrom = process.env.RESEND_FROM_EMAIL || import.meta.env.RESEND_FROM_EMAIL || "Nestor <hello@adaptif.studio>";

    if (channel === "email" && resendKey && to && subject && body) {
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: resendFrom,
            to: [to],
            subject,
            text: body,
          }),
        });
        if (res.ok) {
          sentVia = "resend";
        }
      } catch {
        sentVia = "mailto";
      }
    }

    const result = await recordOutreachEvent({
      leadId,
      channel,
      templateId,
      subject,
      body,
      status: "contacted",
    });

    return new Response(JSON.stringify({ ok: true, sentVia, ...result }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ ok: false, error: err?.message || "Outreach action failed" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

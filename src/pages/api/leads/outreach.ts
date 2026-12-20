import type { APIRoute } from "astro";
import fs from "node:fs";
import path from "node:path";
import nodemailer from "nodemailer";
import type { LeadOutreachStatus } from "../../../data/leadsSample";
import {
  getLeadById,
  getOutreachMailboxesWithSecrets,
  getOutreachSignature,
  getScrapeSettings,
  listLeadOutreachLogs,
  markLeadKlaviyoSynced,
  recordLeadNoteEvent,
  updateLeadNoteEvent,
  deleteLeadNoteEvent,
  recordOutreachEvent,
  updateLeadOutreachStatus,
} from "../../../lib/leadsDb";
import { getKlaviyoConfig, syncLeadItemToKlaviyo } from "../../../lib/klaviyoDb";
import { getClickUpConfig, updateClickUpTaskPipeline } from "../../../lib/clickupDb";
import { buildOutreachEmailHtml, plainTextToRichHtml } from "../../../lib/leadsEmailTemplate";
import { renderSignatureNamePng } from "../../../lib/renderSignatureNamePng";

function getEmailCidAttachments() {
  const files = [
    { file: "adaptif-logo.png", cid: "adaptif-logo" },
    { file: "icon-ig.png", cid: "adaptif-icon-ig" },
    { file: "icon-fb.png", cid: "adaptif-icon-fb" },
    { file: "icon-x.png", cid: "adaptif-icon-x" },
    { file: "icon-be.png", cid: "adaptif-icon-be" },
  ];
  const attachments: Array<{ filename: string; buffer: Buffer; base64: string; cid: string }> = [];
  for (const item of files) {
    try {
      const fullPath = path.join(process.cwd(), "public", "email", item.file);
      const buffer = fs.readFileSync(fullPath);
      attachments.push({
        filename: item.file,
        buffer,
        base64: buffer.toString("base64"),
        cid: item.cid,
      });
    } catch {
      // Skip missing asset
    }
  }
  return attachments;
}

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  try {
    const leadId = String(url.searchParams.get("leadId") || "").trim();
    if (!leadId) {
      return new Response(JSON.stringify({ ok: false, error: "leadId is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }
    const logs = await listLeadOutreachLogs(leadId, 25);
    return new Response(JSON.stringify({ ok: true, logs }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ ok: false, error: err?.message || "Failed to load activity logs" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

const VALID_STATUSES = new Set<LeadOutreachStatus>([
  "new",
  "contacted",
  "called",
  "replied",
  "interested",
  "bounced",
]);

export const POST: APIRoute = async ({ request, locals }) => {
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
      const rawStatus = String(payload?.status || "new")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 32) as LeadOutreachStatus;
      const status = (rawStatus || "new") as LeadOutreachStatus;
      const result = await updateLeadOutreachStatus(leadId, status);

      let klaviyoAutoSynced = false;
      let clickupSynced = false;
      try {
        const [scrapeSettings, klaviyoCfg, clickupCfg] = await Promise.all([
          getScrapeSettings(),
          getKlaviyoConfig(),
          getClickUpConfig(),
        ]);
        const ks = scrapeSettings.klaviyoSync;
        const lead = await getLeadById(leadId);
        if (ks?.autoSyncEnabled && klaviyoCfg.apiKey && ks.triggerStatuses.includes(status)) {
          if (
            lead &&
            lead.email &&
            lead.email.includes("@") &&
            lead.fitScore >= (ks.minFitScore || 0) &&
            (!ks.verifiedOnly || lead.emailStatus === "verified")
          ) {
            await syncLeadItemToKlaviyo(lead, klaviyoCfg, ks.listId || klaviyoCfg.listId);
            await markLeadKlaviyoSynced(leadId);
            klaviyoAutoSynced = true;
          }
        }
        if (lead?.clickupTaskId && clickupCfg.apiToken) {
          const cuRes = await updateClickUpTaskPipeline(
            lead.clickupTaskId,
            status,
            clickupCfg,
            scrapeSettings.pipelineStatuses
          ).catch(() => ({ updated: false }));
          clickupSynced = Boolean(cuRes.updated);
        }
      } catch (kErr) {
        console.warn("[api/leads/outreach] CRM auto-sync skipped:", kErr);
      }

      return new Response(JSON.stringify({ ok: true, klaviyoAutoSynced, clickupSynced, ...result }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (action === "note") {
      const noteBody = String(payload?.body || "").trim();
      const noteType = payload?.noteType === "call" ? "call" : "note";
      if (!noteBody) {
        return new Response(JSON.stringify({ ok: false, error: "Note text is required" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
      const sessionUser = (locals as any)?.user;
      const authorName = String(
        payload?.authorName || sessionUser?.name || sessionUser?.email || ""
      ).trim();
      const log = await recordLeadNoteEvent({ leadId, noteType, body: noteBody, authorName });
      return new Response(JSON.stringify({ ok: true, log }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (action === "note-update") {
      const logId = String(payload?.logId || "").trim();
      const noteBody = String(payload?.body || "").trim();
      if (!logId || !noteBody) {
        return new Response(JSON.stringify({ ok: false, error: "logId and note text are required" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
      const log = await updateLeadNoteEvent({ leadId, logId, body: noteBody });
      if (!log) {
        return new Response(JSON.stringify({ ok: false, error: "Note not found" }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true, log }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (action === "note-delete") {
      const logId = String(payload?.logId || "").trim();
      if (!logId) {
        return new Response(JSON.stringify({ ok: false, error: "logId is required" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
      const deleted = await deleteLeadNoteEvent({ leadId, logId });
      return new Response(JSON.stringify({ ok: deleted }), {
        status: deleted ? 200 : 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    const channel =
      payload?.channel === "whatsapp"
        ? "whatsapp"
        : payload?.channel === "sms"
        ? "sms"
        : "email";
    const templateId = String(payload?.templateId || "");
    const mailboxId = String(payload?.mailboxId || "").trim();
    const fromOverride = String(payload?.from || "").trim();
    const to = String(payload?.to || "").trim();
    const subject = String(payload?.subject || "").trim();
    const body = String(payload?.body || "").trim();
    const bodyHtmlRaw = String(payload?.bodyHtml || "").trim();
    const signal = String(payload?.signal || "").trim();
    const ctaLabel = String(payload?.ctaLabel || "").trim();
    const ctaUrl = String(payload?.ctaUrl || "").trim();

    let sentVia: "gmail" | "resend" | "whatsapp" | "sms" = channel === "sms" ? "sms" : "whatsapp";

    if (channel === "email") {
      if (!to || !subject || !(body || bodyHtmlRaw)) {
        return new Response(
          JSON.stringify({
            ok: false,
            error: "Recipient, subject, and message body are required",
          }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }

      const mailboxes = await getOutreachMailboxesWithSecrets();
      const selectedMailbox =
        (mailboxId ? mailboxes.find((m) => m.id === mailboxId) : undefined) ||
        mailboxes[0];

      const gmailUser =
        selectedMailbox?.provider === "gmail"
          ? selectedMailbox.email
          : String(process.env.GMAIL_USER || import.meta.env.GMAIL_USER || "").trim();
      const gmailPass =
        selectedMailbox?.provider === "gmail"
          ? selectedMailbox.appPassword || ""
          : String(process.env.GMAIL_APP_PASSWORD || import.meta.env.GMAIL_APP_PASSWORD || "").trim();
      const resendKey =
        selectedMailbox?.provider === "resend"
          ? selectedMailbox.resendApiKey || ""
          : String(process.env.RESEND_API_KEY || import.meta.env.RESEND_API_KEY || "").trim();

      const effectiveFrom = selectedMailbox
        ? `${selectedMailbox.displayName} <${selectedMailbox.email}>`
        : fromOverride || (gmailUser ? `Valentina Lugo <${gmailUser}>` : "Valentina Lugo <hello@adaptif-lab.com>");

      const wantsGmail = selectedMailbox
        ? selectedMailbox.provider === "gmail"
        : /@gmail\.com/i.test(effectiveFrom) || Boolean(gmailUser && gmailPass && !resendKey);

      const attachments = getEmailCidAttachments();
      const savedSignature = await getOutreachSignature();
      const namePng = await renderSignatureNamePng(savedSignature.name);
      if (namePng) {
        attachments.push({
          filename: "adaptif-sig-name.png",
          buffer: namePng.buffer,
          base64: namePng.buffer.toString("base64"),
          cid: "adaptif-sig-name",
        });
      }

      const html = buildOutreachEmailHtml({
        bodyHtml: bodyHtmlRaw || plainTextToRichHtml(body),
        subject,
        signal,
        useCid: attachments.length > 0,
        useNameCid: Boolean(namePng),
        nameDisplayWidth: namePng?.displayWidth,
        ctaLabel,
        ctaUrl,
        signature: savedSignature,
      });

      if (wantsGmail) {
        if (!gmailUser || !gmailPass) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: "Add GMAIL_USER and GMAIL_APP_PASSWORD to .env.local to send via Gmail",
            }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }
        try {
          const transporter = nodemailer.createTransport({
            service: "gmail",
            auth: {
              user: gmailUser,
              pass: gmailPass,
            },
          });
          await transporter.sendMail({
            from: effectiveFrom,
            to,
            subject,
            text: body,
            html,
            attachments: attachments.map((a) => ({
              filename: a.filename,
              content: a.buffer,
              cid: a.cid,
            })),
          });
          sentVia = "gmail";
        } catch (e: any) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: `Gmail SMTP error: ${e?.message || "Failed to send"}`,
            }),
            { status: 502, headers: { "Content-Type": "application/json" } }
          );
        }
      } else {
        if (!resendKey) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: "Add GMAIL_USER + GMAIL_APP_PASSWORD (Gmail) or RESEND_API_KEY (custom domain) in .env.local",
            }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }
        try {
          const res = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${resendKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from: effectiveFrom,
              to: [to],
              subject,
              text: body,
              html,
              attachments:
                attachments.length > 0
                  ? attachments.map((a) => ({
                      filename: a.filename,
                      content: a.base64,
                      content_id: a.cid,
                    }))
                  : undefined,
            }),
          });
          if (res.ok) {
            sentVia = "resend";
          } else {
            const resendError = await res.text().catch(() => `HTTP ${res.status}`);
            return new Response(
              JSON.stringify({
                ok: false,
                error: `Resend error: ${resendError}`,
              }),
              { status: 502, headers: { "Content-Type": "application/json" } }
            );
          }
        } catch (e: any) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: e?.message || "Resend request failed",
            }),
            { status: 502, headers: { "Content-Type": "application/json" } }
          );
        }
      }
    }

    const sessionUser = (locals as any)?.user;
    const authorName = String(
      payload?.authorName || sessionUser?.name || sessionUser?.email || ""
    ).trim();
    const result = await recordOutreachEvent({
      leadId,
      channel,
      templateId,
      subject,
      body,
      status: "contacted",
      authorName,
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

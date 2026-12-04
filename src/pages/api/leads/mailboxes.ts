import type { APIRoute } from "astro";
import nodemailer from "nodemailer";
import {
  deleteOutreachMailbox,
  getOutreachMailboxes,
  saveOutreachMailbox,
  updateOutreachMailboxName,
} from "../../../lib/leadsDb";

export const prerender = false;

export const GET: APIRoute = async () => {
  try {
    const mailboxes = await getOutreachMailboxes();
    return new Response(JSON.stringify({ ok: true, mailboxes }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ ok: false, error: err?.message || "Failed to load mailboxes" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const displayName = String(body?.displayName || "").trim() || "Valentina Lugo";
    const email = String(body?.email || "").trim().toLowerCase();
    const provider = body?.provider === "resend" ? "resend" : "gmail";
    const appPassword = String(body?.appPassword || "").replace(/\s+/g, "");
    const resendApiKey = String(body?.resendApiKey || "").trim();

    if (!email || !email.includes("@")) {
      return new Response(JSON.stringify({ ok: false, error: "Valid email address is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (provider === "gmail") {
      if (!appPassword || appPassword.length < 8) {
        return new Response(JSON.stringify({ ok: false, error: "16-character Google App Password is required" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
      try {
        const transporter = nodemailer.createTransport({
          service: "gmail",
          auth: { user: email, pass: appPassword },
        });
        await transporter.verify();
      } catch (err: any) {
        return new Response(
          JSON.stringify({
            ok: false,
            error: `Could not verify Gmail login: ${err?.message || "Check email and App Password"}`,
          }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }
    } else if (!resendApiKey) {
      return new Response(JSON.stringify({ ok: false, error: "Resend API Key is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const mailboxes = await saveOutreachMailbox({
      displayName,
      email,
      provider,
      appPassword,
      resendApiKey,
    });

    return new Response(JSON.stringify({ ok: true, mailboxes, selectedId: mailboxes[0]?.id }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ ok: false, error: err?.message || "Failed to save mailbox" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

export const PATCH: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const id = String(body?.id || "").trim();
    const displayName = String(body?.displayName || "").trim();
    if (!id || !displayName) {
      return new Response(JSON.stringify({ ok: false, error: "Mailbox id and displayName are required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }
    const mailboxes = await updateOutreachMailboxName(id, displayName);
    return new Response(JSON.stringify({ ok: true, mailboxes }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ ok: false, error: err?.message || "Failed to update mailbox" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

export const DELETE: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const id = String(body?.id || "").trim();
    if (!id) {
      return new Response(JSON.stringify({ ok: false, error: "Mailbox id is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }
    const mailboxes = await deleteOutreachMailbox(id);
    return new Response(JSON.stringify({ ok: true, mailboxes }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ ok: false, error: err?.message || "Failed to remove mailbox" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

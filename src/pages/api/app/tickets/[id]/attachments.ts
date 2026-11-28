import type { APIRoute } from "astro";
import { put } from "@vercel/blob";
import { ensureAppSchema, getAppSql } from "../../../../../lib/app/db";
import { getAppSessionUser } from "../../../../../lib/app/auth";
import { canAccessClient } from "../../../../../lib/app/access";
import { logTicketActivity } from "../../../../../lib/app/activity";
import { emitTicketNotification } from "../../../../../lib/app/notifications";
import { optimizeUploadedFile } from "../../../../../lib/app/imageOptimize";

export const prerender = false;

const MAX_BYTES = 15 * 1024 * 1024; // 15 MB

export const POST: APIRoute = async ({ params, request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }

  const ticketId = Number(params.id);
  if (!ticketId) {
    return new Response(JSON.stringify({ error: "Invalid ID" }), { status: 400 });
  }

  const token =
    process.env.BLOB_READ_WRITE_TOKEN || import.meta.env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    return new Response(
      JSON.stringify({ error: "Missing BLOB_READ_WRITE_TOKEN for file uploads." }),
      { status: 500 }
    );
  }

  try {
    await ensureAppSchema();
    const sql = getAppSql();
    const tRows = await sql`SELECT client_id, title FROM app_tickets WHERE id = ${ticketId} LIMIT 1`;
    if (tRows.length === 0) {
      return new Response(JSON.stringify({ error: "Ticket not found" }), { status: 404 });
    }

    const allowed = await canAccessClient(user, Number(tRows[0].client_id));
    if (!allowed) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return new Response(JSON.stringify({ error: "No file received" }), { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return new Response(JSON.stringify({ error: "File exceeds 15 MB limit" }), {
        status: 400,
      });
    }

    const opt = await optimizeUploadedFile(file);
    const safeName = opt.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const blob = await put(`app-tickets/${ticketId}/${Date.now()}-${safeName}`, opt.body, {
      access: "public",
      contentType: opt.type,
      token,
    });

    const inserted = await sql`
      INSERT INTO app_ticket_attachments (ticket_id, uploaded_by, file_name, file_url, file_type, file_size)
      VALUES (${ticketId}, ${user.id}, ${opt.name}, ${blob.url}, ${opt.type}, ${opt.size})
      RETURNING *
    `;

    await logTicketActivity(sql, {
      ticketId,
      userId: user.id,
      action: "attachment",
      summary: `attached ${opt.name}`,
    });

    await emitTicketNotification(sql, {
      ticketId,
      actorId: user.id,
      kind: "attachment",
      bucket: "other",
      title: `${user.name} attached ${opt.name} to "${tRows[0].title || "Ticket"}"`,
    });

    return new Response(
      JSON.stringify({
        ok: true,
        attachment: {
          ...inserted[0],
          uploader_name: user.name,
        },
      }),
      { status: 201, headers: { "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || "Failed to upload file" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

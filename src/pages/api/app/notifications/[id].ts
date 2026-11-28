import type { APIRoute } from "astro";
import { ensureAppSchema, getAppSql } from "../../../../lib/app/db";
import { getAppSessionUser } from "../../../../lib/app/auth";

export const prerender = false;

export const PATCH: APIRoute = async ({ params, request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }

  const notifId = Number(params.id);
  if (!notifId) {
    return new Response(JSON.stringify({ error: "Invalid ID" }), { status: 400 });
  }

  try {
    const body = await request.json();
    await ensureAppSchema();
    const sql = getAppSql();

    const rows = await sql`
      SELECT * FROM app_notifications WHERE id = ${notifId} AND user_id = ${user.id} LIMIT 1
    `;
    const existing = rows[0];
    if (!existing) {
      return new Response(JSON.stringify({ error: "Notification not found" }), { status: 404 });
    }

    const isRead = typeof body?.isRead === "boolean" ? body.isRead : Boolean(existing.is_read);
    const isCleared =
      typeof body?.isCleared === "boolean" ? body.isCleared : Boolean(existing.is_cleared);
    const snoozedUntil =
      body?.snoozedUntil !== undefined ? body.snoozedUntil : existing.snoozed_until;

    await sql`
      UPDATE app_notifications
      SET is_read = ${isRead},
          is_cleared = ${isCleared},
          snoozed_until = ${snoozedUntil}
      WHERE id = ${notifId} AND user_id = ${user.id}
    `;

    if (body?.muteTicket === true && existing.entity_type === "ticket") {
      await sql`
        INSERT INTO app_ticket_watchers (ticket_id, user_id, muted)
        VALUES (${Number(existing.entity_id)}, ${user.id}, true)
        ON CONFLICT (ticket_id, user_id)
        DO UPDATE SET muted = true
      `;
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || "Error" }), { status: 500 });
  }
};

import type { APIRoute } from "astro";
import { ensureAppSchema, getAppSql } from "../../../../../lib/app/db";
import { getAppSessionUser } from "../../../../../lib/app/auth";
import { canAccessClient } from "../../../../../lib/app/access";
import { emitTicketNotification, autoWatchTicket } from "../../../../../lib/app/notifications";
import { extractMentionedUserIds } from "../../../../../lib/app/mentions";

export const prerender = false;

export const POST: APIRoute = async ({ params, request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }

  const ticketId = Number(params.id);
  if (!ticketId) {
    return new Response(JSON.stringify({ error: "Invalid ID" }), { status: 400 });
  }

  try {
    const body = await request.json();
    const text = String(body?.body || "").trim();
    if (!text) {
      return new Response(JSON.stringify({ error: "Comment cannot be empty" }), { status: 400 });
    }

    await ensureAppSchema();
    const sql = getAppSql();
    const tRows = await sql`
      SELECT t.client_id, t.title, t.is_internal_only, c.account_id
      FROM app_tickets t
      INNER JOIN app_clients c ON c.id = t.client_id
      WHERE t.id = ${ticketId}
      LIMIT 1
    `;
    if (tRows.length === 0) {
      return new Response(JSON.stringify({ error: "Ticket not found" }), { status: 404 });
    }

    const allowed = await canAccessClient(user, Number(tRows[0].client_id));
    if (!allowed) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
    }

    const isInternal = user.role !== "client" && Boolean(body?.isInternal);
    const inserted = await sql`
      INSERT INTO app_ticket_comments (ticket_id, user_id, body, is_internal)
      VALUES (${ticketId}, ${user.id}, ${text}, ${isInternal})
      RETURNING *
    `;

    await autoWatchTicket(sql, ticketId, user.id, "commented");

    const hideClients = isInternal || Boolean(tRows[0].is_internal_only);
    const cId = Number(tRows[0].client_id);
    const accId = tRows[0].account_id ? Number(tRows[0].account_id) : -1;
    const mentionCandidates = await sql`
      SELECT DISTINCT u.id, u.name, u.email, u.role
      FROM app_users u
      LEFT JOIN app_client_members cm ON cm.user_id = u.id AND cm.client_id = ${cId}
      LEFT JOIN app_account_members am ON am.user_id = u.id AND am.account_id = ${accId}
      WHERE u.is_active = true
        AND (${!hideClients} OR u.role <> 'client')
        AND (
          u.role IN ('admin', 'employee')
          OR cm.client_id IS NOT NULL
          OR am.account_id IS NOT NULL
        )
    `;
    const mentionedIds = extractMentionedUserIds(text, mentionCandidates as any[]);

    if (mentionedIds.length > 0) {
      await emitTicketNotification(sql, {
        ticketId,
        actorId: user.id,
        kind: "mention",
        bucket: "important",
        title: `${user.name} mentioned you in "${tRows[0].title || "Ticket"}"`,
        body: text,
        isInternal,
        targetUserIds: mentionedIds,
      });
    }

    await emitTicketNotification(sql, {
      ticketId,
      actorId: user.id,
      kind: "comment",
      bucket: "important",
      title: `${user.name} commented on "${tRows[0].title || "Ticket"}"`,
      body: text,
      isInternal,
      excludeUserIds: mentionedIds,
    });

    return new Response(
      JSON.stringify({
        ok: true,
        comment: {
          ...inserted[0],
          author_name: user.name,
          author_role: user.role,
        },
      }),
      { status: 201, headers: { "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || "Failed to post comment" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

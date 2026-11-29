import type { APIRoute } from "astro";
import { ensureAppSchema, getAppSql } from "../../../../lib/app/db";
import { getAppSessionUser } from "../../../../lib/app/auth";
import { canAccessClient } from "../../../../lib/app/access";
import { hasPermission } from "../../../../lib/app/permissions";
import { logTicketActivity } from "../../../../lib/app/activity";
import { emitTicketNotification, autoWatchTicket } from "../../../../lib/app/notifications";

export const prerender = false;

export const GET: APIRoute = async ({ request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }

  const url = new URL(request.url);
  const clientId = Number(url.searchParams.get("clientId"));
  if (!clientId) {
    return new Response(JSON.stringify({ error: "clientId is required" }), { status: 400 });
  }

  const allowed = await canAccessClient(user, clientId);
  if (!allowed) {
    return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
  }

  await ensureAppSchema();
  const sql = getAppSql();
  const showInternal = user.role !== "client" && hasPermission(user, "view_all_tickets");

  const [statuses, tickets, members] = await Promise.all([
    sql`
      SELECT id, name, slug, color, position
      FROM app_statuses
      WHERE client_id = ${clientId} OR client_id IS NULL
      ORDER BY position ASC, id ASC
    `,
    sql`
      SELECT t.*,
             u.name AS assignee_name,
             u.email AS assignee_email,
             COALESCE((
               SELECT json_agg(json_build_object('id', u2.id, 'name', u2.name, 'email', u2.email) ORDER BY u2.name ASC)
               FROM app_ticket_assignees ta
               INNER JOIN app_users u2 ON u2.id = ta.user_id
               WHERE ta.ticket_id = t.id
             ), '[]'::json) AS assignees,
             s.name AS status_name,
             s.color AS status_color,
             s.slug AS status_slug,
             (SELECT COUNT(*)::int FROM app_tickets st WHERE st.parent_ticket_id = t.id AND (${showInternal} OR st.is_internal_only = false)) AS sub_count,
             (SELECT COUNT(*)::int FROM app_tickets st JOIN app_statuses ss ON ss.id = st.status_id WHERE st.parent_ticket_id = t.id AND ss.slug IN ('done', 'completed', 'sent', 'published', 'cancelled') AND (${showInternal} OR st.is_internal_only = false)) AS sub_done_count,
             (SELECT COUNT(*)::int FROM app_ticket_checklist_items ci WHERE ci.ticket_id = t.id) AS checklist_total,
             (SELECT COUNT(*)::int FROM app_ticket_checklist_items ci WHERE ci.ticket_id = t.id AND ci.is_done = true) AS checklist_done,
             (SELECT COUNT(*)::int FROM app_ticket_attachments att WHERE att.ticket_id = t.id) AS attachment_count,
             (SELECT COUNT(*)::int FROM app_ticket_comments cmt WHERE cmt.ticket_id = t.id AND (${user.role !== "client"} OR cmt.is_internal = false)) AS comment_count
      FROM app_tickets t
      LEFT JOIN app_users u ON u.id = t.assignee_id
      LEFT JOIN app_statuses s ON s.id = t.status_id
      WHERE t.client_id = ${clientId}
        AND (${showInternal} OR t.is_internal_only = false)
      ORDER BY t.position ASC, t.created_at DESC
    `,
    sql`
      SELECT DISTINCT u.id, u.name, u.email, u.role
      FROM app_users u
      LEFT JOIN app_client_members cm ON cm.user_id = u.id AND cm.client_id = ${clientId}
      WHERE u.is_active = true
        AND (cm.client_id IS NOT NULL OR u.role IN ('admin', 'employee'))
      ORDER BY u.name ASC
    `,
  ]);

  return new Response(JSON.stringify({ statuses, tickets, members }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

export const POST: APIRoute = async ({ request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  if (!hasPermission(user, "create_tickets")) {
    return new Response(JSON.stringify({ error: "Forbidden" }), {
      status: 403,
    });
  }

  try {
    const body = await request.json();
    const clientId = Number(body?.clientId);
    const parentTicketId = body?.parentTicketId ? Number(body.parentTicketId) : null;
    const title = String(body?.title || "").trim();
    const description = String(body?.description || "").trim();
    const priority = ["low", "medium", "high", "urgent"].includes(String(body?.priority))
      ? String(body.priority)
      : "medium";
    const rawAssigneeIds: number[] = Array.isArray(body?.assigneeIds)
      ? Array.from(new Set(body.assigneeIds.map((x: unknown) => Number(x)).filter((n: number) => Number.isFinite(n) && n > 0)))
      : body?.assigneeId
        ? [Number(body.assigneeId)]
        : [];
    const assigneeId = rawAssigneeIds[0] ?? null;
    const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
    const startDate = body?.startDate ? String(body.startDate).slice(0, 10) : null;
    const dueDate = body?.dueDate ? String(body.dueDate).slice(0, 10) : null;
    const startTime = startDate && TIME_RE.test(String(body?.startTime || "")) ? String(body.startTime) : "";
    const dueTime = dueDate && TIME_RE.test(String(body?.dueTime || "")) ? String(body.dueTime) : "";
    const isInternalOnly =
      user.role !== "client" && Boolean(body?.isInternalOnly);

    if (!clientId || !title) {
      return new Response(
        JSON.stringify({ error: "clientId and title are required" }),
        { status: 400 }
      );
    }

    const allowed = await canAccessClient(user, clientId);
    if (!allowed) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
    }

    await ensureAppSchema();
    const sql = getAppSql();

    let statusId = body?.statusId ? Number(body.statusId) : null;
    if (!statusId) {
      const def = await sql`
        SELECT id FROM app_statuses
        WHERE client_id = ${clientId} OR client_id IS NULL
        ORDER BY position ASC, id ASC
        LIMIT 1
      `;
      statusId = def[0] ? Number(def[0].id) : null;
    }

    const posRows = await sql`
      SELECT COALESCE(MAX(position), 0) + 1000 AS next_pos
      FROM app_tickets
      WHERE client_id = ${clientId} AND status_id = ${statusId}
    `;
    const position = Number(posRows[0]?.next_pos || 1000);

    const inserted = await sql`
      INSERT INTO app_tickets (
        client_id, parent_ticket_id, status_id, title, description,
        priority, assignee_id, created_by, start_date, due_date, start_time, due_time, position, is_internal_only
      )
      VALUES (
        ${clientId}, ${parentTicketId}, ${statusId}, ${title}, ${description},
        ${priority}, ${assigneeId}, ${user.id}, ${startDate}, ${dueDate}, ${startTime}, ${dueTime}, ${position}, ${isInternalOnly}
      )
      RETURNING *
    `;

    const newTicket = inserted[0];
    let assignees: any[] = [];
    if (newTicket) {
      const tid = Number(newTicket.id);
      for (const uid of rawAssigneeIds) {
        await sql`
          INSERT INTO app_ticket_assignees (ticket_id, user_id)
          VALUES (${tid}, ${uid})
          ON CONFLICT (ticket_id, user_id) DO NOTHING
        `;
      }
      if (rawAssigneeIds.length > 0) {
        assignees = await sql`
          SELECT id, name, email FROM app_users WHERE id = ANY(${rawAssigneeIds}::int[]) ORDER BY name ASC
        `;
      }
      await logTicketActivity(sql, {
        ticketId: tid,
        userId: user.id,
        action: parentTicketId ? "subticket_created" : "created",
        summary: parentTicketId ? `created sub-ticket "${title}"` : `created this ticket`,
        isInternal: isInternalOnly,
      });
      if (parentTicketId) {
        await logTicketActivity(sql, {
          ticketId: parentTicketId,
          userId: user.id,
          action: "subticket_added",
          summary: `added sub-ticket "${title}"`,
          isInternal: isInternalOnly,
        });
      }
      await autoWatchTicket(sql, tid, user.id, "created");
      if (rawAssigneeIds.length > 0) {
        await emitTicketNotification(sql, {
          ticketId: tid,
          actorId: user.id,
          kind: "assigned",
          bucket: "important",
          title: `${user.name} assigned you to "${title}"`,
          body: description,
          isInternal: isInternalOnly,
          targetUserIds: rawAssigneeIds,
        });
      }
    }

    return new Response(JSON.stringify({ ok: true, ticket: { ...newTicket, assignees } }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || "Failed to create ticket" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

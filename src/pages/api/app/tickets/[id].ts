import type { APIRoute } from "astro";
import { ensureAppSchema, getAppSql } from "../../../../lib/app/db";
import { getAppSessionUser } from "../../../../lib/app/auth";
import { canAccessClient } from "../../../../lib/app/access";
import { hasPermission } from "../../../../lib/app/permissions";
import { logTicketActivity } from "../../../../lib/app/activity";
import { emitTicketNotification } from "../../../../lib/app/notifications";

export const prerender = false;

export const GET: APIRoute = async ({ params, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }

  const ticketId = Number(params.id);
  if (!ticketId) {
    return new Response(JSON.stringify({ error: "Invalid ID" }), { status: 400 });
  }

  await ensureAppSchema();
  const sql = getAppSql();
  const rows = await sql`
    SELECT t.*,
           u.name AS assignee_name,
           s.name AS status_name,
           s.color AS status_color,
           c.name AS client_name,
           c.slug AS client_slug,
           c.website_url AS client_website_url,
           acc.name AS account_name,
           acc.slug AS account_slug,
           cr.id AS brand_chat_room_id
    FROM app_tickets t
    LEFT JOIN app_users u ON u.id = t.assignee_id
    LEFT JOIN app_statuses s ON s.id = t.status_id
    LEFT JOIN app_clients c ON c.id = t.client_id
    LEFT JOIN app_client_accounts acc ON acc.id = c.account_id
    LEFT JOIN LATERAL (
      SELECT id FROM app_chat_rooms
      WHERE client_id = t.client_id AND type = 'client'
      ORDER BY id ASC
      LIMIT 1
    ) cr ON true
    WHERE t.id = ${ticketId}
    LIMIT 1
  `;
  const ticket = rows[0];
  if (!ticket) {
    return new Response(JSON.stringify({ error: "Ticket not found" }), { status: 404 });
  }

  const allowed = await canAccessClient(user, Number(ticket.client_id));
  const showInternal = user.role !== "client" && hasPermission(user, "view_all_tickets");
  if (!allowed || (ticket.is_internal_only && !showInternal)) {
    return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
  }

  const [subTickets, comments, attachments, activity, assignees, checklistItems] = await Promise.all([
    sql`
      SELECT t.*, u.name AS assignee_name, s.name AS status_name, s.color AS status_color, s.slug AS status_slug
      FROM app_tickets t
      LEFT JOIN app_users u ON u.id = t.assignee_id
      LEFT JOIN app_statuses s ON s.id = t.status_id
      WHERE t.parent_ticket_id = ${ticketId}
        AND (${showInternal} OR t.is_internal_only = false)
      ORDER BY t.position ASC, t.created_at ASC
    `,
    sql`
      SELECT c.*, u.name AS author_name, u.role AS author_role
      FROM app_ticket_comments c
      LEFT JOIN app_users u ON u.id = c.user_id
      WHERE c.ticket_id = ${ticketId}
        AND (${user.role !== "client"} OR c.is_internal = false)
      ORDER BY c.created_at ASC
    `,
    sql`
      SELECT a.*, u.name AS uploader_name
      FROM app_ticket_attachments a
      LEFT JOIN app_users u ON u.id = a.uploaded_by
      WHERE a.ticket_id = ${ticketId}
      ORDER BY a.created_at DESC
    `,
    sql`
      SELECT act.*, u.name AS actor_name, u.role AS actor_role
      FROM app_ticket_activity act
      LEFT JOIN app_users u ON u.id = act.user_id
      WHERE act.ticket_id = ${ticketId}
        AND (${user.role !== "client"} OR act.is_internal = false)
      ORDER BY act.created_at ASC
    `,
    sql`
      SELECT u.id, u.name, u.email
      FROM app_ticket_assignees ta
      INNER JOIN app_users u ON u.id = ta.user_id
      WHERE ta.ticket_id = ${ticketId}
      ORDER BY u.name ASC
    `,
    sql`
      SELECT *
      FROM app_ticket_checklist_items
      WHERE ticket_id = ${ticketId}
      ORDER BY position ASC, id ASC
    `,
  ]);

  return new Response(
    JSON.stringify({ ticket: { ...ticket, assignees }, subTickets, comments, attachments, activity, checklistItems }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
};

export const PATCH: APIRoute = async ({ params, request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  if (!hasPermission(user, "edit_tickets")) {
    return new Response(JSON.stringify({ error: "Forbidden" }), {
      status: 403,
    });
  }

  const ticketId = Number(params.id);
  if (!ticketId) {
    return new Response(JSON.stringify({ error: "Invalid ID" }), { status: 400 });
  }

  try {
    await ensureAppSchema();
    const sql = getAppSql();
    const existingRows = await sql`
      SELECT * FROM app_tickets WHERE id = ${ticketId} LIMIT 1
    `;
    const existing = existingRows[0];
    if (!existing) {
      return new Response(JSON.stringify({ error: "Ticket not found" }), { status: 404 });
    }

    const allowed = await canAccessClient(user, Number(existing.client_id));
    if (!allowed) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
    }

    const body = await request.json();
    const title = body?.title !== undefined ? String(body.title).trim() : String(existing.title);
    const description =
      body?.description !== undefined ? String(body.description) : String(existing.description);
    const statusId =
      body?.statusId !== undefined ? (body.statusId ? Number(body.statusId) : null) : existing.status_id;
    const priority =
      body?.priority !== undefined && ["low", "medium", "high", "urgent"].includes(String(body.priority))
        ? String(body.priority)
        : String(existing.priority);
    const existingAssigneesRows = await sql`
      SELECT user_id FROM app_ticket_assignees WHERE ticket_id = ${ticketId}
    `;
    const prevAssigneeIds = existingAssigneesRows.map((r: any) => Number(r.user_id));

    let nextAssigneeIds = prevAssigneeIds;
    if (Array.isArray(body?.assigneeIds)) {
      nextAssigneeIds = Array.from(
        new Set(body.assigneeIds.map((x: unknown) => Number(x)).filter((n: number) => Number.isFinite(n) && n > 0))
      );
    } else if (body?.assigneeId !== undefined) {
      nextAssigneeIds = body.assigneeId ? [Number(body.assigneeId)] : [];
    }
    const assigneeId = nextAssigneeIds[0] ?? null;

    const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
    const startDate =
      body?.startDate !== undefined
        ? (body.startDate ? String(body.startDate).slice(0, 10) : null)
        : existing.start_date;
    const dueDate =
      body?.dueDate !== undefined
        ? (body.dueDate ? String(body.dueDate).slice(0, 10) : null)
        : existing.due_date;
    const startTime = startDate
      ? body?.startTime !== undefined
        ? TIME_RE.test(String(body.startTime || ""))
          ? String(body.startTime)
          : ""
        : String(existing.start_time || "")
      : "";
    const dueTime = dueDate
      ? body?.dueTime !== undefined
        ? TIME_RE.test(String(body.dueTime || ""))
          ? String(body.dueTime)
          : ""
        : String(existing.due_time || "")
      : "";
    const position =
      typeof body?.position === "number" ? body.position : Number(existing.position);
    const isInternalOnly =
      user.role !== "client" && typeof body?.isInternalOnly === "boolean"
        ? body.isInternalOnly
        : Boolean(existing.is_internal_only);

    let nextLinks = Array.isArray(existing.links) ? existing.links : [];
    if (Array.isArray(body?.links)) {
      nextLinks = body.links
        .map((item: any) => {
          const label = String(item?.label || "").trim().slice(0, 60);
          let url = String(item?.url || "").trim().slice(0, 500);
          if (!label || !url) return null;
          if (!/^https?:\/\//i.test(url) && !url.startsWith("/")) {
            url = `https://${url}`;
          }
          return { label, url };
        })
        .filter(Boolean)
        .slice(0, 30);
    }

    const updated = await sql`
      UPDATE app_tickets
      SET title = ${title || existing.title},
          description = ${description},
          status_id = ${statusId},
          priority = ${priority},
          assignee_id = ${assigneeId},
          start_date = ${startDate},
          due_date = ${dueDate},
          start_time = ${startTime},
          due_time = ${dueTime},
          position = ${position},
          is_internal_only = ${isInternalOnly},
          links = ${JSON.stringify(nextLinks)}::jsonb,
          updated_at = NOW()
      WHERE id = ${ticketId}
      RETURNING *
    `;

    const assigneesChanged =
      Array.isArray(body?.assigneeIds) || body?.assigneeId !== undefined
        ? prevAssigneeIds.slice().sort().join(",") !== nextAssigneeIds.slice().sort().join(",")
        : false;

    if (assigneesChanged) {
      await sql`DELETE FROM app_ticket_assignees WHERE ticket_id = ${ticketId}`;
      for (const uid of nextAssigneeIds) {
        await sql`
          INSERT INTO app_ticket_assignees (ticket_id, user_id)
          VALUES (${ticketId}, ${uid})
          ON CONFLICT (ticket_id, user_id) DO NOTHING
        `;
      }
    }

    const updatedAssignees = nextAssigneeIds.length
      ? await sql`SELECT id, name, email FROM app_users WHERE id = ANY(${nextAssigneeIds}::int[]) ORDER BY name ASC`
      : [];

    // Log human-readable activity changes
    if (Number(existing.status_id) !== Number(statusId)) {
      const [oldSt, newSt] = await Promise.all([
        existing.status_id ? sql`SELECT name FROM app_statuses WHERE id = ${Number(existing.status_id)} LIMIT 1` : [],
        statusId ? sql`SELECT name FROM app_statuses WHERE id = ${Number(statusId)} LIMIT 1` : [],
      ]);
      const fromName = oldSt[0]?.name || "None";
      const toName = newSt[0]?.name || "None";
      await logTicketActivity(sql, {
        ticketId,
        userId: user.id,
        action: "status",
        summary: `changed status from ${fromName} to ${toName}`,
      });
      await emitTicketNotification(sql, {
        ticketId,
        actorId: user.id,
        kind: "status",
        bucket: "other",
        title: `${user.name} moved "${title || existing.title}" to ${toName}`,
        body: `Status changed from ${fromName} to ${toName}`,
        isInternal: isInternalOnly,
      });
    }
    if (String(existing.priority) !== String(priority)) {
      await logTicketActivity(sql, {
        ticketId,
        userId: user.id,
        action: "priority",
        summary: `changed priority from ${existing.priority} to ${priority}`,
      });
      await emitTicketNotification(sql, {
        ticketId,
        actorId: user.id,
        kind: "priority",
        bucket: "other",
        title: `${user.name} set priority of "${title || existing.title}" to ${priority}`,
        isInternal: isInternalOnly,
      });
    }
    if (assigneesChanged) {
      const prevSet = new Set(prevAssigneeIds);
      const newlyAdded = nextAssigneeIds.filter((uid) => !prevSet.has(uid));
      const namesList = updatedAssignees.map((u: any) => u.name).join(", ");
      await logTicketActivity(sql, {
        ticketId,
        userId: user.id,
        action: "assignee",
        summary: namesList ? `set assignees to ${namesList}` : `unassigned ticket`,
      });
      if (newlyAdded.length > 0) {
        await emitTicketNotification(sql, {
          ticketId,
          actorId: user.id,
          kind: "assigned",
          bucket: "important",
          title: `${user.name} assigned you to "${title || existing.title}"`,
          isInternal: isInternalOnly,
          targetUserIds: newlyAdded,
        });
      }
    }
    const oldStart = existing.start_date ? String(existing.start_date).slice(0, 10) : "";
    const newStart = startDate ? String(startDate).slice(0, 10) : "";
    if (oldStart !== newStart || String(existing.start_time || "") !== String(startTime || "")) {
      await logTicketActivity(sql, {
        ticketId,
        userId: user.id,
        action: "start_date",
        summary: newStart ? `set start date to ${newStart}${startTime ? ` ${startTime}` : ""}` : `cleared start date`,
      });
    }
    const oldDue = existing.due_date ? String(existing.due_date).slice(0, 10) : "";
    const newDue = dueDate ? String(dueDate).slice(0, 10) : "";
    if (oldDue !== newDue || String(existing.due_time || "") !== String(dueTime || "")) {
      await logTicketActivity(sql, {
        ticketId,
        userId: user.id,
        action: "due_date",
        summary: newDue ? `set due date to ${newDue}${dueTime ? ` ${dueTime}` : ""}` : `cleared due date`,
      });
      await emitTicketNotification(sql, {
        ticketId,
        actorId: user.id,
        kind: "due_date",
        bucket: "other",
        title: newDue
          ? `${user.name} set due date of "${title || existing.title}" to ${newDue}${dueTime ? ` ${dueTime}` : ""}`
          : `${user.name} cleared due date of "${title || existing.title}"`,
        isInternal: isInternalOnly,
      });
    }
    if (title && String(existing.title) !== String(title)) {
      await logTicketActivity(sql, {
        ticketId,
        userId: user.id,
        action: "title",
        summary: `renamed ticket to "${title}"`,
      });
    }
    if (body?.description !== undefined && String(existing.description || "") !== String(description || "")) {
      await logTicketActivity(sql, {
        ticketId,
        userId: user.id,
        action: "description",
        summary: `updated the description`,
      });
    }

    return new Response(JSON.stringify({ ok: true, ticket: { ...updated[0], assignees: updatedAssignees } }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || "Failed to update ticket" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

export const DELETE: APIRoute = async ({ params, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  if (!hasPermission(user, "delete_tickets")) {
    return new Response(JSON.stringify({ error: "Forbidden" }), {
      status: 403,
    });
  }

  const ticketId = Number(params.id);
  if (!ticketId) {
    return new Response(JSON.stringify({ error: "Invalid ID" }), { status: 400 });
  }

  await ensureAppSchema();
  const sql = getAppSql();
  const existing = await sql`SELECT client_id FROM app_tickets WHERE id = ${ticketId} LIMIT 1`;
  if (existing.length === 0) {
    return new Response(JSON.stringify({ error: "Ticket not found" }), { status: 404 });
  }

  const allowed = await canAccessClient(user, Number(existing[0].client_id));
  if (!allowed) {
    return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
  }

  await sql`DELETE FROM app_tickets WHERE id = ${ticketId}`;
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

import type { APIRoute } from "astro";
import { ensureAppSchema, getAppSql } from "../../../../../lib/app/db";
import { getAppSessionUser } from "../../../../../lib/app/auth";
import { canAccessClient } from "../../../../../lib/app/access";
import { hasPermission } from "../../../../../lib/app/permissions";
import { logTicketActivity } from "../../../../../lib/app/activity";

export const prerender = false;

export const POST: APIRoute = async ({ params, request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  if (!hasPermission(user, "edit_tickets")) {
    return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
  }

  const ticketId = Number(params.id);
  if (!ticketId) {
    return new Response(JSON.stringify({ error: "Invalid ticket ID" }), { status: 400 });
  }

  try {
    const body = await request.json();
    const title = String(body?.title || "").trim().slice(0, 200);
    if (!title) {
      return new Response(JSON.stringify({ error: "Checklist item title is required" }), { status: 400 });
    }

    await ensureAppSchema();
    const sql = getAppSql();
    const tRows = await sql`SELECT client_id, is_internal_only FROM app_tickets WHERE id = ${ticketId} LIMIT 1`;
    if (!tRows[0]) {
      return new Response(JSON.stringify({ error: "Ticket not found" }), { status: 404 });
    }
    const allowed = await canAccessClient(user, Number(tRows[0].client_id));
    if (!allowed) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
    }

    const posRows = await sql`
      SELECT COALESCE(MAX(position), 0) + 1000 AS next_pos
      FROM app_ticket_checklist_items
      WHERE ticket_id = ${ticketId}
    `;
    const position = Number(posRows[0]?.next_pos || 1000);

    const inserted = await sql`
      INSERT INTO app_ticket_checklist_items (ticket_id, title, is_done, position, created_by)
      VALUES (${ticketId}, ${title}, false, ${position}, ${user.id})
      RETURNING *
    `;

    await logTicketActivity(sql, {
      ticketId,
      userId: user.id,
      action: "checklist",
      summary: `added checklist item "${title}"`,
      isInternal: Boolean(tRows[0].is_internal_only),
    });

    return new Response(JSON.stringify({ ok: true, item: inserted[0] }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || "Failed to add item" }), { status: 500 });
  }
};

export const PATCH: APIRoute = async ({ params, request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  if (!hasPermission(user, "edit_tickets")) {
    return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
  }

  const ticketId = Number(params.id);
  if (!ticketId) {
    return new Response(JSON.stringify({ error: "Invalid ticket ID" }), { status: 400 });
  }

  try {
    const body = await request.json();
    const itemId = Number(body?.itemId);
    if (!itemId) {
      return new Response(JSON.stringify({ error: "itemId is required" }), { status: 400 });
    }

    await ensureAppSchema();
    const sql = getAppSql();
    const tRows = await sql`SELECT client_id FROM app_tickets WHERE id = ${ticketId} LIMIT 1`;
    if (!tRows[0]) {
      return new Response(JSON.stringify({ error: "Ticket not found" }), { status: 404 });
    }
    const allowed = await canAccessClient(user, Number(tRows[0].client_id));
    if (!allowed) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
    }

    const existing = await sql`
      SELECT * FROM app_ticket_checklist_items
      WHERE id = ${itemId} AND ticket_id = ${ticketId}
      LIMIT 1
    `;
    if (!existing[0]) {
      return new Response(JSON.stringify({ error: "Item not found" }), { status: 404 });
    }

    const isDone = typeof body?.isDone === "boolean" ? body.isDone : Boolean(existing[0].is_done);
    const title = body?.title !== undefined ? String(body.title).trim().slice(0, 200) || String(existing[0].title) : String(existing[0].title);

    const updated = await sql`
      UPDATE app_ticket_checklist_items
      SET is_done = ${isDone}, title = ${title}
      WHERE id = ${itemId} AND ticket_id = ${ticketId}
      RETURNING *
    `;

    return new Response(JSON.stringify({ ok: true, item: updated[0] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || "Failed to update item" }), { status: 500 });
  }
};

export const DELETE: APIRoute = async ({ params, request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  if (!hasPermission(user, "edit_tickets")) {
    return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
  }

  const ticketId = Number(params.id);
  const url = new URL(request.url);
  const itemId = Number(url.searchParams.get("itemId"));
  if (!ticketId || !itemId) {
    return new Response(JSON.stringify({ error: "Invalid ID" }), { status: 400 });
  }

  await ensureAppSchema();
  const sql = getAppSql();
  const tRows = await sql`SELECT client_id FROM app_tickets WHERE id = ${ticketId} LIMIT 1`;
  if (!tRows[0]) {
    return new Response(JSON.stringify({ error: "Ticket not found" }), { status: 404 });
  }
  const allowed = await canAccessClient(user, Number(tRows[0].client_id));
  if (!allowed) {
    return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
  }

  await sql`
    DELETE FROM app_ticket_checklist_items
    WHERE id = ${itemId} AND ticket_id = ${ticketId}
  `;

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

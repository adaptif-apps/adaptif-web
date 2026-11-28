import type { APIRoute } from "astro";
import { ensureAppSchema, getAppSql } from "../../../../lib/app/db";
import { getAppSessionUser } from "../../../../lib/app/auth";
import { canAccessClient } from "../../../../lib/app/access";
import { verifyChatRoomAccess } from "../../../../lib/app/chatAccess";

export const prerender = false;

export const GET: APIRoute = async ({ request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }

  const url = new URL(request.url);
  const ticketId = Number(url.searchParams.get("ticketId") || 0);
  const roomId = Number(url.searchParams.get("roomId") || 0);
  const internalFlag = url.searchParams.get("internal") === "1" && user.role !== "client";

  await ensureAppSchema();
  const sql = getAppSql();

  if (ticketId) {
    const tRows = await sql`
      SELECT t.client_id, t.is_internal_only, c.account_id
      FROM app_tickets t
      INNER JOIN app_clients c ON c.id = t.client_id
      WHERE t.id = ${ticketId}
      LIMIT 1
    `;
    const ticket = tRows[0];
    if (!ticket) {
      return new Response(JSON.stringify({ users: [] }), { status: 200 });
    }
    const allowed = await canAccessClient(user, Number(ticket.client_id));
    if (!allowed) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
    }

    const hideClients = internalFlag || Boolean(ticket.is_internal_only);
    const clientId = Number(ticket.client_id);
    const accountId = ticket.account_id ? Number(ticket.account_id) : -1;

    const users = await sql`
      SELECT DISTINCT u.id, u.name, u.email, u.role
      FROM app_users u
      LEFT JOIN app_client_members cm ON cm.user_id = u.id AND cm.client_id = ${clientId}
      LEFT JOIN app_account_members am ON am.user_id = u.id AND am.account_id = ${accountId}
      WHERE u.is_active = true
        AND (${!hideClients} OR u.role <> 'client')
        AND (
          u.role IN ('admin', 'employee')
          OR cm.client_id IS NOT NULL
          OR am.account_id IS NOT NULL
        )
      ORDER BY u.name ASC
    `;

    return new Response(JSON.stringify({ users }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (roomId) {
    const room = await verifyChatRoomAccess(user, roomId);
    if (!room) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
    }

    const users = await sql`
      SELECT DISTINCT u.id, u.name, u.email, u.role
      FROM app_users u
      LEFT JOIN app_chat_members cm ON cm.user_id = u.id AND cm.room_id = ${roomId}
      WHERE u.is_active = true
        AND (${!internalFlag} OR u.role <> 'client')
        AND (cm.room_id IS NOT NULL OR (${internalFlag} AND u.role IN ('admin', 'employee')))
      ORDER BY u.name ASC
    `;

    return new Response(JSON.stringify({ users }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  const users = await sql`
    SELECT id, name, email, role
    FROM app_users
    WHERE is_active = true AND role IN ('admin', 'employee')
    ORDER BY name ASC
  `;

  return new Response(JSON.stringify({ users }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

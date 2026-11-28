import type { APIRoute } from "astro";
import { ensureAppSchema, getAppSql } from "../../../../../lib/app/db";
import { getAppSessionUser } from "../../../../../lib/app/auth";
import { canAccessClient } from "../../../../../lib/app/access";
import { hasPermission } from "../../../../../lib/app/permissions";

export const prerender = false;

async function getTicketForWatcher(sql: any, user: any, ticketId: number) {
  const rows = await sql`
    SELECT id, client_id, is_internal_only
    FROM app_tickets
    WHERE id = ${ticketId}
    LIMIT 1
  `;
  const ticket = rows[0];
  if (!ticket) return { status: 404 as const, ticket: null };

  const allowed = await canAccessClient(user, Number(ticket.client_id));
  const showInternal = user.role !== "client" && hasPermission(user, "view_all_tickets");
  if (!allowed || (ticket.is_internal_only && !showInternal)) {
    return { status: 403 as const, ticket: null };
  }
  return { status: 200 as const, ticket };
}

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
  const check = await getTicketForWatcher(sql, user, ticketId);
  if (!check.ticket) {
    return new Response(JSON.stringify({ error: "Forbidden or not found" }), { status: check.status });
  }

  const [selfRows, countRows] = await Promise.all([
    sql`
      SELECT muted FROM app_ticket_watchers
      WHERE ticket_id = ${ticketId} AND user_id = ${user.id}
      LIMIT 1
    `,
    sql`
      SELECT COUNT(*)::int AS cnt FROM app_ticket_watchers
      WHERE ticket_id = ${ticketId} AND muted = false
    `,
  ]);

  const state = selfRows[0] ? (selfRows[0].muted ? "muted" : "watching") : "default";
  return new Response(
    JSON.stringify({ state, watcherCount: Number(countRows[0]?.cnt || 0) }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
};

export const PUT: APIRoute = async ({ params, request, cookies }) => {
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
    const state = body?.state === "watching" || body?.state === "muted" ? body.state : "default";

    await ensureAppSchema();
    const sql = getAppSql();
    const check = await getTicketForWatcher(sql, user, ticketId);
    if (!check.ticket) {
      return new Response(JSON.stringify({ error: "Forbidden or not found" }), { status: check.status });
    }

    if (state === "watching" || state === "muted") {
      const muted = state === "muted";
      await sql`
        INSERT INTO app_ticket_watchers (ticket_id, user_id, muted)
        VALUES (${ticketId}, ${user.id}, ${muted})
        ON CONFLICT (ticket_id, user_id)
        DO UPDATE SET muted = ${muted}
      `;
    } else {
      await sql`
        DELETE FROM app_ticket_watchers
        WHERE ticket_id = ${ticketId} AND user_id = ${user.id}
      `;
    }

    const countRows = await sql`
      SELECT COUNT(*)::int AS cnt FROM app_ticket_watchers
      WHERE ticket_id = ${ticketId} AND muted = false
    `;

    return new Response(
      JSON.stringify({ ok: true, state, watcherCount: Number(countRows[0]?.cnt || 0) }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || "Failed to update watcher" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

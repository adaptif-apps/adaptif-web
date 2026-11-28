import type { APIRoute } from "astro";
import { ensureAppSchema, getAppSql } from "../../../../../lib/app/db";
import { getAppSessionUser } from "../../../../../lib/app/auth";
import { hasPermission } from "../../../../../lib/app/permissions";

export const prerender = false;

export const POST: APIRoute = async ({ params, request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  if (!hasPermission(user, "manage_chat_members")) {
    return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
  }

  const roomId = Number(params.roomId);
  const body = await request.json();
  const targetUserId = Number(body?.userId);
  if (!roomId || !targetUserId) {
    return new Response(JSON.stringify({ error: "Invalid data" }), { status: 400 });
  }

  await ensureAppSchema();
  const sql = getAppSql();
  const roomRows = await sql`
    SELECT id, type, client_id FROM app_chat_rooms WHERE id = ${roomId} LIMIT 1
  `;
  const room = roomRows[0];
  if (!room || room.type !== "client") {
    return new Response(JSON.stringify({ error: "Solo aplicable a chats de marca" }), {
      status: 400,
    });
  }

  await sql`
    INSERT INTO app_chat_members (room_id, user_id)
    VALUES (${roomId}, ${targetUserId})
    ON CONFLICT DO NOTHING
  `;
  if (room.client_id) {
    await sql`
      INSERT INTO app_client_members (client_id, user_id)
      VALUES (${Number(room.client_id)}, ${targetUserId})
      ON CONFLICT DO NOTHING
    `;
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

export const DELETE: APIRoute = async ({ params, request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  if (!hasPermission(user, "manage_chat_members")) {
    return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
  }

  const roomId = Number(params.roomId);
  const body = await request.json();
  const targetUserId = Number(body?.userId);
  if (!roomId || !targetUserId) {
    return new Response(JSON.stringify({ error: "Invalid data" }), { status: 400 });
  }

  await ensureAppSchema();
  const sql = getAppSql();
  await sql`
    DELETE FROM app_chat_members WHERE room_id = ${roomId} AND user_id = ${targetUserId}
  `;

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

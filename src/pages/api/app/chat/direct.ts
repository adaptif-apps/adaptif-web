import type { APIRoute } from "astro";
import { ensureAppSchema, getAppSql } from "../../../../lib/app/db";
import { getAppSessionUser } from "../../../../lib/app/auth";
import { hasPermission } from "../../../../lib/app/permissions";

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }

  try {
    const body = await request.json();
    const targetUserId = Number(body?.targetUserId);
    if (!targetUserId) {
      return new Response(JSON.stringify({ error: "Invalid targetUserId" }), { status: 400 });
    }

    await ensureAppSchema();
    const sql = getAppSql();

    const targetRows = await sql`
      SELECT id, name, role, is_active FROM app_users WHERE id = ${targetUserId} LIMIT 1
    `;
    const target = targetRows[0];
    if (!target || !target.is_active) {
      return new Response(JSON.stringify({ error: "Usuario no disponible" }), { status: 404 });
    }

    // Permission checks for 1-on-1 DMs
    const isClientConversation = user.role === "client" || target.role === "client";
    if (isClientConversation) {
      if (user.role === "client" && target.role === "client") {
        return new Response(
          JSON.stringify({ error: "Clients cannot start direct chats with each other." }),
          { status: 403 }
        );
      }
      if (!hasPermission(user, "chat_with_clients")) {
        return new Response(
          JSON.stringify({ error: "No tienes permiso para chatear 1-on-1 con clientes." }),
          { status: 403 }
        );
      }
    }

    // Find existing 1-on-1 direct room between these 2 users (or personal self-room)
    const existing = targetUserId === user.id
      ? await sql`
          SELECT r.id
          FROM app_chat_rooms r
          INNER JOIN app_chat_members m1 ON m1.room_id = r.id AND m1.user_id = ${user.id}
          WHERE r.type = 'direct'
            AND (SELECT COUNT(*) FROM app_chat_members mc WHERE mc.room_id = r.id) = 1
          LIMIT 1
        `
      : await sql`
          SELECT r.id
          FROM app_chat_rooms r
          INNER JOIN app_chat_members m1 ON m1.room_id = r.id AND m1.user_id = ${user.id}
          INNER JOIN app_chat_members m2 ON m2.room_id = r.id AND m2.user_id = ${targetUserId}
          WHERE r.type = 'direct'
          LIMIT 1
        `;

    if (existing.length > 0) {
      return new Response(JSON.stringify({ ok: true, roomId: Number(existing[0].id) }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    const inserted = await sql`
      INSERT INTO app_chat_rooms (type, client_id, name)
      VALUES ('direct', NULL, ${`${user.name} · ${target.name}`})
      RETURNING id
    `;
    const roomId = Number(inserted[0].id);

    await sql`
      INSERT INTO app_chat_members (room_id, user_id)
      VALUES (${roomId}, ${user.id}), (${roomId}, ${targetUserId})
      ON CONFLICT DO NOTHING
    `;

    return new Response(JSON.stringify({ ok: true, roomId }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || "Failed to open direct chat" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

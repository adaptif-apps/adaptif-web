import type { APIRoute } from "astro";
import { getAppSql } from "../../../../lib/app/db";
import { getAppSessionUser } from "../../../../lib/app/auth";
import { hasPermission } from "../../../../lib/app/permissions";
import { verifyChatRoomAccess } from "../../../../lib/app/chatAccess";
import { emitChatNotification } from "../../../../lib/app/notifications";
import { extractMentionedUserIds } from "../../../../lib/app/mentions";

export const prerender = false;

export const GET: APIRoute = async ({ params, request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }

  const roomId = Number(params.roomId);
  if (!roomId) {
    return new Response(JSON.stringify({ error: "Invalid room ID" }), { status: 400 });
  }

  const room = await verifyChatRoomAccess(user, roomId);
  if (!room) {
    return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
  }

  const url = new URL(request.url);
  const afterId = Number(url.searchParams.get("afterId") || 0);
  const canSeePrivate =
    user.role !== "client" && hasPermission(user, "use_talk_in_private");

  const sql = getAppSql();
  const [messages, members] = await Promise.all([
    sql`
      SELECT m.id, m.room_id, m.sender_id, m.body, m.visibility, m.attachments, m.created_at,
             u.name AS sender_name, u.role AS sender_role
      FROM app_chat_messages m
      LEFT JOIN app_users u ON u.id = m.sender_id
      WHERE m.room_id = ${roomId}
        AND m.id > ${afterId}
        AND (${canSeePrivate} OR m.visibility = 'shared')
      ORDER BY m.created_at ASC, m.id ASC
      LIMIT 200
    `,
    sql`
      SELECT u.id, u.name, u.email, u.role
      FROM app_chat_members cm
      INNER JOIN app_users u ON u.id = cm.user_id
      WHERE cm.room_id = ${roomId} AND u.is_active = true
      ORDER BY u.name ASC
    `,
  ]);

  return new Response(JSON.stringify({ room, messages, members }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

export const POST: APIRoute = async ({ params, request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }

  const roomId = Number(params.roomId);
  if (!roomId) {
    return new Response(JSON.stringify({ error: "Invalid room ID" }), { status: 400 });
  }

  const room = await verifyChatRoomAccess(user, roomId);
  if (!room) {
    return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
  }

  try {
    const body = await request.json();
    const text = String(body?.body || "").trim();
    const rawAtts = Array.isArray(body?.attachments) ? body.attachments : [];
    const attachments = rawAtts
      .filter((a: any) => a && typeof a.url === "string" && a.url.trim())
      .slice(0, 10)
      .map((a: any) => ({
        name: String(a.name || "attachment").slice(0, 180),
        url: String(a.url).trim(),
        type: String(a.type || "application/octet-stream").slice(0, 120),
        size: Number(a.size || 0),
        kind: a.kind === "gif" ? "gif" : "file",
      }));

    if (!text && attachments.length === 0) {
      return new Response(JSON.stringify({ error: "Message cannot be empty" }), { status: 400 });
    }

    const canSendPrivate =
      (room.type === "client" || room.type === "account") &&
      user.role !== "client" &&
      hasPermission(user, "use_talk_in_private");
    const visibility =
      canSendPrivate && body?.visibility === "internal_private"
        ? "internal_private"
        : "shared";

    const sql = getAppSql();
    const inserted = await sql`
      INSERT INTO app_chat_messages (room_id, sender_id, body, visibility, attachments)
      VALUES (${roomId}, ${user.id}, ${text}, ${visibility}, ${JSON.stringify(attachments)}::jsonb)
      RETURNING *
    `;

    const roomMembers = await sql`
      SELECT u.id, u.name, u.email, u.role
      FROM app_chat_members cm
      INNER JOIN app_users u ON u.id = cm.user_id
      WHERE cm.room_id = ${roomId}
        AND u.is_active = true
        AND (${visibility !== "internal_private"} OR u.role <> 'client')
    `;
    const mentionedIds = extractMentionedUserIds(text, roomMembers as any[]);

    if (mentionedIds.length > 0) {
      await emitChatNotification(sql, {
        roomId,
        roomType: String(room.type || "client"),
        roomName: String(room.name || "Chat"),
        clientId: room.client_id ? Number(room.client_id) : null,
        senderId: user.id,
        senderName: user.name,
        body: text,
        visibility,
        kindOverride: "mention",
        titleOverride: `${user.name} mentioned you in ${room.name || "Chat"}`,
        targetUserIds: mentionedIds,
      });
    }

    await emitChatNotification(sql, {
      roomId,
      roomType: String(room.type || "client"),
      roomName: String(room.name || "Chat"),
      clientId: room.client_id ? Number(room.client_id) : null,
      senderId: user.id,
      senderName: user.name,
      body: text,
      visibility,
      excludeUserIds: mentionedIds,
    });

    return new Response(
      JSON.stringify({
        ok: true,
        message: {
          ...inserted[0],
          sender_name: user.name,
          sender_role: user.role,
        },
      }),
      { status: 201, headers: { "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || "Failed to send message" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

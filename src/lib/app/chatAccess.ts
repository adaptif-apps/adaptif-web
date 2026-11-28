import { ensureAppSchema, getAppSql } from "./db";
import { canAccessClient } from "./access";
import { hasPermission } from "./permissions";
import type { AppSessionUser } from "./auth";

/**
 * Verifies whether the authenticated user has access to the given chat room.
 */
export async function verifyChatRoomAccess(user: AppSessionUser, roomId: number) {
  await ensureAppSchema();
  const sql = getAppSql();
  const rooms = await sql`
    SELECT r.*, c.name AS client_name, c.slug AS client_slug, c.brand_color AS client_color,
           a.name AS account_name
    FROM app_chat_rooms r
    LEFT JOIN app_clients c ON c.id = r.client_id
    LEFT JOIN app_client_accounts a ON a.id = r.account_id
    WHERE r.id = ${roomId}
    LIMIT 1
  `;
  const room = rooms[0];
  if (!room) return null;

  if (room.type === "client" && room.client_id) {
    const ok = await canAccessClient(user, Number(room.client_id));
    if (ok) return room;
  }

  if (room.type === "account" && room.account_id) {
    if (user.role !== "client" && hasPermission(user, "view_all_clients")) return room;
    const am = await sql`
      SELECT 1 FROM app_account_members WHERE account_id = ${Number(room.account_id)} AND user_id = ${user.id} LIMIT 1
    `;
    if (am.length > 0) return room;
  }

  const member = await sql`
    SELECT 1 FROM app_chat_members WHERE room_id = ${roomId} AND user_id = ${user.id} LIMIT 1
  `;
  return member.length > 0 ? room : null;
}

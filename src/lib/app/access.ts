import { ensureAppSchema, getAppSql } from "./db";
import type { AppSessionUser } from "./auth";
import { hasPermission } from "./permissions";

export async function canAccessClient(
  user: AppSessionUser,
  clientId: number
): Promise<boolean> {
  if (user.role !== "client" && hasPermission(user, "view_all_clients")) {
    return true;
  }
  await ensureAppSchema();
  const sql = getAppSql();
  const rows = await sql`
    SELECT 1
    FROM app_clients c
    LEFT JOIN app_client_members cm ON cm.client_id = c.id AND cm.user_id = ${user.id}
    LEFT JOIN app_account_members am ON am.account_id = c.account_id AND am.user_id = ${user.id}
    WHERE c.id = ${clientId} AND (cm.user_id IS NOT NULL OR am.user_id IS NOT NULL)
    LIMIT 1
  `;
  return rows.length > 0;
}

export async function getClientBySlugForUser(
  user: AppSessionUser,
  slug: string
) {
  await ensureAppSchema();
  const sql = getAppSql();
  const rows = await sql`
    SELECT * FROM app_clients WHERE slug = ${slug} LIMIT 1
  `;
  const client = rows[0];
  if (!client) return null;

  const allowed = await canAccessClient(user, Number(client.id));
  return allowed ? client : null;
}

export async function canSeeInternalTickets(user: AppSessionUser): Promise<boolean> {
  return user.role !== "client" && hasPermission(user, "view_all_tickets");
}

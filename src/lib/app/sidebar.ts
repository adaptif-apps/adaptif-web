import type { AppSessionUser } from "./auth";
import { ensureAppSchema, getAppSql } from "./db";
import { hasPermission } from "./permissions";

export interface SidebarBrand {
  id: number;
  name: string;
  slug: string;
  brandColor: string;
  accountId: number | null;
}

export interface SidebarClientAccount {
  id: number;
  name: string;
  slug: string;
  brands: SidebarBrand[];
}

export interface SidebarData {
  adaptifUsers: Array<{ id: number; name: string; email: string; role: string; roomId: number | null }>;
  clientAccountRooms: Array<{ id: number; accountId: number; name: string; slug: string }>;
  brandRooms: Array<{ id: number; clientId: number; name: string; slug: string; brandColor: string }>;
  clientAccounts: SidebarClientAccount[];
  unassignedBrands: SidebarBrand[];
}

export async function getSidebarDataForUser(user: AppSessionUser): Promise<SidebarData> {
  await ensureAppSchema();
  const sql = getAppSql();

  const isStaff = user.role !== "client";
  const canSeeAllClients = isStaff && hasPermission(user, "view_all_clients");
  const canDmClients = hasPermission(user, "chat_with_clients");

  const [adaptifUsers, clientAccountRooms, brandRooms, accounts, brands] = await Promise.all([
    isStaff
      ? sql`
          SELECT u.id, u.name, u.email, u.role,
                 CASE
                   WHEN u.id = ${user.id} THEN (
                     SELECT r.id FROM app_chat_rooms r
                     INNER JOIN app_chat_members m1 ON m1.room_id = r.id AND m1.user_id = ${user.id}
                     WHERE r.type = 'direct'
                       AND (SELECT COUNT(*) FROM app_chat_members mc WHERE mc.room_id = r.id) = 1
                     LIMIT 1
                   )
                   ELSE (
                     SELECT r.id FROM app_chat_rooms r
                     INNER JOIN app_chat_members m1 ON m1.room_id = r.id AND m1.user_id = ${user.id}
                     INNER JOIN app_chat_members m2 ON m2.room_id = r.id AND m2.user_id = u.id
                     WHERE r.type = 'direct'
                     LIMIT 1
                   )
                 END AS room_id
          FROM app_users u
          WHERE u.is_active = true AND u.role IN ('admin', 'employee')
          ORDER BY u.name ASC
        `
      : canDmClients
        ? sql`
            SELECT DISTINCT u.id, u.name, u.email, u.role,
                   (
                     SELECT r.id FROM app_chat_rooms r
                     INNER JOIN app_chat_members m1 ON m1.room_id = r.id AND m1.user_id = ${user.id}
                     INNER JOIN app_chat_members m2 ON m2.room_id = r.id AND m2.user_id = u.id
                     WHERE r.type = 'direct'
                     LIMIT 1
                   ) AS room_id
            FROM app_users u
            INNER JOIN app_client_members cm_staff ON cm_staff.user_id = u.id
            INNER JOIN app_client_members cm_me ON cm_me.client_id = cm_staff.client_id AND cm_me.user_id = ${user.id}
            WHERE u.is_active = true AND u.role IN ('admin', 'employee')
            ORDER BY u.name ASC
          `
        : Promise.resolve([]),

    canSeeAllClients
      ? sql`
          SELECT r.id, r.account_id, a.name, a.slug
          FROM app_chat_rooms r
          INNER JOIN app_client_accounts a ON a.id = r.account_id
          WHERE r.type = 'account'
          ORDER BY a.name ASC
        `
      : sql`
          SELECT DISTINCT r.id, r.account_id, a.name, a.slug
          FROM app_chat_rooms r
          INNER JOIN app_client_accounts a ON a.id = r.account_id
          LEFT JOIN app_chat_members m ON m.room_id = r.id AND m.user_id = ${user.id}
          LEFT JOIN app_account_members am ON am.account_id = a.id AND am.user_id = ${user.id}
          WHERE r.type = 'account' AND (m.user_id IS NOT NULL OR am.user_id IS NOT NULL)
          ORDER BY a.name ASC
        `,

    canSeeAllClients
      ? sql`
          SELECT r.id, r.client_id, c.name, c.slug, c.brand_color
          FROM app_chat_rooms r
          INNER JOIN app_clients c ON c.id = r.client_id
          WHERE r.type = 'client'
          ORDER BY c.name ASC
        `
      : sql`
          SELECT DISTINCT r.id, r.client_id, c.name, c.slug, c.brand_color
          FROM app_chat_rooms r
          INNER JOIN app_clients c ON c.id = r.client_id
          LEFT JOIN app_chat_members m ON m.room_id = r.id AND m.user_id = ${user.id}
          LEFT JOIN app_client_members cm ON cm.client_id = c.id AND cm.user_id = ${user.id}
          LEFT JOIN app_account_members am ON am.account_id = c.account_id AND am.user_id = ${user.id}
          WHERE r.type = 'client' AND (m.user_id IS NOT NULL OR cm.user_id IS NOT NULL OR am.user_id IS NOT NULL)
          ORDER BY c.name ASC
        `,

    canSeeAllClients
      ? sql`SELECT id, name, slug FROM app_client_accounts ORDER BY name ASC`
      : sql`
          SELECT DISTINCT a.id, a.name, a.slug
          FROM app_client_accounts a
          LEFT JOIN app_account_members am ON am.account_id = a.id AND am.user_id = ${user.id}
          LEFT JOIN app_clients c ON c.account_id = a.id
          LEFT JOIN app_client_members cm ON cm.client_id = c.id AND cm.user_id = ${user.id}
          WHERE am.user_id IS NOT NULL OR cm.user_id IS NOT NULL
          ORDER BY a.name ASC
        `,

    canSeeAllClients
      ? sql`SELECT id, name, slug, brand_color, account_id FROM app_clients ORDER BY name ASC`
      : sql`
          SELECT DISTINCT c.id, c.name, c.slug, c.brand_color, c.account_id
          FROM app_clients c
          LEFT JOIN app_client_members cm ON cm.client_id = c.id AND cm.user_id = ${user.id}
          LEFT JOIN app_account_members am ON am.account_id = c.account_id AND am.user_id = ${user.id}
          WHERE cm.user_id IS NOT NULL OR am.user_id IS NOT NULL
          ORDER BY c.name ASC
        `,
  ]);

  const mappedBrands: SidebarBrand[] = brands.map((b: any) => ({
    id: Number(b.id),
    name: String(b.name),
    slug: String(b.slug),
    brandColor: String(b.brand_color || "#48C8FF"),
    accountId: b.account_id ? Number(b.account_id) : null,
  }));

  const clientAccounts: SidebarClientAccount[] = accounts.map((a: any) => ({
    id: Number(a.id),
    name: String(a.name),
    slug: String(a.slug),
    brands: mappedBrands.filter((b) => b.accountId === Number(a.id)),
  }));

  const unassignedBrands = mappedBrands.filter((b) => !b.accountId);

  return {
    adaptifUsers: adaptifUsers.map((u: any) => ({
      id: Number(u.id),
      name: String(u.name),
      email: String(u.email),
      role: String(u.role),
      roomId: u.room_id ? Number(u.room_id) : null,
    })),
    clientAccountRooms: clientAccountRooms.map((r: any) => ({
      id: Number(r.id),
      accountId: Number(r.account_id),
      name: String(r.name),
      slug: String(r.slug),
    })),
    brandRooms: brandRooms.map((r: any) => ({
      id: Number(r.id),
      clientId: Number(r.client_id),
      name: String(r.name),
      slug: String(r.slug),
      brandColor: String(r.brand_color || "#48C8FF"),
    })),
    clientAccounts,
    unassignedBrands,
  };
}

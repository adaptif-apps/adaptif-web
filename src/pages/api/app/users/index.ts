import type { APIRoute } from "astro";
import { ensureAppSchema, getAppSql } from "../../../../lib/app/db";
import { getAppSessionUser, invalidateAppUserCache } from "../../../../lib/app/auth";
import {
  hasPermission,
  normalizePermissions,
  type AppRole,
} from "../../../../lib/app/permissions";

export const prerender = false;

export const GET: APIRoute = async ({ cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  if (!hasPermission(user, "manage_permissions")) {
    return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
  }

  await ensureAppSchema();
  const sql = getAppSql();
  const users = await sql`
    SELECT u.id, u.email, u.name, u.role, u.permissions, u.is_active, u.created_at,
           COALESCE(
             json_agg(cm.client_id) FILTER (WHERE cm.client_id IS NOT NULL),
             '[]'::json
           ) AS client_ids
    FROM app_users u
    LEFT JOIN app_client_members cm ON cm.user_id = u.id
    GROUP BY u.id
    ORDER BY u.created_at ASC
  `;

  return new Response(JSON.stringify({ users }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

export const PATCH: APIRoute = async ({ request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  if (!hasPermission(user, "manage_permissions")) {
    return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
  }

  try {
    const body = await request.json();
    const targetId = Number(body?.userId);
    if (!targetId) {
      return new Response(JSON.stringify({ error: "userId is required." }), { status: 400 });
    }

    await ensureAppSchema();
    const sql = getAppSql();
    const existingRows = await sql`
      SELECT id, role, permissions, is_active FROM app_users WHERE id = ${targetId} LIMIT 1
    `;
    const existing = existingRows[0];
    if (!existing) {
      return new Response(JSON.stringify({ error: "User not found." }), {
        status: 404,
      });
    }

    const rawRole = body?.role ? String(body.role) : String(existing.role);
    const nextRole: AppRole =
      rawRole === "admin" || rawRole === "employee" || rawRole === "client"
        ? rawRole
        : "client";
    const nextPerms = normalizePermissions(
      nextRole,
      body?.permissions ?? (existing.permissions as Record<string, unknown>)
    );
    const nextActive =
      typeof body?.isActive === "boolean" ? body.isActive : Boolean(existing.is_active);

    // Prevent admin from deactivating themselves accidentally
    if (targetId === user.id && !nextActive) {
      return new Response(
        JSON.stringify({ error: "No puedes desactivar tu propia cuenta." }),
        { status: 400 }
      );
    }

    await sql`
      UPDATE app_users
      SET role = ${nextRole},
          permissions = ${JSON.stringify(nextPerms)}::jsonb,
          is_active = ${nextActive},
          updated_at = NOW()
      WHERE id = ${targetId}
    `;
    invalidateAppUserCache(targetId);

    if (Array.isArray(body?.clientIds)) {
      const clientIds = body.clientIds
        .map((id: unknown) => Number(id))
        .filter((n: number) => Number.isFinite(n) && n > 0);
      await sql`DELETE FROM app_client_members WHERE user_id = ${targetId}`;
      for (const cid of clientIds) {
        await sql`
          INSERT INTO app_client_members (client_id, user_id)
          VALUES (${cid}, ${targetId})
          ON CONFLICT (client_id, user_id) DO NOTHING
        `;
      }
    }

    return new Response(JSON.stringify({ ok: true, role: nextRole, permissions: nextPerms }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || "Failed to update user." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

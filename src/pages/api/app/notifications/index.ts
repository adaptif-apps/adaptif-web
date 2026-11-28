import type { APIRoute } from "astro";
import { ensureAppSchema, getAppSql } from "../../../../lib/app/db";
import { getAppSessionUser } from "../../../../lib/app/auth";

export const prerender = false;

export const GET: APIRoute = async ({ request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }

  await ensureAppSchema();
  const sql = getAppSql();
  const url = new URL(request.url);
  const countOnly = url.searchParams.get("countOnly") === "1";

  const countRows = await sql`
    SELECT
      COUNT(*) FILTER (WHERE is_cleared = false AND (snoozed_until IS NULL OR snoozed_until <= NOW()) AND is_read = false)::int AS unread_count,
      COUNT(*) FILTER (WHERE is_cleared = false AND (snoozed_until IS NULL OR snoozed_until <= NOW()) AND bucket = 'important')::int AS important_count,
      COUNT(*) FILTER (WHERE is_cleared = false AND (snoozed_until IS NULL OR snoozed_until <= NOW()) AND bucket = 'other')::int AS other_count,
      COUNT(*) FILTER (WHERE is_cleared = false AND snoozed_until IS NOT NULL AND snoozed_until > NOW())::int AS snoozed_count,
      COUNT(*) FILTER (WHERE is_cleared = true)::int AS cleared_count
    FROM app_notifications
    WHERE user_id = ${user.id}
  `;

  const summary = countRows[0] || {
    unread_count: 0,
    important_count: 0,
    other_count: 0,
    snoozed_count: 0,
    cleared_count: 0,
  };

  if (countOnly) {
    return new Response(JSON.stringify({ unreadCount: Number(summary.unread_count || 0), counts: summary }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  const notifications = await sql`
    SELECT n.*,
           u.name AS actor_name,
           u.role AS actor_role,
           c.name AS brand_name,
           c.slug AS brand_slug,
           c.brand_color
    FROM app_notifications n
    LEFT JOIN app_users u ON u.id = n.actor_id
    LEFT JOIN app_clients c ON c.id = n.client_id
    WHERE n.user_id = ${user.id}
    ORDER BY n.created_at DESC
    LIMIT 150
  `;

  return new Response(
    JSON.stringify({
      notifications,
      unreadCount: Number(summary.unread_count || 0),
      counts: summary,
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
};

export const PATCH: APIRoute = async ({ request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }

  try {
    const body = await request.json();
    const action = String(body?.action || "");
    const bucket = body?.bucket === "important" || body?.bucket === "other" ? body.bucket : null;

    await ensureAppSchema();
    const sql = getAppSql();

    if (action === "mark_all_read") {
      if (bucket) {
        await sql`
          UPDATE app_notifications
          SET is_read = true
          WHERE user_id = ${user.id} AND is_cleared = false AND bucket = ${bucket}
        `;
      } else {
        await sql`
          UPDATE app_notifications
          SET is_read = true
          WHERE user_id = ${user.id} AND is_cleared = false
        `;
      }
    } else if (action === "clear_all") {
      if (bucket) {
        await sql`
          UPDATE app_notifications
          SET is_cleared = true, is_read = true, snoozed_until = NULL
          WHERE user_id = ${user.id} AND is_cleared = false AND bucket = ${bucket}
        `;
      } else {
        await sql`
          UPDATE app_notifications
          SET is_cleared = true, is_read = true, snoozed_until = NULL
          WHERE user_id = ${user.id} AND is_cleared = false
        `;
      }
    } else {
      return new Response(JSON.stringify({ error: "Invalid action" }), { status: 400 });
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || "Error" }), { status: 500 });
  }
};

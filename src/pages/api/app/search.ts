import type { APIRoute } from "astro";
import { getAppSessionUser } from "../../../lib/app/auth";
import { canAccessClient } from "../../../lib/app/access";
import { ensureAppSchema, getAppSql } from "../../../lib/app/db";
import { hasPermission } from "../../../lib/app/permissions";

export const prerender = false;

export const GET: APIRoute = async ({ url, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }

  const q = String(url.searchParams.get("q") || "").trim();
  if (!q) {
    return new Response(JSON.stringify({ tickets: [], brands: [], chats: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  await ensureAppSchema();
  const sql = getAppSql();

  const allBrands = await sql`
    SELECT c.id, c.name, c.slug, c.brand_color, acc.name AS account_name
    FROM app_clients c
    LEFT JOIN app_client_accounts acc ON acc.id = c.account_id
    WHERE c.status = 'active'
    ORDER BY c.name ASC
  `;

  const accessibleIds: number[] = [];
  const accessibleBrands: any[] = [];
  for (const b of allBrands) {
    if (await canAccessClient(user, Number(b.id))) {
      accessibleIds.push(Number(b.id));
      accessibleBrands.push(b);
    }
  }

  const like = `%${q}%`;
  const showInternal = user.role !== "client" && hasPermission(user, "view_all_tickets");

  const matchedBrands = accessibleBrands
    .filter((b) =>
      `${b.name} ${b.account_name || ""}`.toLowerCase().includes(q.toLowerCase())
    )
    .slice(0, 6);

  const tickets = accessibleIds.length
    ? await sql`
        SELECT t.id, t.title, t.priority, c.name AS client_name, c.slug AS client_slug, c.brand_color AS client_color, s.name AS status_name
        FROM app_tickets t
        INNER JOIN app_clients c ON c.id = t.client_id
        LEFT JOIN app_statuses s ON s.id = t.status_id
        WHERE t.client_id = ANY(${accessibleIds})
          AND (${showInternal} OR t.is_internal_only = false)
          AND (t.title ILIKE ${like} OR t.description ILIKE ${like} OR c.name ILIKE ${like})
        ORDER BY t.updated_at DESC
        LIMIT 8
      `
    : [];

  const chats = await sql`
    SELECT r.id, r.type, r.name
    FROM app_chat_rooms r
    WHERE r.name ILIKE ${like}
      AND (
        r.type = 'adaptif'
        OR (r.client_id IS NOT NULL AND r.client_id = ANY(${accessibleIds.length ? accessibleIds : [0]}))
      )
    ORDER BY r.name ASC
    LIMIT 6
  `;

  return new Response(JSON.stringify({ tickets, brands: matchedBrands, chats }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

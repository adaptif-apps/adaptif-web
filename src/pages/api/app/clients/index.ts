import type { APIRoute } from "astro";
import { ensureAppSchema, getAppSql } from "../../../../lib/app/db";
import { getAppSessionUser } from "../../../../lib/app/auth";
import { hasPermission } from "../../../../lib/app/permissions";

export const prerender = false;

function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export const GET: APIRoute = async ({ cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }

  await ensureAppSchema();
  const sql = getAppSql();

  const canSeeAll = user.role !== "client" && hasPermission(user, "view_all_clients");

  const clients = canSeeAll
    ? await sql`
        SELECT c.*, COUNT(t.id)::int AS ticket_count
        FROM app_clients c
        LEFT JOIN app_tickets t ON t.client_id = c.id AND t.parent_ticket_id IS NULL
        GROUP BY c.id
        ORDER BY c.created_at DESC
      `
    : await sql`
        SELECT c.*, COUNT(t.id)::int AS ticket_count
        FROM app_clients c
        INNER JOIN app_client_members cm ON cm.client_id = c.id AND cm.user_id = ${user.id}
        LEFT JOIN app_tickets t
          ON t.client_id = c.id
         AND t.parent_ticket_id IS NULL
         AND (${user.role !== "client"} OR t.is_internal_only = false)
        GROUP BY c.id
        ORDER BY c.created_at DESC
      `;

  return new Response(JSON.stringify({ clients }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

export const POST: APIRoute = async ({ request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  if (!hasPermission(user, "manage_clients")) {
    return new Response(JSON.stringify({ error: "Forbidden" }), {
      status: 403,
    });
  }

  try {
    const body = await request.json();
    const name = String(body?.name || "").trim();
    const description = String(body?.description || "").trim();
    const websiteUrl = String(body?.websiteUrl || "").trim();
    const brandColor = String(body?.brandColor || "#48C8FF").trim() || "#48C8FF";

    if (!name) {
      return new Response(JSON.stringify({ error: "Brand name is required." }), {
        status: 400,
      });
    }

    const baseSlug = slugify(name) || "cliente";
    await ensureAppSchema();
    const sql = getAppSql();

    const existingSlug = await sql`
      SELECT id FROM app_clients WHERE slug = ${baseSlug} LIMIT 1
    `;
    const slug =
      existingSlug.length > 0 ? `${baseSlug}-${Date.now().toString(36).slice(-4)}` : baseSlug;

    const inserted = await sql`
      INSERT INTO app_clients (name, slug, brand_color, description, website_url)
      VALUES (${name}, ${slug}, ${brandColor}, ${description}, ${websiteUrl})
      RETURNING *
    `;
    const client = inserted[0];

    // Add creator as client member & create default client chat room
    await sql`
      INSERT INTO app_client_members (client_id, user_id)
      VALUES (${Number(client.id)}, ${user.id})
      ON CONFLICT DO NOTHING
    `;

    const roomRows = await sql`
      INSERT INTO app_chat_rooms (type, client_id, name)
      VALUES ('client', ${Number(client.id)}, ${name})
      RETURNING id
    `;
    await sql`
      INSERT INTO app_chat_members (room_id, user_id)
      VALUES (${Number(roomRows[0].id)}, ${user.id})
      ON CONFLICT DO NOTHING
    `;

    return new Response(JSON.stringify({ ok: true, client }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || "Failed to create brand." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

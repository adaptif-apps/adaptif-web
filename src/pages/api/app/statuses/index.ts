import type { APIRoute } from "astro";
import { getAppSessionUser } from "../../../../lib/app/auth";
import { ensureAppSchema, getAppSql } from "../../../../lib/app/db";
import { hasPermission } from "../../../../lib/app/permissions";

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  if (!hasPermission(user, "edit_tickets")) {
    return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
  }

  try {
    const body = await request.json();
    const name = String(body?.name || "").trim().slice(0, 40);
    const rawColor = String(body?.color || "#48C8FF").trim();
    const color = /^#[0-9a-f]{6}$/i.test(rawColor) ? rawColor : "#48C8FF";
    const clientId = body?.clientId ? Number(body.clientId) : null;

    if (!name) {
      return new Response(JSON.stringify({ error: "El nombre es obligatorio" }), { status: 400 });
    }

    const baseSlug = name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "status";

    await ensureAppSchema();
    const sql = getAppSql();

    const maxRows = await sql`SELECT COALESCE(MAX(position), 0)::int AS m FROM app_statuses`;
    const nextPos = Number(maxRows[0]?.m || 0) + 1;

    const existingSlug = await sql`SELECT id FROM app_statuses WHERE slug = ${baseSlug} LIMIT 1`;
    const slug = existingSlug.length ? `${baseSlug}-${Date.now().toString(36).slice(-4)}` : baseSlug;

    const inserted = await sql`
      INSERT INTO app_statuses (client_id, name, slug, color, position)
      VALUES (${clientId}, ${name}, ${slug}, ${color}, ${nextPos})
      RETURNING *
    `;

    return new Response(JSON.stringify({ ok: true, status: inserted[0] }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || "Failed to create status" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

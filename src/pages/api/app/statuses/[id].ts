import type { APIRoute } from "astro";
import { getAppSessionUser } from "../../../../lib/app/auth";
import { ensureAppSchema, getAppSql } from "../../../../lib/app/db";
import { hasPermission } from "../../../../lib/app/permissions";

export const prerender = false;

export const PATCH: APIRoute = async ({ params, request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  if (!hasPermission(user, "edit_tickets")) {
    return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
  }

  const statusId = Number(params.id);
  if (!statusId) {
    return new Response(JSON.stringify({ error: "Invalid ID" }), { status: 400 });
  }

  try {
    const body = await request.json();
    await ensureAppSchema();
    const sql = getAppSql();

    const rows = await sql`SELECT * FROM app_statuses WHERE id = ${statusId} LIMIT 1`;
    const existing = rows[0];
    if (!existing) {
      return new Response(JSON.stringify({ error: "Status not found" }), { status: 404 });
    }

    const name = body?.name !== undefined ? String(body.name).trim().slice(0, 40) || existing.name : existing.name;
    const rawColor = body?.color !== undefined ? String(body.color).trim() : existing.color;
    const color = /^#[0-9a-f]{6}$/i.test(rawColor) ? rawColor : existing.color;

    const updated = await sql`
      UPDATE app_statuses
      SET name = ${name}, color = ${color}
      WHERE id = ${statusId}
      RETURNING *
    `;

    return new Response(JSON.stringify({ ok: true, status: updated[0] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || "Failed to update status" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

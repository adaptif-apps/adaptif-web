import type { APIRoute } from "astro";
import { ensureAppSchema, getAppSql } from "../../../../lib/app/db";
import { getAppSessionUser } from "../../../../lib/app/auth";
import { hasPermission } from "../../../../lib/app/permissions";

export const prerender = false;

export const DELETE: APIRoute = async ({ params, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  if (!hasPermission(user, "send_invitations")) {
    return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
  }

  const inviteId = Number(params.id);
  if (!inviteId) {
    return new Response(JSON.stringify({ error: "Invalid invitation ID." }), {
      status: 400,
    });
  }

  await ensureAppSchema();
  const sql = getAppSql();

  const updated = await sql`
    UPDATE app_invitations
    SET status = 'revoked'
    WHERE id = ${inviteId} AND status = 'pending'
    RETURNING id, status
  `;

  if (updated.length === 0) {
    return new Response(
      JSON.stringify({ error: "Pending invitation not found." }),
      { status: 404 }
    );
  }

  return new Response(JSON.stringify({ ok: true, invitation: updated[0] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

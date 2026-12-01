import type { APIRoute } from "astro";
import { ensureAppSchema, getAppSql } from "../../../../lib/app/db";
import {
  getAppSessionUser,
  hashPassword,
  invalidateAppUserCache,
  verifyPassword,
} from "../../../../lib/app/auth";

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const body = await request.json();
    const currentPassword = String(body?.currentPassword || "");
    const newPassword = String(body?.newPassword || "");
    const confirmPassword = String(body?.confirmPassword || "");

    if (!currentPassword) {
      return new Response(
        JSON.stringify({ error: "Current password is required." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    if (newPassword.length < 8) {
      return new Response(
        JSON.stringify({ error: "New password must be at least 8 characters." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    if (newPassword !== confirmPassword) {
      return new Response(
        JSON.stringify({ error: "New passwords do not match." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    if (newPassword === currentPassword) {
      return new Response(
        JSON.stringify({
          error: "New password must be different from your current password.",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    await ensureAppSchema();
    const sql = getAppSql();
    const rows = await sql`
      SELECT password_hash FROM app_users WHERE id = ${user.id} LIMIT 1
    `;
    const row = rows[0];
    if (!row || !verifyPassword(currentPassword, String(row.password_hash || ""))) {
      return new Response(
        JSON.stringify({ error: "Current password is incorrect." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const nextHash = hashPassword(newPassword);
    await sql`
      UPDATE app_users
      SET password_hash = ${nextHash}, updated_at = NOW()
      WHERE id = ${user.id}
    `;
    invalidateAppUserCache(user.id);

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || "Failed to update password." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

import type { APIRoute } from "astro";
import { randomBytes } from "node:crypto";
import { ensureAppSchema, getAppSql } from "../../../../lib/app/db";
import { hashPassword, setAppSessionCookie } from "../../../../lib/app/auth";
import { getDefaultPermissionsForRole } from "../../../../lib/app/permissions";

export const prerender = false;

/**
 * Signs in as an active admin (or provisions a local dev admin if none exists)
 * so developers can enter the Task Manager without typing credentials.
 */
export const POST: APIRoute = async ({ cookies }) => {
  try {
    await ensureAppSchema();
    const sql = getAppSql();

    let rows = await sql`
      SELECT id, email, name, role
      FROM app_users
      WHERE is_active = true AND role = 'admin'
      ORDER BY id ASC
      LIMIT 1
    `;

    if (!rows[0]) {
      rows = await sql`
        SELECT id, email, name, role
        FROM app_users
        WHERE is_active = true
        ORDER BY id ASC
        LIMIT 1
      `;
    }

    let user = rows[0];
    if (!user) {
      const perms = getDefaultPermissionsForRole("admin");
      const pwdHash = hashPassword(randomBytes(24).toString("hex"));
      const inserted = await sql`
        INSERT INTO app_users (email, name, role, permissions, password_hash)
        VALUES ('dev@adaptif.local', 'Dev Mode', 'admin', ${JSON.stringify(perms)}::jsonb, ${pwdHash})
        ON CONFLICT (email) DO UPDATE SET is_active = true
        RETURNING id, email, name, role
      `;
      user = inserted[0];
    }

    setAppSessionCookie(cookies, Number(user.id));

    return new Response(
      JSON.stringify({
        ok: true,
        redirect: "/app/notifications",
        user: {
          id: Number(user.id),
          email: user.email,
          name: user.name,
          role: user.role,
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || "Failed to enter dev mode." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

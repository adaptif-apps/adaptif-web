import type { APIRoute } from "astro";
import { ensureAppSchema, getAppSql } from "../../../../lib/app/db";
import {
  hashPassword,
  hasAnyAdminUser,
  setAppSessionCookie,
} from "../../../../lib/app/auth";
import { getDefaultPermissionsForRole } from "../../../../lib/app/permissions";

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies }) => {
  try {
    const body = await request.json();
    const name = String(body?.name || "").trim();
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");

    if (!name || !email || password.length < 8) {
      return new Response(
        JSON.stringify({
          error: "Name, valid email, and a password of at least 8 characters are required.",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    await ensureAppSchema();
    const alreadyHasAdmin = await hasAnyAdminUser();
    if (alreadyHasAdmin) {
      return new Response(
        JSON.stringify({ error: "Ya existe un administrador configurado." }),
        { status: 403, headers: { "Content-Type": "application/json" } }
      );
    }

    const sql = getAppSql();
    const perms = getDefaultPermissionsForRole("admin");
    const pwdHash = hashPassword(password);

    const rows = await sql`
      INSERT INTO app_users (email, name, role, permissions, password_hash)
      VALUES (${email}, ${name}, 'admin', ${JSON.stringify(perms)}::jsonb, ${pwdHash})
      RETURNING id, email, name, role
    `;
    const user = rows[0];
    setAppSessionCookie(cookies, Number(user.id));

    return new Response(JSON.stringify({ ok: true, user }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || "Failed to create administrator." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

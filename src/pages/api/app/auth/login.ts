import type { APIRoute } from "astro";
import { ensureAppSchema, getAppSql } from "../../../../lib/app/db";
import { setAppSessionCookie, verifyPassword } from "../../../../lib/app/auth";

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies }) => {
  try {
    const body = await request.json();
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");

    if (!email || !password) {
      return new Response(
        JSON.stringify({ error: "Email and password are required." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    await ensureAppSchema();
    const sql = getAppSql();
    const rows = await sql`
      SELECT id, email, name, role, password_hash, is_active
      FROM app_users
      WHERE email = ${email}
      LIMIT 1
    `;
    const user = rows[0];
    if (!user || !verifyPassword(password, String(user.password_hash))) {
      return new Response(
        JSON.stringify({ error: "Invalid credentials." }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    if (!user.is_active) {
      return new Response(
        JSON.stringify({ error: "Your account is deactivated. Contact your administrator." }),
        { status: 403, headers: { "Content-Type": "application/json" } }
      );
    }

    setAppSessionCookie(cookies, Number(user.id));

    return new Response(
      JSON.stringify({
        ok: true,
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
      JSON.stringify({ error: err?.message || "Failed to sign in." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

import type { APIRoute } from "astro";
import { ensureAppSchema, getAppSql } from "../../../../lib/app/db";
import { getAppSessionUser } from "../../../../lib/app/auth";
import { hasPermission } from "../../../../lib/app/permissions";

export const prerender = false;

export const PATCH: APIRoute = async ({ params, request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  if (!hasPermission(user, "manage_clients")) {
    return new Response(JSON.stringify({ error: "Forbidden" }), {
      status: 403,
    });
  }

  const brandId = Number(params.id);
  if (!Number.isFinite(brandId) || brandId <= 0) {
    return new Response(JSON.stringify({ error: "Invalid brand ID." }), { status: 400 });
  }

  try {
    const body = await request.json();
    const name = String(body?.name || "").trim();
    const description = String(body?.description || "").trim();
    const websiteUrl = String(body?.websiteUrl || "").trim();
    const rawColors = Array.isArray(body?.brandColors)
      ? body.brandColors
          .map((c: unknown) => String(c || "").trim())
          .filter((c: string) => /^#[0-9a-fA-F]{3,8}$/.test(c))
      : [];
    const fallbackColor = String(body?.brandColor || "#48C8FF").trim() || "#48C8FF";
    const brandColors = rawColors.length > 0 ? rawColors : [fallbackColor];
    const brandColor = brandColors[0];
    const status = String(body?.status || "active").trim() || "active";

    if (!name) {
      return new Response(JSON.stringify({ error: "Brand name is required." }), {
        status: 400,
      });
    }

    await ensureAppSchema();
    const sql = getAppSql();

    const updated = await sql`
      UPDATE app_clients
      SET name = ${name},
          description = ${description},
          website_url = ${websiteUrl},
          brand_color = ${brandColor},
          brand_colors = ${JSON.stringify(brandColors)}::jsonb,
          status = ${status},
          updated_at = NOW()
      WHERE id = ${brandId}
      RETURNING *
    `;

    if (updated.length === 0) {
      return new Response(JSON.stringify({ error: "Brand not found." }), { status: 404 });
    }

    return new Response(JSON.stringify({ ok: true, brand: updated[0] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || "Failed to update brand." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

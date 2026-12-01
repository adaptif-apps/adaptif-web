import { randomBytes } from "node:crypto";
import type { APIRoute } from "astro";
import { ensureAppSchema, getAppSql } from "../../../../lib/app/db";
import { getAppSessionUser } from "../../../../lib/app/auth";
import { sendAppInvitationEmail } from "../../../../lib/app/inviteEmail";
import {
  hasPermission,
  normalizePermissions,
  type AppRole,
} from "../../../../lib/app/permissions";

export const prerender = false;

export const GET: APIRoute = async ({ cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  if (!hasPermission(user, "send_invitations")) {
    return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
  }

  await ensureAppSchema();
  const sql = getAppSql();
  const invitations = await sql`
    SELECT i.id, i.token, i.email, i.name, i.role, i.client_id, i.account_ids, i.brand_ids,
           i.permissions, i.status, i.expires_at, i.accepted_at, i.created_at,
           c.name AS client_name
    FROM app_invitations i
    LEFT JOIN app_clients c ON c.id = i.client_id
    ORDER BY i.created_at DESC
    LIMIT 100
  `;

  return new Response(JSON.stringify({ invitations }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

export const POST: APIRoute = async ({ request, cookies, url }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  if (!hasPermission(user, "send_invitations")) {
    return new Response(JSON.stringify({ error: "Forbidden" }), {
      status: 403,
    });
  }

  try {
    const body = await request.json();
    const email = String(body?.email || "").trim().toLowerCase();
    const name = String(body?.name || "").trim();
    const rawRole = String(body?.role || "client");
    const role: AppRole =
      rawRole === "admin" || rawRole === "employee" || rawRole === "client"
        ? rawRole
        : "client";
    const rawClientId = body?.clientId ? Number(body.clientId) : null;
    const accountIds: number[] = Array.isArray(body?.accountIds)
      ? Array.from(
          new Set(
            body.accountIds
              .map((v: unknown) => Number(v))
              .filter((n: number) => Number.isFinite(n) && n > 0)
          )
        )
      : [];
    const brandIds: number[] = Array.isArray(body?.brandIds)
      ? Array.from(
          new Set(
            body.brandIds
              .map((v: unknown) => Number(v))
              .filter((n: number) => Number.isFinite(n) && n > 0)
          )
        )
      : [];

    if (rawClientId && !brandIds.includes(rawClientId)) {
      brandIds.push(rawClientId);
    }
    const clientId = brandIds[0] ?? rawClientId ?? null;

    if (!email || !email.includes("@")) {
      return new Response(JSON.stringify({ error: "Invalid email." }), {
        status: 400,
      });
    }

    if (role === "client" && accountIds.length === 0 && brandIds.length === 0) {
      return new Response(
        JSON.stringify({
          error: "Please select at least one client or brand for a Client-level invitation.",
        }),
        { status: 400 }
      );
    }

    await ensureAppSchema();
    const sql = getAppSql();

    let clientName: string | null = null;
    if (brandIds.length > 0) {
      const clientRows = await sql`
        SELECT id, name FROM app_clients WHERE id = ANY(${brandIds}) ORDER BY name ASC
      `;
      if (clientRows.length === 0) {
        return new Response(JSON.stringify({ error: "Brand not found." }), {
          status: 404,
        });
      }
      clientName = clientRows.map((r: any) => String(r.name)).join(", ");
    } else if (accountIds.length > 0) {
      const accRows = await sql`
        SELECT id, name FROM app_client_accounts WHERE id = ANY(${accountIds}) ORDER BY name ASC
      `;
      if (accRows.length === 0) {
        return new Response(JSON.stringify({ error: "Client not found." }), {
          status: 404,
        });
      }
      clientName = accRows.map((r: any) => String(r.name)).join(", ");
    }

    const permissions = normalizePermissions(role, body?.permissions);
    const token = randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7); // 7 days

    const rows = await sql`
      INSERT INTO app_invitations (
        token, email, name, role, client_id, account_ids, brand_ids, permissions, invited_by, expires_at
      )
      VALUES (
        ${token},
        ${email},
        ${name},
        ${role},
        ${clientId},
        ${JSON.stringify(accountIds)}::jsonb,
        ${JSON.stringify(brandIds)}::jsonb,
        ${JSON.stringify(permissions)}::jsonb,
        ${user.id},
        ${expiresAt.toISOString()}
      )
      RETURNING id, token, email, name, role, client_id, account_ids, brand_ids, permissions, status, expires_at, created_at
    `;

    const origin = url.origin;
    const inviteUrl = `${origin}/app/invite/${token}`;
    const emailResult = await sendAppInvitationEmail({
      toEmail: email,
      toName: name,
      role,
      clientName,
      inviteUrl,
    });

    return new Response(
      JSON.stringify({
        ok: true,
        invitation: rows[0],
        inviteUrl,
        ...emailResult,
      }),
      { status: 201, headers: { "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || "Failed to create invitation." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

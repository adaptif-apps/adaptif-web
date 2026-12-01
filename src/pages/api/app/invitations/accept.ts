import type { APIRoute } from "astro";
import { ensureAppSchema, getAppSql } from "../../../../lib/app/db";
import { hashPassword, setAppSessionCookie } from "../../../../lib/app/auth";
import { normalizePermissions, type AppRole } from "../../../../lib/app/permissions";

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies }) => {
  try {
    const body = await request.json();
    const token = String(body?.token || "").trim();
    const name = String(body?.name || "").trim();
    const password = String(body?.password || "");

    if (!token || !name || password.length < 8) {
      return new Response(
        JSON.stringify({
          error: "Full name and a password of at least 8 characters are required.",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    await ensureAppSchema();
    const sql = getAppSql();

    const invRows = await sql`
      SELECT * FROM app_invitations WHERE token = ${token} LIMIT 1
    `;
    const inv = invRows[0];
    if (!inv) {
      return new Response(JSON.stringify({ error: "Invitation not found." }), {
        status: 404,
      });
    }
    if (inv.status !== "pending") {
      return new Response(
        JSON.stringify({ error: "This invitation has already been used or revoked." }),
        { status: 400 }
      );
    }
    if (new Date(inv.expires_at).getTime() < Date.now()) {
      return new Response(JSON.stringify({ error: "This invitation has expired." }), {
        status: 400,
      });
    }

    const email = String(inv.email).toLowerCase();
    const role = (inv.role as AppRole) || "client";
    const permissions = normalizePermissions(
      role,
      inv.permissions as Record<string, unknown>
    );
    const pwdHash = hashPassword(password);

    // Check if user already exists
    const existing = await sql`
      SELECT id FROM app_users WHERE email = ${email} LIMIT 1
    `;
    let userId: number;
    if (existing.length > 0) {
      userId = Number(existing[0].id);
      await sql`
        UPDATE app_users
        SET name = ${name},
            role = ${role},
            permissions = ${JSON.stringify(permissions)}::jsonb,
            password_hash = ${pwdHash},
            is_active = true,
            updated_at = NOW()
        WHERE id = ${userId}
      `;
    } else {
      const inserted = await sql`
        INSERT INTO app_users (email, name, role, permissions, password_hash)
        VALUES (${email}, ${name}, ${role}, ${JSON.stringify(permissions)}::jsonb, ${pwdHash})
        RETURNING id
      `;
      userId = Number(inserted[0].id);
    }

    // Link user to assigned client accounts, brands, and their chat rooms
    const accountIds: number[] = Array.isArray(inv.account_ids)
      ? Array.from(
          new Set(
            inv.account_ids
              .map((v: unknown) => Number(v))
              .filter((n: number) => Number.isFinite(n) && n > 0)
          )
        )
      : [];

    const brandIds: number[] = Array.isArray(inv.brand_ids)
      ? Array.from(
          new Set(
            inv.brand_ids
              .map((v: unknown) => Number(v))
              .filter((n: number) => Number.isFinite(n) && n > 0)
          )
        )
      : [];

    if (inv.client_id) {
      const cid = Number(inv.client_id);
      if (cid > 0 && !brandIds.includes(cid)) {
        brandIds.push(cid);
      }
    }

    for (const accountId of accountIds) {
      await sql`
        INSERT INTO app_account_members (account_id, user_id)
        VALUES (${accountId}, ${userId})
        ON CONFLICT (account_id, user_id) DO NOTHING
      `;

      const accRooms = await sql`
        SELECT id FROM app_chat_rooms
        WHERE type = 'account' AND account_id = ${accountId}
        LIMIT 1
      `;
      if (accRooms.length > 0) {
        await sql`
          INSERT INTO app_chat_members (room_id, user_id)
          VALUES (${Number(accRooms[0].id)}, ${userId})
          ON CONFLICT (room_id, user_id) DO NOTHING
        `;
      }
    }

    for (const clientId of brandIds) {
      await sql`
        INSERT INTO app_client_members (client_id, user_id)
        VALUES (${clientId}, ${userId})
        ON CONFLICT (client_id, user_id) DO NOTHING
      `;

      const chatRooms = await sql`
        SELECT id FROM app_chat_rooms
        WHERE type = 'client' AND client_id = ${clientId}
        LIMIT 1
      `;
      if (chatRooms.length > 0) {
        await sql`
          INSERT INTO app_chat_members (room_id, user_id)
          VALUES (${Number(chatRooms[0].id)}, ${userId})
          ON CONFLICT (room_id, user_id) DO NOTHING
        `;
      }
    }

    await sql`
      UPDATE app_invitations
      SET status = 'accepted', accepted_at = NOW()
      WHERE id = ${Number(inv.id)}
    `;

    setAppSessionCookie(cookies, userId);

    return new Response(JSON.stringify({ ok: true, userId }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || "Failed to accept invitation." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

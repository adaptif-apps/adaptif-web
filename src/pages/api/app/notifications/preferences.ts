import type { APIRoute } from "astro";
import { ensureAppSchema, getAppSql } from "../../../../lib/app/db";
import { getAppSessionUser } from "../../../../lib/app/auth";
import {
  getUserNotificationPreferences,
  normalizeNotificationPreferences,
} from "../../../../lib/app/notificationPrefs";

export const prerender = false;

export const GET: APIRoute = async ({ cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }

  await ensureAppSchema();
  const sql = getAppSql();
  const preferences = await getUserNotificationPreferences(sql, user.id);

  return new Response(JSON.stringify({ preferences }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

export const PUT: APIRoute = async ({ request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }

  try {
    const body = await request.json();
    const prefs = normalizeNotificationPreferences(body?.preferences ?? body);

    await ensureAppSchema();
    const sql = getAppSql();

    await sql`
      INSERT INTO app_notification_preferences (
        user_id,
        in_app_enabled,
        email_enabled,
        digest_mode,
        events,
        quiet_hours,
        auto_watch_created,
        auto_watch_commented,
        notify_self,
        updated_at
      )
      VALUES (
        ${user.id},
        ${prefs.inAppEnabled},
        ${prefs.emailEnabled},
        ${prefs.digestMode},
        ${JSON.stringify(prefs.events)}::jsonb,
        ${JSON.stringify(prefs.quietHours)}::jsonb,
        ${prefs.autoWatchCreated},
        ${prefs.autoWatchCommented},
        ${prefs.notifySelf},
        NOW()
      )
      ON CONFLICT (user_id) DO UPDATE SET
        in_app_enabled = EXCLUDED.in_app_enabled,
        email_enabled = EXCLUDED.email_enabled,
        digest_mode = EXCLUDED.digest_mode,
        events = EXCLUDED.events,
        quiet_hours = EXCLUDED.quiet_hours,
        auto_watch_created = EXCLUDED.auto_watch_created,
        auto_watch_commented = EXCLUDED.auto_watch_commented,
        notify_self = EXCLUDED.notify_self,
        updated_at = NOW()
    `;

    return new Response(JSON.stringify({ ok: true, preferences: prefs }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || "Failed to save preferences" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

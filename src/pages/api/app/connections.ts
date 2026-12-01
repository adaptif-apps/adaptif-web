import type { APIRoute } from "astro";
import { ensureAppSchema, getAppSql } from "../../../lib/app/db";
import { getAppSessionUser } from "../../../lib/app/auth";
import { hasPermission } from "../../../lib/app/permissions";

export const prerender = false;

export interface ConnectionStatusItem {
  id: string;
  name: string;
  provider: string;
  category: "Core Infrastructure" | "Messaging & Media" | "Security";
  connected: boolean;
  statusLabel: string;
  details: string;
  envHint: string;
}

export async function getAppConnectionsStatus(
  origin: string
): Promise<{ items: ConnectionStatusItem[]; dbLatencyMs: number | null; environment: string }> {
  const dbUrl =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    import.meta.env.DATABASE_URL ||
    import.meta.env.POSTGRES_URL ||
    "";

  let dbConnected = false;
  let dbLatencyMs: number | null = null;
  let dbHost = "Not configured";

  if (dbUrl) {
    try {
      const parsed = new URL(dbUrl);
      dbHost = parsed.hostname;
    } catch {
      dbHost = "Configured";
    }
    try {
      const t0 = Date.now();
      await ensureAppSchema();
      const sql = getAppSql();
      await sql`SELECT 1`;
      dbLatencyMs = Date.now() - t0;
      dbConnected = true;
    } catch {
      dbConnected = false;
    }
  }

  const resendKey =
    (import.meta.env.RESEND_API_KEY as string | undefined) ||
    process.env.RESEND_API_KEY ||
    "";
  const fromEmail =
    (import.meta.env.APP_FROM_EMAIL as string | undefined) ||
    process.env.APP_FROM_EMAIL ||
    (import.meta.env.ACADEMY_FROM_EMAIL as string | undefined) ||
    process.env.ACADEMY_FROM_EMAIL ||
    "";

  const blobToken =
    process.env.BLOB_READ_WRITE_TOKEN ||
    import.meta.env.BLOB_READ_WRITE_TOKEN ||
    "";

  const giphyKey =
    process.env.GIPHY_API_KEY ||
    import.meta.env.GIPHY_API_KEY ||
    "";

  const customSessionSecret =
    process.env.APP_SESSION_SECRET ||
    process.env.STUDIO_SESSION_SECRET ||
    import.meta.env.APP_SESSION_SECRET ||
    import.meta.env.STUDIO_SESSION_SECRET ||
    "";

  const baseUrl =
    (import.meta.env.APP_BASE_URL as string | undefined) ||
    process.env.APP_BASE_URL ||
    (import.meta.env.SITE_URL as string | undefined) ||
    process.env.SITE_URL ||
    origin;

  const items: ConnectionStatusItem[] = [
    {
      id: "database",
      name: "PostgreSQL Database",
      provider: "Neon Serverless",
      category: "Core Infrastructure",
      connected: dbConnected,
      statusLabel: dbConnected ? `Connected · ${dbLatencyMs} ms` : "Disconnected",
      details: dbConnected
        ? `Host: ${dbHost}`
        : "Unable to reach PostgreSQL database.",
      envHint: "DATABASE_URL",
    },
    {
      id: "email",
      name: "Transactional Email",
      provider: "Resend",
      category: "Messaging & Media",
      connected: Boolean(resendKey),
      statusLabel: resendKey ? "Connected" : "Not configured",
      details: resendKey
        ? `Sender: ${fromEmail || "Default configured sender"}`
        : "Invitations and notification emails fall back to manual copy links.",
      envHint: "RESEND_API_KEY · APP_FROM_EMAIL",
    },
    {
      id: "storage",
      name: "Media & File Storage",
      provider: "Vercel Blob",
      category: "Messaging & Media",
      connected: Boolean(blobToken),
      statusLabel: blobToken ? "Connected" : "Not configured",
      details: blobToken
        ? "Active for ticket attachments, chat files, and brand assets."
        : "File uploads require a Vercel Blob read/write token.",
      envHint: "BLOB_READ_WRITE_TOKEN",
    },
    {
      id: "giphy",
      name: "GIF Picker",
      provider: "Giphy API",
      category: "Messaging & Media",
      connected: Boolean(giphyKey),
      statusLabel: giphyKey ? "Connected" : "Not configured",
      details: giphyKey
        ? "Enabled in workspace and client chat composers."
        : "Optional integration for animated GIF search in chats.",
      envHint: "GIPHY_API_KEY",
    },
    {
      id: "auth",
      name: "Session & Auth Signing",
      provider: "HMAC-SHA256 Cookie",
      category: "Security",
      connected: Boolean(customSessionSecret || dbUrl),
      statusLabel: customSessionSecret ? "Dedicated secret" : "Fallback secret",
      details: `Base URL: ${baseUrl} · Mode: ${import.meta.env.PROD ? "Production (Secure)" : "Local Dev"}`,
      envHint: "APP_SESSION_SECRET · APP_BASE_URL",
    },
  ];

  return {
    items,
    dbLatencyMs,
    environment: import.meta.env.PROD ? "Production" : "Development",
  };
}

export const GET: APIRoute = async ({ cookies, url }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  if (!hasPermission(user, "manage_permissions")) {
    return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
  }

  const status = await getAppConnectionsStatus(url.origin);
  return new Response(JSON.stringify(status), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

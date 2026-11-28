import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { AstroCookies } from "astro";
import { ensureAppSchema, getAppSql } from "./db";
import {
  normalizePermissions,
  type AppPermissionsMap,
  type AppRole,
} from "./permissions";

const COOKIE_NAME = "adaptif_app_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days
const USER_CACHE_TTL_MS = 5000; // 5s micro-cache to avoid duplicate DB roundtrips during navigation

const userSessionCache = new Map<number, { user: AppSessionUser; exp: number }>();

export function invalidateAppUserCache(userId?: number): void {
  if (typeof userId === "number") {
    userSessionCache.delete(userId);
  } else {
    userSessionCache.clear();
  }
}

export interface AppSessionUser {
  id: number;
  email: string;
  name: string;
  role: AppRole;
  permissions: AppPermissionsMap;
  avatarUrl: string;
  isActive: boolean;
}

function getSigningSecret(): string {
  return (
    process.env.APP_SESSION_SECRET ||
    process.env.STUDIO_SESSION_SECRET ||
    process.env.DATABASE_URL ||
    import.meta.env.APP_SESSION_SECRET ||
    import.meta.env.STUDIO_SESSION_SECRET ||
    import.meta.env.DATABASE_URL ||
    "adaptif-app-session-secret"
  );
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, "hex");
    const derivedBuf = scryptSync(password, salt, 64);
    if (keyBuf.length !== derivedBuf.length) return false;
    return timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
}

function signPayload(payloadB64: string): string {
  return createHmac("sha256", getSigningSecret())
    .update(payloadB64)
    .digest("base64url");
}

export function createAppSessionToken(userId: number): string {
  const now = Date.now();
  const payload = JSON.stringify({
    uid: userId,
    iat: now,
    exp: now + SESSION_TTL_MS,
  });
  const payloadB64 = Buffer.from(payload, "utf8").toString("base64url");
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function verifyAppSessionToken(token: string | undefined): number | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return null;

  const expectedSig = signPayload(payloadB64);
  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
    if (
      typeof parsed?.uid === "number" &&
      typeof parsed?.exp === "number" &&
      parsed.exp > Date.now()
    ) {
      return parsed.uid;
    }
    return null;
  } catch {
    return null;
  }
}

export function setAppSessionCookie(cookies: AstroCookies, userId: number): void {
  cookies.set(COOKIE_NAME, createAppSessionToken(userId), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: import.meta.env.PROD,
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export function clearAppSessionCookie(cookies: AstroCookies): void {
  const token = cookies.get(COOKIE_NAME)?.value;
  const userId = verifyAppSessionToken(token);
  if (userId) invalidateAppUserCache(userId);
  cookies.delete(COOKIE_NAME, { path: "/" });
}

export async function hasAnyAdminUser(): Promise<boolean> {
  await ensureAppSchema();
  const sql = getAppSql();
  const rows = await sql`
    SELECT id FROM app_users WHERE role = 'admin' LIMIT 1
  `;
  return rows.length > 0;
}

export async function getAppSessionUser(
  cookies: AstroCookies
): Promise<AppSessionUser | null> {
  const token = cookies.get(COOKIE_NAME)?.value;
  const userId = verifyAppSessionToken(token);
  if (!userId) return null;

  const cached = userSessionCache.get(userId);
  if (cached && cached.exp > Date.now()) {
    return cached.user;
  }

  await ensureAppSchema();
  const sql = getAppSql();
  const rows = await sql`
    SELECT id, email, name, role, permissions, avatar_url, is_active
    FROM app_users
    WHERE id = ${userId}
    LIMIT 1
  `;
  const row = rows[0];
  if (!row || !row.is_active) {
    userSessionCache.delete(userId);
    return null;
  }

  const role = (row.role as AppRole) || "client";
  const sessionUser: AppSessionUser = {
    id: Number(row.id),
    email: String(row.email),
    name: String(row.name),
    role,
    permissions: normalizePermissions(role, row.permissions as Record<string, unknown>),
    avatarUrl: String(row.avatar_url || ""),
    isActive: Boolean(row.is_active),
  };

  userSessionCache.set(userId, {
    user: sessionUser,
    exp: Date.now() + USER_CACHE_TTL_MS,
  });

  return sessionUser;
}

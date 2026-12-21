// Browser- and server-safe shared email classifier (single source of truth).

export const GENERIC_EMAIL_PREFIXES = new Set([
  "hello",
  "hi",
  "hey",
  "info",
  "contact",
  "contacto",
  "support",
  "soporte",
  "help",
  "ayuda",
  "sales",
  "ventas",
  "tienda",
  "shop",
  "store",
  "team",
  "jobs",
  "careers",
  "hr",
  "rrhh",
  "privacy",
  "legal",
  "noreply",
  "no-reply",
  "admin",
  "office",
  "press",
  "media",
  "marketing",
  "growth",
  "billing",
  "orders",
  "customerservice",
]);

export function isGenericEmail(email: string): boolean {
  const local = String(email || "").split("@")[0]?.toLowerCase() || "";
  if (!local) return false;
  return GENERIC_EMAIL_PREFIXES.has(local);
}

export function isPersonalEmail(email: string): boolean {
  const clean = String(email || "").trim();
  return Boolean(clean && clean.includes("@") && !isGenericEmail(clean));
}

export interface EnvVarCheck {
  name: string;
  required: boolean;
  configured: boolean;
  group: "database" | "auth" | "storage" | "ai" | "integrations";
}

export interface EnvHealthReport {
  ok: boolean;
  missingRequired: string[];
  missingOptional: string[];
  checks: EnvVarCheck[];
  checkedAt: string;
}

const ENV_SPEC: Array<{ name: string; required: boolean; group: EnvVarCheck["group"] }> = [
  { name: "DATABASE_URL", required: true, group: "database" },
  { name: "STUDIO_SESSION_SECRET", required: false, group: "auth" },
  { name: "APP_SESSION_SECRET", required: false, group: "auth" },
  { name: "BLOB_READ_WRITE_TOKEN", required: false, group: "storage" },
  { name: "GEMINI_API_KEY", required: false, group: "ai" },
  { name: "OPENAI_API_KEY", required: false, group: "ai" },
  { name: "CLICKUP_API_TOKEN", required: false, group: "integrations" },
  { name: "GMAIL_USER", required: false, group: "integrations" },
  { name: "GMAIL_APP_PASSWORD", required: false, group: "integrations" },
];

function isEnvSet(name: string): boolean {
  const procVal = process.env[name];
  if (typeof procVal === "string" && procVal.trim().length > 0) return true;
  const metaVal = (import.meta.env as Record<string, unknown>)[name];
  return typeof metaVal === "string" && metaVal.trim().length > 0;
}

export function getEnvHealthReport(): EnvHealthReport {
  const checks: EnvVarCheck[] = ENV_SPEC.map((spec) => ({
    ...spec,
    configured: isEnvSet(spec.name),
  }));

  const missingRequired = checks.filter((c) => c.required && !c.configured).map((c) => c.name);
  const missingOptional = checks.filter((c) => !c.required && !c.configured).map((c) => c.name);

  return {
    ok: missingRequired.length === 0,
    missingRequired,
    missingOptional,
    checks,
    checkedAt: new Date().toISOString(),
  };
}

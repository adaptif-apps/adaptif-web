import { neon } from "@neondatabase/serverless";
import type { BookCallSubmissionInput } from "./bookCallDb";
import type { LeadItem } from "../data/leadsSample";

export type CrmProvider = "activecampaign" | "klaviyo" | "both" | "none";

export interface KlaviyoListItem {
  id: string;
  name: string;
}

export interface KlaviyoConfig {
  enabled: boolean;
  syncedForms: string[];
  apiKey: string;
  listId: string;
  accountEmail: string;
  accountName: string;
  cachedLists: KlaviyoListItem[];
  cachedProperties: string[];
  lastSyncedAt: string;
}

export const defaultKlaviyoConfig: KlaviyoConfig = {
  enabled: false,
  syncedForms: ["book-call"],
  apiKey: "",
  listId: "",
  accountEmail: "",
  accountName: "",
  cachedLists: [],
  cachedProperties: [],
  lastSyncedAt: "",
};

const KLAVIYO_REVISION = "2024-10-15";

function getDatabaseUrl(): string | undefined {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    import.meta.env.DATABASE_URL ||
    import.meta.env.POSTGRES_URL
  );
}

function getSql() {
  const url = getDatabaseUrl();
  if (!url) {
    throw new Error("Missing DATABASE_URL / POSTGRES_URL environment variable.");
  }
  return neon(url);
}

async function ensureSettingsTable() {
  const sql = getSql();
  await sql`
    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value JSONB NOT NULL DEFAULT '{}'::jsonb,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
}

function mergeKlaviyoConfig(raw: unknown): KlaviyoConfig {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, any>) : {};
  return {
    enabled: Boolean(obj.enabled ?? false),
    syncedForms: Array.isArray(obj.syncedForms)
      ? obj.syncedForms.map(String).filter(Boolean)
      : ["book-call"],
    apiKey: typeof obj.apiKey === "string" ? obj.apiKey.trim() : "",
    listId: typeof obj.listId === "string" ? obj.listId.trim() : "",
    accountEmail: typeof obj.accountEmail === "string" ? obj.accountEmail.trim() : "",
    accountName: typeof obj.accountName === "string" ? obj.accountName.trim() : "",
    cachedLists: Array.isArray(obj.cachedLists) ? obj.cachedLists : [],
    cachedProperties: Array.isArray(obj.cachedProperties) ? obj.cachedProperties.map(String) : [],
    lastSyncedAt: typeof obj.lastSyncedAt === "string" ? obj.lastSyncedAt : "",
  };
}

export async function getKlaviyoConfig(): Promise<KlaviyoConfig> {
  try {
    await ensureSettingsTable();
    const sql = getSql();
    const rows = await sql`
      SELECT value FROM site_settings WHERE key = 'klaviyo_config' LIMIT 1
    `;
    if (rows.length === 0) return defaultKlaviyoConfig;
    return mergeKlaviyoConfig(rows[0].value);
  } catch (err) {
    console.error("[klaviyoDb] Falling back to default config:", err);
    return defaultKlaviyoConfig;
  }
}

export async function saveKlaviyoConfig(
  patch: Partial<KlaviyoConfig> & { apiKey?: string }
): Promise<KlaviyoConfig> {
  await ensureSettingsTable();
  const current = await getKlaviyoConfig();
  const nextApiKey =
    typeof patch.apiKey === "string" && patch.apiKey.trim().length > 0
      ? patch.apiKey.trim()
      : current.apiKey;

  const next = mergeKlaviyoConfig({
    ...current,
    ...patch,
    apiKey: nextApiKey,
  });

  const sql = getSql();
  await sql`
    INSERT INTO site_settings (key, value, updated_at)
    VALUES ('klaviyo_config', ${JSON.stringify(next)}::jsonb, NOW())
    ON CONFLICT (key) DO UPDATE
    SET value = EXCLUDED.value, updated_at = NOW()
  `;
  return next;
}

export async function getActiveCrmProvider(): Promise<CrmProvider> {
  try {
    await ensureSettingsTable();
    const sql = getSql();
    const rows = await sql`
      SELECT value FROM site_settings WHERE key = 'active_crm_provider' LIMIT 1
    `;
    const p = rows[0]?.value?.provider;
    if (p === "activecampaign" || p === "klaviyo" || p === "both" || p === "none") {
      return p;
    }
    return "activecampaign";
  } catch {
    return "activecampaign";
  }
}

export async function saveActiveCrmProvider(provider: CrmProvider): Promise<CrmProvider> {
  await ensureSettingsTable();
  const sql = getSql();
  await sql`
    INSERT INTO site_settings (key, value, updated_at)
    VALUES ('active_crm_provider', ${JSON.stringify({ provider })}::jsonb, NOW())
    ON CONFLICT (key) DO UPDATE
    SET value = EXCLUDED.value, updated_at = NOW()
  `;
  return provider;
}

async function klaviyoFetch(path: string, apiKey: string, init: RequestInit = {}) {
  const res = await fetch(`https://a.klaviyo.com/api${path}`, {
    ...init,
    headers: {
      Authorization: `Klaviyo-API-Key ${apiKey.trim()}`,
      revision: KLAVIYO_REVISION,
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });

  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {}

  if (!res.ok) {
    const detail = json?.errors?.[0]?.detail || json?.errors?.[0]?.title || text || res.statusText;
    throw new Error(`Klaviyo API ${res.status}: ${detail}`);
  }
  return json;
}

export async function fetchKlaviyoAccountInfo(apiKey: string): Promise<{
  accountEmail: string;
  accountName: string;
}> {
  try {
    const json = await klaviyoFetch("/accounts/", apiKey);
    const first = Array.isArray(json?.data) ? json.data[0] : json?.data;
    const attrs = first?.attributes || {};
    const contact = attrs.contact_information || {};
    const accountEmail = String(
      contact.email || attrs.preferred_sender_email || ""
    ).trim();
    const accountName = String(
      contact.organization_name || attrs.contact_information?.organization_name || ""
    ).trim();
    return { accountEmail, accountName };
  } catch {
    return { accountEmail: "", accountName: "" };
  }
}

export async function testKlaviyoConnection(apiKey: string): Promise<{
  lists: KlaviyoListItem[];
  properties: string[];
  accountEmail: string;
  accountName: string;
}> {
  const [listsJson, properties, accountInfo] = await Promise.all([
    klaviyoFetch("/lists/", apiKey),
    fetchKlaviyoProfileProperties(apiKey).catch(() => []),
    fetchKlaviyoAccountInfo(apiKey),
  ]);
  const lists: KlaviyoListItem[] = (listsJson?.data ?? []).map((item: any) => ({
    id: String(item.id),
    name: String(item.attributes?.name || item.id),
  }));

  return {
    lists,
    properties,
    accountEmail: accountInfo.accountEmail,
    accountName: accountInfo.accountName,
  };
}

export async function fetchKlaviyoProfileProperties(apiKey: string): Promise<string[]> {
  const json = await klaviyoFetch("/profiles/?page[size]=25", apiKey);
  const keys = new Set<string>();
  for (const profile of json?.data ?? []) {
    const props = profile?.attributes?.properties;
    if (props && typeof props === "object") {
      for (const k of Object.keys(props)) {
        if (k && !k.startsWith("$")) keys.add(k);
      }
    }
  }
  return Array.from(keys).sort();
}

export async function syncLeadToKlaviyo(
  submission: BookCallSubmissionInput,
  config: KlaviyoConfig
): Promise<{ profileId: string }> {
  if (!config.apiKey) {
    throw new Error("Klaviyo Private API Key is missing.");
  }

  const parts = submission.fullName.trim().split(/\s+/).filter(Boolean);
  const firstName = parts[0] || "";
  const lastName = parts.slice(1).join(" ");

  const properties: Record<string, string> = {};
  if (submission.helpTopic) properties.help_topic = submission.helpTopic;
  if (submission.projectGoal) properties.project_goal = submission.projectGoal;
  if (submission.referenceLink) properties.reference_link = submission.referenceLink;
  if (submission.timeline) properties.timeline = submission.timeline;
  if (submission.budgetRange) properties.budget_range = submission.budgetRange;
  if (submission.notes) properties.notes = submission.notes;

  if (submission.extraFields) {
    for (const [key, val] of Object.entries(submission.extraFields)) {
      if (val && val.trim()) {
        properties[key] = val.trim();
      }
    }
  }

  const profileRes = await klaviyoFetch("/profile-import/", config.apiKey, {
    method: "POST",
    body: JSON.stringify({
      data: {
        type: "profile",
        attributes: {
          email: submission.workEmail.trim(),
          first_name: firstName,
          ...(lastName ? { last_name: lastName } : {}),
          properties,
        },
      },
    }),
  });

  const profileId = String(profileRes?.data?.id ?? "");
  if (profileId && config.listId) {
    await klaviyoFetch(`/lists/${encodeURIComponent(config.listId)}/relationships/profiles/`, config.apiKey, {
      method: "POST",
      body: JSON.stringify({
        data: [{ type: "profile", id: profileId }],
      }),
    });
  }

  return { profileId };
}

function buildLeadSignalHookServer(lead: LeadItem): string {
  const note = String(lead.webSignalNote || "").trim();
  const adsMatch = note.match(/Active ads:\s*([^.]+)\./i);
  const stackMatch = note.match(/Stack:\s*([^.]+)\./i);
  const gapsMatch = note.match(/UX gaps:\s*([^.]+)\./i);
  const ads = adsMatch ? adsMatch[1].trim() : "";
  const stack = stackMatch ? stackMatch[1].trim() : "";
  const gaps = gapsMatch ? gapsMatch[1].trim() : "";
  const site = lead.domain || lead.company || "your site";

  if (ads && gaps) {
    return `I saw ${lead.company} is investing in ${ads}${stack ? ` on ${stack}` : ""}, yet we spotted quick conversion gaps on ${site} (${gaps.toLowerCase()}).`;
  }
  if (ads) {
    return `I noticed ${lead.company} is actively running ${ads}${stack ? ` on ${stack}` : ""}.`;
  }
  if (gaps) {
    return `I took a close look at ${site}${stack ? ` (${stack})` : ""} and spotted immediate UX/conversion wins (${gaps.toLowerCase()}).`;
  }
  return note || (lead.reasons && lead.reasons[0]) || "";
}

export async function syncLeadItemToKlaviyo(
  lead: LeadItem,
  config: KlaviyoConfig,
  overrideListId?: string
): Promise<{ profileId: string }> {
  if (!config.apiKey) {
    throw new Error("Klaviyo Private API Key is missing.");
  }
  const email = (lead.email || "").trim().toLowerCase();
  if (!email || !email.includes("@")) {
    throw new Error(`Lead "${lead.name}" has no valid email address.`);
  }

  const isPlaceholder =
    /^Hiring Lead\s*\(/i.test(lead.name) ||
    /^Team\s*\(/i.test(lead.name) ||
    /^Decision Maker$/i.test(lead.name);
  const parts = isPlaceholder ? [] : lead.name.trim().split(/\s+/).filter(Boolean);
  const firstName = parts[0] || "";
  const lastName = parts.slice(1).join(" ");

  const note = String(lead.webSignalNote || "");
  const ads = note.match(/Active ads:\s*([^.]+)\./i)?.[1]?.trim() || "";
  const stack = note.match(/Stack:\s*([^.]+)\./i)?.[1]?.trim() || "";
  const gaps = note.match(/UX gaps:\s*([^.]+)\./i)?.[1]?.trim() || "";

  const properties: Record<string, string | number> = {
    company: lead.company,
    domain: lead.domain,
    role: lead.role,
    adaptif_fit_score: lead.fitScore,
    email_status: lead.emailStatus,
    outreach_status: lead.outreachStatus || "new",
    discovery_source: lead.source,
    signal_hook: buildLeadSignalHookServer(lead),
  };
  if (ads) properties.ad_pixels = ads;
  if (stack) properties.tech_stack = stack;
  if (gaps) properties.ux_gaps = gaps;
  if (lead.location) properties.location = lead.location;

  const profileRes = await klaviyoFetch("/profile-import/", config.apiKey, {
    method: "POST",
    body: JSON.stringify({
      data: {
        type: "profile",
        attributes: {
          email,
          ...(firstName ? { first_name: firstName } : {}),
          ...(lastName ? { last_name: lastName } : {}),
          organization: lead.company,
          title: lead.role,
          properties,
        },
      },
    }),
  });

  const profileId = String(profileRes?.data?.id ?? "");
  const targetListId = (overrideListId || config.listId || "").trim();
  if (profileId && targetListId) {
    await klaviyoFetch(`/lists/${encodeURIComponent(targetListId)}/relationships/profiles/`, config.apiKey, {
      method: "POST",
      body: JSON.stringify({
        data: [{ type: "profile", id: profileId }],
      }),
    });
  }

  // Track Klaviyo event so Flows can trigger on lead qualification / signals
  try {
    await klaviyoFetch("/events/", config.apiKey, {
      method: "POST",
      body: JSON.stringify({
        data: {
          type: "event",
          attributes: {
            metric: {
              data: {
                type: "metric",
                attributes: { name: "Adaptif Lead Synced" },
              },
            },
            profile: {
              data: {
                type: "profile",
                attributes: { email },
              },
            },
            properties: {
              company: lead.company,
              domain: lead.domain,
              fit_score: lead.fitScore,
              ad_pixels: ads,
              tech_stack: stack,
              ux_gaps: gaps,
              outreach_status: lead.outreachStatus || "new",
            },
          },
        },
      }),
    });
  } catch (evErr) {
    console.warn("[klaviyoDb] Event tracking warning:", evErr);
  }

  return { profileId };
}

import { neon } from "@neondatabase/serverless";
import type { LeadItem } from "../data/leadsSample";
import type { PipelineTagItem } from "./leadsDb";

export const TEST_CLICKUP_WORKSPACE_ID = "90131193230";
export const TEST_CLICKUP_SPACE_ID = "1400310000004185";
export const TEST_CLICKUP_SPACE_NAME = "[Test] Adaptif Lab - Sales";
export const PROTECTED_PRODUCTION_SPACE_ID = "90138860196";

export interface ClickUpListOption {
  id: string;
  name: string;
  folderName?: string;
  statusCount?: number;
}

export interface ClickUpConfig {
  enabled: boolean;
  workspaceId: string;
  spaceId: string;
  spaceName: string;
  defaultListId: string;
  apiToken: string;
  webhookId: string;
  cachedLists: ClickUpListOption[];
  lastSyncedAt: string;
}

export const defaultClickUpConfig: ClickUpConfig = {
  enabled: true,
  workspaceId: TEST_CLICKUP_WORKSPACE_ID,
  spaceId: TEST_CLICKUP_SPACE_ID,
  spaceName: TEST_CLICKUP_SPACE_NAME,
  defaultListId: "1400310000010083", // Hot Leads inside [Test] Adaptif Lab - Sales
  apiToken: "",
  webhookId: "",
  cachedLists: [],
  lastSyncedAt: "",
};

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

function getEnvToken(): string {
  return (
    process.env.CLICKUP_API_TOKEN ||
    import.meta.env.CLICKUP_API_TOKEN ||
    ""
  ).trim();
}

function mergeClickUpConfig(raw: unknown): ClickUpConfig {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, any>) : {};
  const rawSpaceId = typeof obj.spaceId === "string" ? obj.spaceId.trim() : "";
  const safeSpaceId =
    rawSpaceId && rawSpaceId !== PROTECTED_PRODUCTION_SPACE_ID
      ? rawSpaceId
      : TEST_CLICKUP_SPACE_ID;

  const dbToken = typeof obj.apiToken === "string" ? obj.apiToken.trim() : "";
  return {
    enabled: Boolean(obj.enabled ?? true),
    workspaceId:
      typeof obj.workspaceId === "string" && obj.workspaceId.trim()
        ? obj.workspaceId.trim()
        : TEST_CLICKUP_WORKSPACE_ID,
    spaceId: safeSpaceId,
    spaceName:
      typeof obj.spaceName === "string" && obj.spaceName.trim()
        ? obj.spaceName.trim()
        : TEST_CLICKUP_SPACE_NAME,
    defaultListId:
      typeof obj.defaultListId === "string" && obj.defaultListId.trim()
        ? obj.defaultListId.trim()
        : defaultClickUpConfig.defaultListId,
    apiToken: dbToken || getEnvToken(),
    webhookId: typeof obj.webhookId === "string" ? obj.webhookId.trim() : "",
    cachedLists: Array.isArray(obj.cachedLists) ? obj.cachedLists : [],
    lastSyncedAt: typeof obj.lastSyncedAt === "string" ? obj.lastSyncedAt : "",
  };
}

export async function getClickUpConfig(): Promise<ClickUpConfig> {
  try {
    await ensureSettingsTable();
    const sql = getSql();
    const rows = await sql`
      SELECT value FROM site_settings WHERE key = 'clickup_config' LIMIT 1
    `;
    if (rows.length === 0) return mergeClickUpConfig({});
    return mergeClickUpConfig(rows[0].value);
  } catch (err) {
    console.error("[clickupDb] Falling back to default config:", err);
    return mergeClickUpConfig({});
  }
}

export async function saveClickUpConfig(
  patch: Partial<ClickUpConfig>
): Promise<ClickUpConfig> {
  if (patch.spaceId === PROTECTED_PRODUCTION_SPACE_ID) {
    throw new Error("Protected production space Adaptif Lab - Sales cannot be modified.");
  }
  await ensureSettingsTable();
  const current = await getClickUpConfig();
  const nextToken =
    typeof patch.apiToken === "string" && patch.apiToken.trim().length > 0
      ? patch.apiToken.trim()
      : current.apiToken;

  const next = mergeClickUpConfig({
    ...current,
    ...patch,
    apiToken: nextToken,
  });

  const sql = getSql();
  await sql`
    INSERT INTO site_settings (key, value, updated_at)
    VALUES ('clickup_config', ${JSON.stringify(next)}::jsonb, NOW())
    ON CONFLICT (key) DO UPDATE
    SET value = EXCLUDED.value, updated_at = NOW()
  `;
  return next;
}

async function clickUpFetch<T = any>(
  path: string,
  token: string,
  init: RequestInit = {}
): Promise<T> {
  if (!token) {
    throw new Error("ClickUp API Token is not configured.");
  }
  const res = await fetch(`https://api.clickup.com/api/v2${path}`, {
    ...init,
    headers: {
      Authorization: token,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    const msg = data?.err || data?.error || `ClickUp HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data as T;
}

export async function fetchClickUpLists(cfg: ClickUpConfig): Promise<ClickUpListOption[]> {
  if (!cfg.apiToken) return cfg.cachedLists || [];
  if (cfg.spaceId === PROTECTED_PRODUCTION_SPACE_ID) {
    throw new Error("Refusing to read/write protected production space.");
  }

  const [folderlessRes, foldersRes] = await Promise.all([
    clickUpFetch<{ lists?: any[] }>(`/space/${cfg.spaceId}/list?archived=false`, cfg.apiToken),
    clickUpFetch<{ folders?: any[] }>(`/space/${cfg.spaceId}/folder?archived=false`, cfg.apiToken),
  ]);

  const lists: ClickUpListOption[] = [];

  for (const folder of foldersRes.folders || []) {
    for (const l of folder.lists || []) {
      lists.push({
        id: String(l.id),
        name: String(l.name),
        folderName: String(folder.name || ""),
        statusCount: Array.isArray(l.statuses) ? l.statuses.length : undefined,
      });
    }
  }

  for (const l of folderlessRes.lists || []) {
    lists.push({
      id: String(l.id),
      name: String(l.name),
      statusCount: Array.isArray(l.statuses) ? l.statuses.length : undefined,
    });
  }

  await saveClickUpConfig({ cachedLists: lists }).catch(() => {});
  return lists;
}

export function resolvePipelineStatusLabel(
  outreachStatus: string | undefined,
  pipelineStatuses: PipelineTagItem[] = []
): string {
  const norm = String(outreachStatus || "new").trim().toLowerCase();
  const match = pipelineStatuses.find((p) => p.value.toLowerCase() === norm);
  if (match?.label) return match.label;
  return norm.charAt(0).toUpperCase() + norm.slice(1);
}

export function normalizeClickUpStatusToPipeline(
  clickupStatus: string,
  pipelineStatuses: PipelineTagItem[] = []
): string {
  const raw = String(clickupStatus || "").trim();
  const lower = raw.toLowerCase();
  const match = pipelineStatuses.find(
    (p) => p.value.toLowerCase() === lower || p.label.toLowerCase() === lower
  );
  if (match) return match.value;
  return lower.replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32) || "new";
}

function buildLeadMarkdownDescription(lead: LeadItem): string {
  const socials = [
    lead.contactLinks?.twitter ? `X/Twitter: ${lead.contactLinks.twitter}` : "",
    lead.contactLinks?.instagram ? `Instagram: ${lead.contactLinks.instagram}` : "",
    lead.contactLinks?.facebook ? `Facebook: ${lead.contactLinks.facebook}` : "",
    lead.contactLinks?.blog ? `Blog: ${lead.contactLinks.blog}` : "",
    lead.contactLinks?.contactForm ? `Contact Form: ${lead.contactLinks.contactForm}` : "",
  ].filter(Boolean);

  const lines = [
    `### Contact Information`,
    `- **Name:** ${lead.name}`,
    `- **Role:** ${lead.role || "N/A"}`,
    `- **Company:** ${lead.company}`,
    `- **Website:** ${lead.domain ? `https://${lead.domain}` : "N/A"}`,
    `- **Email:** ${lead.email || "N/A"} (${lead.emailStatus})`,
    `- **Phone / WhatsApp:** ${lead.phone || "N/A"}`,
    `- **Location:** ${lead.location || "N/A"}`,
    `- **Department:** ${lead.department || "N/A"}`,
    `- **Company Size:** ${lead.employees || 0} employees`,
    `- **LinkedIn:** ${lead.linkedinUrl || "N/A"}`,
    ...(socials.length ? [`- **Social & Links:** ${socials.join(" | ")}`] : []),
    ``,
    `### Adaptif Fit & Web Intelligence`,
    `- **Adaptif Fit:** ${lead.fitScore}% (Company ${lead.fitBreakdown?.companyFit ?? 0}%, Pain ${lead.fitBreakdown?.painSignal ?? 0}%, Reachability ${lead.fitBreakdown?.reachability ?? 0}%)`,
    `- **Source:** ${lead.source}`,
    `- **Detected Signals:** ${(lead.reasons || []).join(", ") || "None"}`,
    `- **Keywords:** ${(lead.keywords || []).join(", ") || "None"}`,
    `- **Notes:** ${lead.webSignalNote || "N/A"}`,
  ];
  return lines.join("\n");
}

async function resolveTargetStatusForList(
  listId: string,
  desiredLabel: string,
  token: string
): Promise<string | undefined> {
  try {
    const listData = await clickUpFetch<{ statuses?: Array<{ status: string }>; space?: { id: string } }>(
      `/list/${listId}`,
      token
    );
    if (listData?.space?.id === PROTECTED_PRODUCTION_SPACE_ID) {
      throw new Error("Target list belongs to protected production space.");
    }
    const statuses = listData.statuses || [];
    const exact = statuses.find(
      (s) => s.status.toLowerCase() === desiredLabel.toLowerCase()
    );
    if (exact) return exact.status;
    return undefined;
  } catch (err) {
    if (err instanceof Error && err.message.includes("protected production space")) {
      throw err;
    }
    return undefined;
  }
}

export async function syncLeadItemToClickUp(
  lead: LeadItem,
  cfg: ClickUpConfig,
  targetListId: string,
  pipelineStatuses: PipelineTagItem[] = []
): Promise<{
  taskId: string;
  taskUrl: string;
  listId: string;
  listName: string;
  syncedAt: string;
}> {
  if (cfg.spaceId === PROTECTED_PRODUCTION_SPACE_ID) {
    throw new Error("Protected production space cannot be modified.");
  }
  const listId = (targetListId || cfg.defaultListId || "").trim();
  if (!listId) {
    throw new Error("Select a target ClickUp list first.");
  }

  const desiredLabel = resolvePipelineStatusLabel(lead.outreachStatus, pipelineStatuses);
  const validListStatus = await resolveTargetStatusForList(listId, desiredLabel, cfg.apiToken);

  const taskName = `${lead.name} | ${lead.company}`;
  const markdownDescription = buildLeadMarkdownDescription(lead);

  let task: any = null;

  if (lead.clickupTaskId) {
    try {
      const updatePayload: Record<string, any> = {
        name: taskName,
        description: markdownDescription,
        markdown_description: markdownDescription,
      };
      if (validListStatus) {
        updatePayload.status = validListStatus;
      }
      task = await clickUpFetch(`/task/${lead.clickupTaskId}`, cfg.apiToken, {
        method: "PUT",
        body: JSON.stringify(updatePayload),
      });
    } catch {
      task = null;
    }
  }

  if (!task) {
    const createPayload: Record<string, any> = {
      name: taskName,
      description: markdownDescription,
      markdown_description: markdownDescription,
      tags: [`pipeline:${desiredLabel.toLowerCase()}`],
    };
    if (validListStatus) {
      createPayload.status = validListStatus;
    }
    task = await clickUpFetch(`/list/${listId}/task`, cfg.apiToken, {
      method: "POST",
      body: JSON.stringify(createPayload),
    });
  }

  // Populate matching ClickUp custom fields (e.g. WhatsApp / Phone / Email / Website) if present on list
  if (task?.id) {
    try {
      const fieldsRes = await clickUpFetch<{ fields?: Array<{ id: string; name: string; type: string }> }>(
        `/list/${listId}/field`,
        cfg.apiToken
      );
      for (const f of fieldsRes.fields || []) {
        const fname = String(f.name || "").toLowerCase();
        let val: string | null = null;
        if ((fname.includes("whatsapp") || fname.includes("phone")) && lead.phone) {
          val = lead.phone;
        } else if (fname.includes("email") && lead.email) {
          val = lead.email;
        } else if ((fname.includes("website") || fname.includes("domain")) && lead.domain) {
          val = `https://${lead.domain}`;
        }
        if (val) {
          await clickUpFetch(`/task/${task.id}/field/${f.id}`, cfg.apiToken, {
            method: "POST",
            body: JSON.stringify({ value: val }),
          }).catch(() => {});
        }
      }
    } catch {}
  }

  const listName =
    cfg.cachedLists.find((l) => l.id === listId)?.name ||
    task?.list?.name ||
    "ClickUp List";

  return {
    taskId: String(task.id),
    taskUrl: String(task.url || `https://app.clickup.com/t/${task.id}`),
    listId: String(task?.list?.id || listId),
    listName: String(listName),
    syncedAt: new Date().toISOString(),
  };
}

export async function updateClickUpTaskPipeline(
  taskId: string,
  outreachStatus: string,
  cfg: ClickUpConfig,
  pipelineStatuses: PipelineTagItem[] = []
): Promise<{ updated: boolean; reason?: string }> {
  if (!cfg.apiToken || !taskId) {
    return { updated: false, reason: "Missing ClickUp token or taskId" };
  }
  if (cfg.spaceId === PROTECTED_PRODUCTION_SPACE_ID) {
    return { updated: false, reason: "Protected production space" };
  }

  const taskInfo = await clickUpFetch<{
    id: string;
    space?: { id: string };
    list?: { id: string };
  }>(`/task/${taskId}`, cfg.apiToken);

  if (taskInfo?.space?.id === PROTECTED_PRODUCTION_SPACE_ID) {
    return { updated: false, reason: "Task belongs to protected production space" };
  }

  const desiredLabel = resolvePipelineStatusLabel(outreachStatus, pipelineStatuses);
  const listId = taskInfo?.list?.id || cfg.defaultListId;
  const validListStatus = listId
    ? await resolveTargetStatusForList(listId, desiredLabel, cfg.apiToken)
    : undefined;

  if (validListStatus) {
    await clickUpFetch(`/task/${taskId}`, cfg.apiToken, {
      method: "PUT",
      body: JSON.stringify({ status: validListStatus }),
    });
    return { updated: true };
  }

  // Fallback for custom pipeline tags not yet added as a ClickUp list status
  await clickUpFetch(
    `/task/${taskId}/tag/${encodeURIComponent(desiredLabel.toLowerCase())}`,
    cfg.apiToken,
    { method: "POST" }
  ).catch(() => {});

  return { updated: false, reason: `Status "${desiredLabel}" not present on ClickUp list` };
}

export async function fetchAllTasksInTestSpace(cfg: ClickUpConfig): Promise<
  Array<{
    id: string;
    status: string;
    spaceId: string;
    listId: string;
    listName: string;
    url: string;
    dateUpdated: string;
  }>
> {
  if (!cfg.apiToken) return [];
  if (cfg.spaceId === PROTECTED_PRODUCTION_SPACE_ID) {
    throw new Error("Refusing to query protected production space.");
  }

  const data = await clickUpFetch<{ tasks?: any[] }>(
    `/team/${cfg.workspaceId}/task?space_ids[]=${encodeURIComponent(cfg.spaceId)}&include_closed=true&subtasks=true`,
    cfg.apiToken
  );

  return (data.tasks || []).map((t) => ({
    id: String(t.id),
    status: String(t?.status?.status || ""),
    spaceId: String(t?.space?.id || cfg.spaceId),
    listId: String(t?.list?.id || ""),
    listName: String(t?.list?.name || ""),
    url: String(t?.url || `https://app.clickup.com/t/${t.id}`),
    dateUpdated: String(t?.date_updated || ""),
  }));
}

export async function registerClickUpTestWebhook(
  cfg: ClickUpConfig,
  endpointUrl: string
): Promise<{ webhookId: string; endpoint: string }> {
  if (!cfg.apiToken) {
    throw new Error("ClickUp API Token is not configured.");
  }
  if (cfg.spaceId === PROTECTED_PRODUCTION_SPACE_ID) {
    throw new Error("Refusing to register webhook on protected production space.");
  }

  // Check existing webhooks to avoid duplicates
  const existing = await clickUpFetch<{ webhooks?: any[] }>(
    `/team/${cfg.workspaceId}/webhook`,
    cfg.apiToken
  ).catch(() => ({ webhooks: [] }));

  const match = (existing.webhooks || []).find(
    (w) => String(w.endpoint || "") === endpointUrl && String(w.space_id || "") === cfg.spaceId
  );
  if (match?.id) {
    await saveClickUpConfig({ webhookId: String(match.id) }).catch(() => {});
    return { webhookId: String(match.id), endpoint: endpointUrl };
  }

  const created = await clickUpFetch<{ id?: string; webhook?: { id?: string } }>(
    `/team/${cfg.workspaceId}/webhook`,
    cfg.apiToken,
    {
      method: "POST",
      body: JSON.stringify({
        endpoint: endpointUrl,
        events: ["taskStatusUpdated"],
        space_id: Number(cfg.spaceId),
      }),
    }
  );
  const webhookId = String(created?.id || created?.webhook?.id || "");
  if (webhookId) {
    await saveClickUpConfig({ webhookId }).catch(() => {});
  }
  return { webhookId, endpoint: endpointUrl };
}

import type { APIRoute } from "astro";
import {
  fetchAllTasksInTestSpace,
  fetchClickUpLists,
  getClickUpConfig,
  normalizeClickUpStatusToPipeline,
  PROTECTED_PRODUCTION_SPACE_ID,
  registerClickUpTestWebhook,
  saveClickUpConfig,
  syncLeadItemToClickUp,
} from "../../../lib/clickupDb";
import {
  getClickUpLinkedLeads,
  getLeadById,
  getScrapeSettings,
  markLeadClickUpSynced,
  updateLeadOutreachStatus,
} from "../../../lib/leadsDb";

export const prerender = false;

async function pullUpdatesFromClickUp() {
  const [cfg, settings, linkedLeads] = await Promise.all([
    getClickUpConfig(),
    getScrapeSettings(),
    getClickUpLinkedLeads(),
  ]);

  if (!cfg.apiToken || linkedLeads.length === 0) {
    return { checked: linkedLeads.length, updated: 0, updates: [] as Array<{ leadId: string; status: string }> };
  }

  const tasks = await fetchAllTasksInTestSpace(cfg);
  const taskMap = new Map(tasks.map((t) => [t.id, t]));
  const updates: Array<{ leadId: string; status: string }> = [];

  for (const lead of linkedLeads) {
    if (!lead.clickupTaskId) continue;
    const task = taskMap.get(lead.clickupTaskId);
    if (!task || !task.status) continue;
    const normalized = normalizeClickUpStatusToPipeline(
      task.status,
      settings.pipelineStatuses
    );
    const current = String(lead.outreachStatus || "new").toLowerCase();
    if (normalized && normalized !== current) {
      await updateLeadOutreachStatus(lead.id, normalized);
      updates.push({ leadId: lead.id, status: normalized });
    }
  }

  if (updates.length > 0) {
    await saveClickUpConfig({ lastSyncedAt: new Date().toISOString() }).catch(() => {});
  }

  return { checked: linkedLeads.length, updated: updates.length, updates };
}

export const GET: APIRoute = async ({ url }) => {
  try {
    const cfg = await getClickUpConfig();
    const shouldPull = url.searchParams.get("pull") === "1";
    const lists = cfg.apiToken ? await fetchClickUpLists(cfg).catch(() => cfg.cachedLists) : cfg.cachedLists;
    const pullResult = shouldPull ? await pullUpdatesFromClickUp().catch(() => null) : null;

    return new Response(
      JSON.stringify({
        ok: true,
        configured: Boolean(cfg.apiToken),
        spaceId: cfg.spaceId,
        spaceName: cfg.spaceName,
        defaultListId: cfg.defaultListId,
        lastSyncedAt: cfg.lastSyncedAt,
        lists,
        pullResult,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("[api/leads/clickup-sync] GET failed:", err);
    return new Response(
      JSON.stringify({ ok: false, error: "Failed to load ClickUp configuration." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const action = String(body?.action || "sync");

    if (action === "pull") {
      const pullResult = await pullUpdatesFromClickUp();
      return new Response(JSON.stringify({ ok: true, ...pullResult }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (action === "import-from-clickup") {
      return new Response(
        JSON.stringify({
          ok: false,
          error: "Importing leads from ClickUp into the database is disabled. Leads can only be pushed from Adaptif Leads to ClickUp.",
        }),
        { status: 403, headers: { "Content-Type": "application/json" } }
      );
    }

    if (action === "register-webhook") {
      const origin = String(body?.origin || new URL(request.url).origin).replace(/\/+$/, "");
      if (/localhost|127\.0\.0\.1/.test(origin)) {
        return new Response(
          JSON.stringify({
            ok: false,
            error: "Webhooks require a public HTTPS URL. Deploy to Vercel and click Register Webhook there.",
          }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }
      const cfg = await getClickUpConfig();
      const res = await registerClickUpTestWebhook(cfg, `${origin}/api/webhooks/clickup`);
      return new Response(JSON.stringify({ ok: true, ...res }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (action === "save-settings") {
      if (body?.spaceId === PROTECTED_PRODUCTION_SPACE_ID) {
        return new Response(
          JSON.stringify({ ok: false, error: "Original Adaptif Lab - Sales space is protected." }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }
      const next = await saveClickUpConfig({
        defaultListId: typeof body?.defaultListId === "string" ? body.defaultListId.trim() : undefined,
        apiToken: typeof body?.apiToken === "string" && body.apiToken.trim() ? body.apiToken.trim() : undefined,
        enabled: typeof body?.enabled === "boolean" ? body.enabled : undefined,
      });
      const lists = next.apiToken ? await fetchClickUpLists(next).catch(() => next.cachedLists) : next.cachedLists;
      return new Response(
        JSON.stringify({
          ok: true,
          configured: Boolean(next.apiToken),
          spaceId: next.spaceId,
          spaceName: next.spaceName,
          defaultListId: next.defaultListId,
          lists,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    const rawIds = Array.isArray(body?.leadIds)
      ? body.leadIds
      : body?.leadId
      ? [body.leadId]
      : [];
    const leadIds = Array.from(
      new Set(rawIds.map((id: unknown) => String(id || "").trim()).filter(Boolean))
    );

    if (leadIds.length === 0) {
      return new Response(
        JSON.stringify({ ok: false, error: "At least one leadId is required." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const [cfg, settings] = await Promise.all([getClickUpConfig(), getScrapeSettings()]);
    if (!cfg.apiToken) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: "ClickUp API Token is not configured. Add it in Settings -> CRM & Lifecycle -> ClickUp Sync.",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const targetListId =
      typeof body?.listId === "string" && body.listId.trim()
        ? body.listId.trim()
        : cfg.defaultListId;

    let synced = 0;
    const syncedItems: Array<{
      leadId: string;
      taskId: string;
      taskUrl: string;
      listId: string;
      listName: string;
      syncedAt: string;
    }> = [];
    const errors: string[] = [];

    for (const id of leadIds) {
      const lead = await getLeadById(id);
      if (!lead) continue;
      try {
        const res = await syncLeadItemToClickUp(
          lead,
          cfg,
          targetListId,
          settings.pipelineStatuses
        );
        const syncedAt = await markLeadClickUpSynced(id, {
          taskId: res.taskId,
          taskUrl: res.taskUrl,
          listId: res.listId,
          listName: res.listName,
        });
        syncedItems.push({
          leadId: id,
          taskId: res.taskId,
          taskUrl: res.taskUrl,
          listId: res.listId,
          listName: res.listName,
          syncedAt,
        });
        synced += 1;
      } catch (err) {
        errors.push(`${lead.company}: ${err instanceof Error ? err.message : "Sync error"}`);
      }
    }

    await saveClickUpConfig({ lastSyncedAt: new Date().toISOString() }).catch(() => {});

    return new Response(
      JSON.stringify({
        ok: synced > 0 || errors.length === 0,
        synced,
        syncedItems,
        errors,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("[api/leads/clickup-sync] POST failed:", err);
    return new Response(
      JSON.stringify({ ok: false, error: "Failed to sync leads to ClickUp." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

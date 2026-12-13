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
  replaceAllLeadsFromClickUp,
  updateLeadContactLinks,
  updateLeadEnrichment,
  updateLeadOutreachStatus,
} from "../../../lib/leadsDb";
import { scanLeadWebsite } from "../../../lib/leadsScraper";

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
      const [cfg, settings] = await Promise.all([getClickUpConfig(), getScrapeSettings()]);
      if (!cfg.apiToken) {
        return new Response(JSON.stringify({ ok: false, error: "Missing ClickUp API Token." }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }

      const rawRes = await fetch(
        `https://api.clickup.com/api/v2/team/${cfg.workspaceId}/task?space_ids[]=${encodeURIComponent(cfg.spaceId)}&include_closed=true&subtasks=false`,
        { headers: { Authorization: cfg.apiToken } }
      );
      const rawJson = await rawRes.json();
      const tasks = Array.isArray(rawJson?.tasks) ? rawJson.tasks : [];

      const KNOWN_COMPANY_DOMAINS: Record<string, string> = {
        "yumyum videos": "yumyumvideos.com",
        "transactioncity": "transactioncity.com",
        "la barra brew coffee": "labarrabrew.com",
        "tradeinn": "tradeinn.com",
        "designer plants": "designerplants.com",
        "vitalis navitas": "vitalisnavitas.com",
        "morganic": "morganic.com",
        "bingo app": "bingoapp.com",
      };

      const parsedLeads = tasks.map((t: any, idx: number) => {
        const rawTitle = String(t.name || "").trim();
        const dashIdx = rawTitle.indexOf(" - ");
        let personName = rawTitle;
        let companyName = "";
        if (dashIdx > 0) {
          personName = rawTitle.slice(0, dashIdx).trim();
          companyName = rawTitle.slice(dashIdx + 3).trim();
        } else {
          personName = rawTitle.replace(/\s*\([^)]*\)\s*/g, " ").trim();
          companyName = `${personName} (${t.list?.name || "ClickUp"})`;
        }

        const cfs = Array.isArray(t.custom_fields) ? t.custom_fields : [];
        const waField = cfs.find((f: any) => /whatsapp|phone|tel/i.test(String(f.name || "")) && f.value);
        const phone = waField ? String(waField.value).trim() : undefined;

        const desc = String(t.description || "");
        const emailMatch = desc.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
        const urlMatch = desc.match(/https?:\/\/[^\s)]+/i);
        const rawDomainFromUrl = urlMatch
          ? urlMatch[0].replace(/^https?:\/\/(www\.)?/i, "").split("/")[0].toLowerCase()
          : "";

        const companyKey = companyName.toLowerCase();
        const domain =
          rawDomainFromUrl ||
          KNOWN_COMPANY_DOMAINS[companyKey] ||
          (dashIdx > 0 ? `${companyKey.replace(/[^a-z0-9]/g, "")}.com` : "");

        const status = normalizeClickUpStatusToPipeline(
          String(t.status?.status || "new"),
          settings.pipelineStatuses
        );

        const linkedinUrl = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(
          `${personName} ${dashIdx > 0 ? companyName : ""}`.trim()
        )}`;

        return {
          id: `cu-${String(t.id)}-${idx + 1}`,
          name: personName,
          role: t.list?.name === "Members" ? "Client / Member" : "Decision Maker",
          company: companyName,
          domain,
          fitScore: 60,
          fitCompany: 60,
          fitSignal: 60,
          fitReachability: phone ? 75 : 50,
          reasons: ["ClickUp Pipeline"],
          email: emailMatch ? emailMatch[0].toLowerCase() : "",
          emailStatus: (emailMatch ? "inferred" : "pending") as "verified" | "inferred" | "pending",
          outreachStatus: status,
          phone,
          linkedinUrl,
          contactLinks: {},
          location: "Remote",
          department: "Leadership",
          employees: 15,
          keywords: ["clickup", String(t.list?.name || "sales").toLowerCase()],
          webSignalNote: desc ? desc.slice(0, 220) : `Imported from ClickUp (${t.list?.name || "Sales"})`,
          clickupTaskId: String(t.id),
          clickupTaskUrl: String(t.url || `https://app.clickup.com/t/${t.id}`),
          clickupListId: String(t.list?.id || ""),
          clickupListName: String(t.list?.name || ""),
        };
      });

      const inserted = await replaceAllLeadsFromClickUp(parsedLeads);
      let enrichedCount = 0;

      for (const lead of inserted) {
        if (!lead.domain) continue;
        try {
          const enriched = await scanLeadWebsite(lead);
          await updateLeadEnrichment(lead.id, enriched);

          // Extract social / blog / contact links from homepage HTML when reachable
          try {
            const resp = await fetch(`https://${enriched.domain}`, {
              headers: { "User-Agent": "Mozilla/5.0 (compatible; AdaptifBot/1.0)" },
              signal: AbortSignal.timeout(3500),
            });
            if (resp.ok) {
              const html = await resp.text();
              const hrefs = Array.from(html.matchAll(/href=["'](https?:\/\/[^"']+|\/[^"']+)["']/gi)).map((m) => m[1]);
              const contactLinks: Record<string, string> = {};
              for (const h of hrefs) {
                const low = h.toLowerCase();
                if (!contactLinks.twitter && (low.includes("twitter.com/") || low.includes("x.com/"))) contactLinks.twitter = h;
                if (!contactLinks.instagram && low.includes("instagram.com/")) contactLinks.instagram = h;
                if (!contactLinks.facebook && low.includes("facebook.com/")) contactLinks.facebook = h;
                if (!contactLinks.blog && (low.includes("/blog") || low.includes("blog."))) {
                  contactLinks.blog = h.startsWith("http") ? h : `https://${enriched.domain}${h}`;
                }
                if (!contactLinks.contactForm && (low.includes("/contact") || low.includes("/book") || low.includes("calendly.com"))) {
                  contactLinks.contactForm = h.startsWith("http") ? h : `https://${enriched.domain}${h}`;
                }
              }
              if (Object.keys(contactLinks).length > 0) {
                await updateLeadContactLinks(lead.id, contactLinks);
              }
            }
          } catch {}

          enrichedCount += 1;
        } catch {
          // Domain did not resolve or timed out; keep base ClickUp lead intact
        }
      }

      await saveClickUpConfig({ lastSyncedAt: new Date().toISOString() }).catch(() => {});

      return new Response(
        JSON.stringify({
          ok: true,
          imported: inserted.length,
          enriched: enrichedCount,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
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

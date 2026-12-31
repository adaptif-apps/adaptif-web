import type { APIRoute } from "astro";
import { getClickUpConfig, syncLeadItemToClickUp } from "../../../lib/clickupDb";
import {
  deleteLeadsByIds,
  getScrapeSettings,
  markLeadsOpened,
  updateLeadConfirmedInfo,
} from "../../../lib/leadsDb";
import { reclassifyLegacyGenericEmails } from "../../../lib/scraper/reclassifyEmails";

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const action = String(body?.action || "").trim();

    if (action === "reclassify-emails") {
      const summary = await reclassifyLegacyGenericEmails();
      return new Response(JSON.stringify({ ok: true, ...summary }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (action === "mark-opened") {
      const markAll = body?.all === true;
      const rawIds = Array.isArray(body?.leadIds)
        ? body.leadIds
        : body?.leadId
        ? [body.leadId]
        : [];
      const result = await markLeadsOpened(markAll ? "all" : rawIds);
      return new Response(JSON.stringify({ ok: true, ...result }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (action === "delete") {
      const rawIds = Array.isArray(body?.leadIds)
        ? body.leadIds
        : body?.leadId
        ? [body.leadId]
        : [];
      const leadIds = Array.from(
        new Set(rawIds.map((id: unknown) => String(id || "").trim()).filter(Boolean))
      );
      if (!leadIds.length) {
        return new Response(
          JSON.stringify({ ok: false, error: "At least one leadId is required." }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }
      const deleted = await deleteLeadsByIds(leadIds);
      return new Response(JSON.stringify({ ok: true, deleted, deletedIds: leadIds }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (action === "update") {
      const leadId = String(body?.leadId || "").trim();
      if (!leadId) {
        return new Response(
          JSON.stringify({ ok: false, error: "leadId is required." }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }
      const updated = await updateLeadConfirmedInfo(leadId, body?.patch || {});
      if (!updated) {
        return new Response(
          JSON.stringify({ ok: false, error: "Lead not found." }),
          { status: 404, headers: { "Content-Type": "application/json" } }
        );
      }

      // Keep linked ClickUp task description & custom fields in sync
      if (updated.clickupTaskId) {
        try {
          const [cuCfg, settings] = await Promise.all([
            getClickUpConfig(),
            getScrapeSettings(),
          ]);
          if (cuCfg.apiToken) {
            await syncLeadItemToClickUp(
              updated,
              cuCfg,
              updated.clickupListId || cuCfg.defaultListId,
              settings.pipelineStatuses
            );
          }
        } catch (cuErr) {
          console.warn("[api/leads/manage] ClickUp update skipped:", cuErr);
        }
      }

      return new Response(JSON.stringify({ ok: true, lead: updated }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ ok: false, error: "Unknown action." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("[api/leads/manage] POST failed:", err);
    return new Response(
      JSON.stringify({ ok: false, error: "Failed to manage lead(s)." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

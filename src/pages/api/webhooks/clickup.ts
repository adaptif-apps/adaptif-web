import type { APIRoute } from "astro";
import {
  getClickUpConfig,
  normalizeClickUpStatusToPipeline,
  PROTECTED_PRODUCTION_SPACE_ID,
} from "../../../lib/clickupDb";
import {
  getLeadByClickUpTaskId,
  getScrapeSettings,
  updateLeadOutreachStatus,
} from "../../../lib/leadsDb";

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  try {
    const payload = await request.json();
    const event = String(payload?.event || "");
    const taskId = String(payload?.task_id || "").trim();

    if (!taskId) {
      return new Response(JSON.stringify({ ok: true, ignored: "no_task_id" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    const cfg = await getClickUpConfig();
    const historyItems = Array.isArray(payload?.history_items) ? payload.history_items : [];
    const spaceIdFromPayload = String(
      historyItems[0]?.parent_id || payload?.space_id || ""
    ).trim();

    if (spaceIdFromPayload === PROTECTED_PRODUCTION_SPACE_ID) {
      return new Response(JSON.stringify({ ok: true, ignored: "protected_space" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (event === "taskStatusUpdated") {
      const lead = await getLeadByClickUpTaskId(taskId);
      if (!lead) {
        return new Response(JSON.stringify({ ok: true, ignored: "unlinked_task" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      const statusChange = historyItems.find((h: any) => h?.field === "status") || historyItems[0];
      const newStatusName = String(statusChange?.after?.status || "").trim();
      if (!newStatusName) {
        return new Response(JSON.stringify({ ok: true, ignored: "empty_status" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      const settings = await getScrapeSettings();
      const nextStatus = normalizeClickUpStatusToPipeline(
        newStatusName,
        settings.pipelineStatuses
      );

      if (nextStatus && nextStatus !== String(lead.outreachStatus || "new").toLowerCase()) {
        await updateLeadOutreachStatus(lead.id, nextStatus);
      }

      return new Response(
        JSON.stringify({ ok: true, leadId: lead.id, status: nextStatus, spaceId: cfg.spaceId }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response(JSON.stringify({ ok: true, ignored: event || "other_event" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("[api/webhooks/clickup] POST failed:", err);
    return new Response(JSON.stringify({ ok: false, error: "Webhook error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

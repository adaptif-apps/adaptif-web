import type { APIRoute } from "astro";
import { getKlaviyoConfig, syncLeadItemToKlaviyo } from "../../../lib/klaviyoDb";
import { getLeadById, getScrapeSettings, markLeadKlaviyoSynced } from "../../../lib/leadsDb";

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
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

    const [klaviyoCfg, scrapeSettings] = await Promise.all([
      getKlaviyoConfig(),
      getScrapeSettings(),
    ]);

    if (!klaviyoCfg.apiKey) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: "Klaviyo Private API Key is not configured. Add it in Settings -> Klaviyo Sync.",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const overrideListId =
      typeof body?.listId === "string" && body.listId.trim()
        ? body.listId.trim()
        : scrapeSettings.klaviyoSync?.listId || klaviyoCfg.listId || "";

    let synced = 0;
    let skipped = 0;
    const syncedIds: string[] = [];
    let lastSyncedAt = "";
    const errors: string[] = [];

    for (const id of leadIds) {
      const lead = await getLeadById(id);
      if (!lead || !lead.email || !lead.email.includes("@")) {
        skipped += 1;
        continue;
      }
      try {
        await syncLeadItemToKlaviyo(lead, klaviyoCfg, overrideListId);
        lastSyncedAt = await markLeadKlaviyoSynced(id);
        syncedIds.push(id);
        synced += 1;
      } catch (err) {
        errors.push(`${lead.company}: ${err instanceof Error ? err.message : "Sync error"}`);
      }
    }

    return new Response(
      JSON.stringify({
        ok: synced > 0 || errors.length === 0,
        synced,
        skipped,
        syncedIds,
        syncedAt: lastSyncedAt,
        errors,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("[api/leads/klaviyo-sync] POST failed:", err);
    return new Response(
      JSON.stringify({ ok: false, error: "Failed to sync leads to Klaviyo." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

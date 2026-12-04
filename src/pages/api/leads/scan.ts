import type { APIRoute } from "astro";
import { getLeadById, updateLeadEnrichment } from "../../../lib/leadsDb";
import { scanLeadWebsite } from "../../../lib/leadsScraper";

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const leadId = String(body?.leadId || "").trim();
    if (!leadId) {
      return new Response(JSON.stringify({ ok: false, error: "leadId is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const existing = await getLeadById(leadId);
    if (!existing) {
      return new Response(JSON.stringify({ ok: false, error: "Lead not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    const enriched = await scanLeadWebsite(existing);
    const updated = await updateLeadEnrichment(leadId, enriched);

    return new Response(JSON.stringify({ ok: true, lead: updated || { ...existing, ...enriched } }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to scan lead website.";
    console.error("[api/leads/scan] POST failed:", err);
    return new Response(JSON.stringify({ ok: false, error: message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

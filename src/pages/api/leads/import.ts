import type { APIRoute } from "astro";
import { getLeadById, importLeadsBatch, updateLeadEnrichment, type CsvLeadInput } from "../../../lib/leadsDb";
import { scanLeadWebsite } from "../../../lib/leadsScraper";

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const items = Array.isArray(body?.leads) ? (body.leads as CsvLeadInput[]) : [];
    if (items.length === 0) {
      return new Response(
        JSON.stringify({ error: "No valid leads provided." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const result = await importLeadsBatch(items.slice(0, 500));

    // Auto-scrape & enrich newly imported leads that have a domain or corporate email (capped to keep request fast)
    let scraped = 0;
    const autoScrape = body?.autoScrape !== false;
    if (autoScrape && result.insertedIds.length > 0) {
      const toScrape = result.insertedIds.slice(0, 12);
      const chunkSize = 3;
      for (let i = 0; i < toScrape.length; i += chunkSize) {
        const chunk = toScrape.slice(i, i + chunkSize);
        const settled = await Promise.allSettled(
          chunk.map(async (leadId) => {
            const lead = await getLeadById(leadId);
            if (!lead) return false;
            const hasDomain = Boolean(lead.domain || (lead.email && lead.email.includes("@")));
            if (!hasDomain) return false;
            const enriched = await scanLeadWebsite(lead);
            await updateLeadEnrichment(leadId, enriched);
            return true;
          })
        );
        for (const r of settled) {
          if (r.status === "fulfilled" && r.value) scraped += 1;
        }
      }
    }

    return new Response(JSON.stringify({ ...result, scraped }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("[api/leads/import] POST failed:", err);
    return new Response(
      JSON.stringify({ error: "Failed to import leads into database." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

import type { APIRoute } from "astro";
import { completeScrapeRun, createScrapeRun } from "../../../lib/leadsDb";
import { runLiveScrape, type ScrapeTechnique } from "../../../lib/leadsScraper";

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const rawTechnique = typeof body?.technique === "string" ? body.technique : "jobs";
    const technique: ScrapeTechnique =
      rawTechnique === "dorks" || rawTechnique === "domains" ? rawTechnique : "jobs";
    const query = typeof body?.query === "string" ? body.query.trim() : "";

    const run = await createScrapeRun(technique, query);
    const result = await runLiveScrape({ technique, query });
    await completeScrapeRun(run.id, result.inserted, "completed");

    return new Response(
      JSON.stringify({
        id: run.id,
        status: "completed",
        ...result,
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (err) {
    console.error("[api/leads/runs] POST failed:", err);
    return new Response(
      JSON.stringify({ error: "Failed to execute scrape run." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

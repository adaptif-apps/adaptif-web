import type { APIRoute } from "astro";
import { completeScrapeRun, createScrapeRun, getScrapeSettings } from "../../../lib/leadsDb";
import { runLiveScrape, type ScrapeTechnique } from "../../../lib/leadsScraper";

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  const cronSecret = process.env.CRON_SECRET || import.meta.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }
  }

  try {
    const settings = await getScrapeSettings();
    if (settings.frequency === "manual") {
      return new Response(
        JSON.stringify({ skipped: true, reason: "Schedule is set to manual mode." }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    const technique: ScrapeTechnique = settings.sources.includes("Job Board Signal")
      ? "jobs"
      : "dorks";
    // Rotate across all configured industries & keywords by day-of-year
    const rotationPool = Array.from(
      new Set([...(settings.industries || []), ...(settings.includeKeywords || [])].map((s) => String(s || "").trim()).filter(Boolean))
    );
    const now = new Date();
    const startOfYear = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
    const dayOfYear = Math.floor((now.getTime() - startOfYear.getTime()) / 86_400_000);
    const query = rotationPool.length > 0 ? rotationPool[dayOfYear % rotationPool.length] : "design";

    const run = await createScrapeRun(technique, query);
    const result = await runLiveScrape({ technique, query });
    await completeScrapeRun(run.id, result.inserted, "completed");

    return new Response(
      JSON.stringify({ id: run.id, status: "completed", ...result }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("[api/leads/cron] GET failed:", err);
    return new Response(
      JSON.stringify({ error: "Scheduled scrape failed." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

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
    const accept = request.headers.get("accept") || "";
    const wantsStream =
      body?.stream === true || accept.includes("application/x-ndjson");

    if (wantsStream) {
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          const write = (payload: Record<string, unknown>) => {
            try {
              controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
            } catch {
              // Stream already closed by client
            }
          };
          let runId = "";
          try {
            const run = await createScrapeRun(technique, query);
            runId = run.id;
            const result = await runLiveScrape({
              technique,
              query,
              signal: request.signal,
              onProgress: (event) => write(event),
            });
            if (request.signal.aborted) {
              await completeScrapeRun(run.id, 0, "cancelled").catch(() => {});
              return;
            }
            await completeScrapeRun(run.id, result.inserted, "completed");
            write({
              type: "done",
              id: run.id,
              status: "completed",
              ...result,
            });
          } catch (err) {
            console.error("[api/leads/runs] stream POST failed:", err);
            if (runId) {
              await completeScrapeRun(runId, 0, "failed").catch(() => {});
            }
            write({
              type: "error",
              error: "Failed to execute scrape run.",
            });
          } finally {
            try {
              controller.close();
            } catch {
              // Already closed
            }
          }
        },
      });

      return new Response(stream, {
        status: 200,
        headers: {
          "Content-Type": "application/x-ndjson; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
        },
      });
    }

    const run = await createScrapeRun(technique, query);
    try {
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
    } catch (runErr) {
      await completeScrapeRun(run.id, 0, "failed").catch(() => {});
      throw runErr;
    }
  } catch (err) {
    console.error("[api/leads/runs] POST failed:", err);
    return new Response(
      JSON.stringify({ error: "Failed to execute scrape run." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

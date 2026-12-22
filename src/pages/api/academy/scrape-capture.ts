import type { APIRoute } from "astro";
import { scrapeAndCaptureUrl } from "../../../lib/courseScraper";
import { hasValidStudioSession } from "../../../lib/studioAuth";

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies }) => {
  if (!hasValidStudioSession(cookies)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }
  try {
    const body = await request.json();
    const rawUrl = String(body?.url || "").trim();
    if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
      return new Response(JSON.stringify({ error: "Please provide a valid http(s) URL." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const captureScreenshot = body?.captureScreenshot !== false;
    const selector = typeof body?.selector === "string" ? body.selector.trim() : "";
    const fullPage = Boolean(body?.fullPage);
    const viewport = body?.viewport === "mobile" ? "mobile" : "desktop";

    const result = await scrapeAndCaptureUrl({
      url: rawUrl,
      captureScreenshot,
      selector: selector || undefined,
      fullPage,
      viewport,
    });

    return new Response(
      JSON.stringify({
        ok: true,
        ...result,
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || "Scrape & capture failed" }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
};

import type { APIRoute } from "astro";
import { getScrapeSettings, saveScrapeSettings } from "../../../lib/leadsDb";

export const prerender = false;

export const GET: APIRoute = async () => {
  try {
    const settings = await getScrapeSettings();
    return new Response(JSON.stringify(settings), {
      status: 200,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("[api/leads/settings] GET failed:", err);
    return new Response(
      JSON.stringify({ error: "Failed to load scrape settings." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const saved = await saveScrapeSettings(body || {});
    return new Response(JSON.stringify(saved), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("[api/leads/settings] POST failed:", err);
    return new Response(
      JSON.stringify({ error: "Failed to save scrape settings." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

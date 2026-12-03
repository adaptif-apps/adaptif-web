import type { APIRoute } from "astro";
import { importLeadsBatch, type CsvLeadInput } from "../../../lib/leadsDb";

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
    return new Response(JSON.stringify(result), {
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

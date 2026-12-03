import type { APIRoute } from "astro";
import { deriveCompaniesFromLeads, listLeads } from "../../../lib/leadsDb";

export const prerender = false;

export const GET: APIRoute = async () => {
  try {
    const leads = await listLeads();
    const companies = deriveCompaniesFromLeads(leads);
    return new Response(JSON.stringify({ leads, companies }), {
      status: 200,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("[api/leads] GET failed:", err);
    return new Response(
      JSON.stringify({ error: "Failed to load leads from database." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

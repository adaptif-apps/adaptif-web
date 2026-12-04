import type { APIRoute } from "astro";
import { getOutreachStats } from "../../../lib/leadsDb";

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  try {
    const now = new Date();
    const rawYear = Number(url.searchParams.get("year") || now.getUTCFullYear());
    const rawMonth = Number(url.searchParams.get("month") || now.getUTCMonth() + 1);
    const year = Number.isInteger(rawYear) && rawYear >= 2020 && rawYear <= 2100 ? rawYear : now.getUTCFullYear();
    const month = Number.isInteger(rawMonth) && rawMonth >= 1 && rawMonth <= 12 ? rawMonth : now.getUTCMonth() + 1;

    const stats = await getOutreachStats({ year, month });
    return new Response(JSON.stringify({ ok: true, year, month, stats }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: err instanceof Error ? err.message : "Failed to load stats" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

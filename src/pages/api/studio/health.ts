import type { APIRoute } from "astro";
import { hasValidStudioSession } from "../../../lib/studioAuth";
import { getEnvHealthReport } from "../../../lib/envCheck";

export const prerender = false;

export const GET: APIRoute = async ({ cookies }) => {
  if (!hasValidStudioSession(cookies)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const report = getEnvHealthReport();
  return new Response(JSON.stringify(report), {
    status: report.ok ? 200 : 503,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
};

import type { APIRoute } from "astro";
import {
  applyRecommendation,
  archiveRecommendation,
  ensureDailyRecommendations,
  getTelemetrySummary,
  listRecommendations,
  restoreRecommendation,
  revertRecommendation,
  type RecommendationStatus,
} from "../../../lib/uxOptimizerDb";

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  try {
    const statusParam = url.searchParams.get("status") as RecommendationStatus | null;
    await ensureDailyRecommendations(false);
    const [recommendations, summary] = await Promise.all([
      listRecommendations(statusParam || undefined),
      getTelemetrySummary(7),
    ]);

    return new Response(JSON.stringify({ ok: true, recommendations, summary }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ ok: false, error: err?.message || "Failed to load recommendations" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || "");
    const id = Number(body.id || 0);

    if (action === "generate") {
      const recommendations = await ensureDailyRecommendations(true);
      return new Response(JSON.stringify({ ok: true, recommendations }), {
        status: 200,
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
      });
    }

    if (!Number.isFinite(id) || id <= 0) {
      return new Response(JSON.stringify({ ok: false, error: "Invalid recommendation id" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    let updated = null;
    if (action === "apply") {
      updated = await applyRecommendation(id);
    } else if (action === "revert") {
      updated = await revertRecommendation(id);
    } else if (action === "archive") {
      updated = await archiveRecommendation(id);
    } else if (action === "restore") {
      updated = await restoreRecommendation(id);
    } else {
      return new Response(JSON.stringify({ ok: false, error: "Unsupported action" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (!updated) {
      return new Response(JSON.stringify({ ok: false, error: "Recommendation not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ ok: true, recommendation: updated }), {
      status: 200,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ ok: false, error: err?.message || "Action failed" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

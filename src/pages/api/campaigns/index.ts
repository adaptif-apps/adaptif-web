import type { APIRoute } from "astro";
import { createCampaign, listCampaigns } from "../../../lib/campaignDb";
import { hasValidStudioSession } from "../../../lib/studioAuth";

export const prerender = false;

export const GET: APIRoute = async ({ cookies }) => {
  if (!hasValidStudioSession(cookies)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  const campaigns = await listCampaigns();
  return new Response(JSON.stringify({ campaigns }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

export const POST: APIRoute = async ({ request, cookies }) => {
  if (!hasValidStudioSession(cookies)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  try {
    const body = await request.json();
    const title = String(body?.title || "").trim() || "Untitled Campaign";
    const campaign = await createCampaign({
      title,
      brief: typeof body?.brief === "string" ? body.brief : "",
      archetype: body?.archetype,
      themePreset: body?.themePreset,
      funnelGoal: body?.funnelGoal === "plan" ? "plan" : "course",
      planName: typeof body?.planName === "string" ? body.planName : "Creative Plan",
      status: body?.status,
      blogPostId: body?.blogPostId ?? null,
      guideId: body?.guideId ?? null,
      courseId: body?.courseId ?? null,
      blueprint: body?.blueprint && typeof body.blueprint === "object" ? body.blueprint : {},
    });
    return new Response(JSON.stringify({ campaign }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || "Failed to create campaign" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

import type { APIRoute } from "astro";
import { deleteAcademyItem } from "../../../lib/academyDb";
import { deleteBlogPost } from "../../../lib/blogDb";
import { deleteCampaign, getCampaignById, updateCampaign } from "../../../lib/campaignDb";
import { hasValidStudioSession } from "../../../lib/studioAuth";

export const prerender = false;

export const GET: APIRoute = async ({ params, cookies }) => {
  if (!hasValidStudioSession(cookies)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  const id = params.id || "";
  const campaign = await getCampaignById(id);
  if (!campaign) {
    return new Response(JSON.stringify({ error: "Not found" }), { status: 404 });
  }
  return new Response(JSON.stringify({ campaign }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

export const PATCH: APIRoute = async ({ params, request, cookies }) => {
  if (!hasValidStudioSession(cookies)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  const id = params.id || "";
  try {
    const body = await request.json();
    const updated = await updateCampaign(id, body || {});
    if (!updated) {
      return new Response(JSON.stringify({ error: "Not found" }), { status: 404 });
    }
    return new Response(JSON.stringify({ campaign: updated }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || "Failed to update campaign" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

export const DELETE: APIRoute = async ({ params, url, cookies }) => {
  if (!hasValidStudioSession(cookies)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  const id = params.id || "";
  const cascade = url.searchParams.get("cascade") === "1";

  const existing = await getCampaignById(id);
  if (!existing) {
    return new Response(JSON.stringify({ error: "Not found" }), { status: 404 });
  }

  if (cascade) {
    await Promise.allSettled([
      existing.courseId ? deleteAcademyItem(existing.courseId) : Promise.resolve(false),
      existing.guideId ? deleteAcademyItem(existing.guideId) : Promise.resolve(false),
      existing.blogPostId ? deleteBlogPost(existing.blogPostId) : Promise.resolve(false),
    ]);
  }

  const ok = await deleteCampaign(id);
  if (!ok) {
    return new Response(JSON.stringify({ error: "Not found" }), { status: 404 });
  }
  return new Response(
    JSON.stringify({
      ok: true,
      cascade,
      deletedIds: cascade
        ? { courseId: existing.courseId, guideId: existing.guideId, blogPostId: existing.blogPostId }
        : null,
    }),
    {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }
  );
};

import type { APIRoute } from "astro";
import { deleteAcademyItem, getAcademyItemById, updateAcademyItem } from "../../../../lib/academyDb";
import { hasValidStudioSession } from "../../../../lib/studioAuth";

export const prerender = false;

export const GET: APIRoute = async ({ params }) => {
  try {
    const id = params.id;
    if (!id) {
      return new Response(JSON.stringify({ error: "Missing id" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }
    const item = await getAcademyItemById(id);
    if (!item) {
      return new Response(JSON.stringify({ error: "Item not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" }
      });
    }
    return new Response(JSON.stringify({ item }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || "Failed to load item" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

export const PATCH: APIRoute = async ({ params, request, cookies, url }) => {
  if (!hasValidStudioSession(cookies)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" }
    });
  }
  try {
    const id = params.id;
    if (!id) {
      return new Response(JSON.stringify({ error: "Missing id" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }
    const body = await request.json();
    const updated = await updateAcademyItem(id, body);
    if (!updated) {
      return new Response(JSON.stringify({ error: "Item not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" }
      });
    }
    // Fire-and-forget warm-up of cached hero snapshot for Campaign Hub
    if (updated.slug) {
      const previewPath =
        updated.kind === "guide"
          ? `/academy/guides/${updated.slug}`
          : `/academy/courses/${updated.slug}`;
      const warmUrl = `${url.origin}/api/campaigns/preview-snapshot?path=${encodeURIComponent(previewPath)}&v=${encodeURIComponent(updated.updatedAt || "1")}`;
      void fetch(warmUrl).catch(() => {});
    }
    return new Response(JSON.stringify({ item: updated }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || "Failed to update item" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

export const DELETE: APIRoute = async ({ params, cookies }) => {
  if (!hasValidStudioSession(cookies)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" }
    });
  }
  try {
    const id = params.id;
    if (!id) {
      return new Response(JSON.stringify({ error: "Missing id" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }
    const ok = await deleteAcademyItem(id);
    if (!ok) {
      return new Response(JSON.stringify({ error: "Item not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" }
      });
    }
    return new Response(JSON.stringify({ deleted: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || "Failed to delete item" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

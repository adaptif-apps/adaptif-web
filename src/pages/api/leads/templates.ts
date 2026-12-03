import type { APIRoute } from "astro";
import { getOutreachTemplates, saveOutreachTemplates, type OutreachTemplate } from "../../../lib/leadsDb";

export const prerender = false;

export const GET: APIRoute = async () => {
  try {
    const templates = await getOutreachTemplates();
    return new Response(JSON.stringify({ ok: true, templates }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ ok: false, error: err?.message || "Failed to load templates" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const templates = Array.isArray(body?.templates) ? (body.templates as OutreachTemplate[]) : null;
    if (!templates || templates.length === 0) {
      return new Response(JSON.stringify({ ok: false, error: "templates array is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }
    const saved = await saveOutreachTemplates(templates);
    return new Response(JSON.stringify({ ok: true, templates: saved }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ ok: false, error: err?.message || "Failed to save templates" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

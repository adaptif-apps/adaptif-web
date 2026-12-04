import type { APIRoute } from "astro";
import { getOutreachSignature, saveOutreachSignature, type OutreachSignature } from "../../../lib/leadsDb";

export const prerender = false;

export const GET: APIRoute = async () => {
  try {
    const signature = await getOutreachSignature();
    return new Response(JSON.stringify({ ok: true, signature }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ ok: false, error: err?.message || "Failed to load signature" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json()) as { signature?: Partial<OutreachSignature> };
    const sig = body?.signature;
    if (!sig || typeof sig !== "object") {
      return new Response(JSON.stringify({ ok: false, error: "signature object is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }
    const saved = await saveOutreachSignature(sig);
    return new Response(JSON.stringify({ ok: true, signature: saved }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ ok: false, error: err?.message || "Failed to save signature" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

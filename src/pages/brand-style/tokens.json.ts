import type { APIRoute } from "astro";
import { BRAND_KIT_CORS_HEADERS, buildTokensJson } from "../../lib/brandStyleKit";

export const prerender = false;

export const OPTIONS: APIRoute = async () =>
  new Response(null, { status: 204, headers: BRAND_KIT_CORS_HEADERS });

export const GET: APIRoute = async ({ url }) => {
  const payload = buildTokensJson(url.origin);
  return new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      ...BRAND_KIT_CORS_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
    },
  });
};

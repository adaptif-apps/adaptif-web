import type { APIRoute } from "astro";
import { BRAND_KIT_CORS_HEADERS, buildGuideMarkdown } from "../../lib/brandStyleKit";

export const prerender = false;

export const OPTIONS: APIRoute = async () =>
  new Response(null, { status: 204, headers: BRAND_KIT_CORS_HEADERS });

export const GET: APIRoute = async ({ url }) => {
  const md = buildGuideMarkdown(url.origin);
  return new Response(md, {
    status: 200,
    headers: {
      ...BRAND_KIT_CORS_HEADERS,
      "Content-Type": "text/markdown; charset=utf-8",
    },
  });
};

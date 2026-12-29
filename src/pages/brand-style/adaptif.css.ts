import type { APIRoute } from "astro";
import { BRAND_KIT_CORS_HEADERS, buildStandaloneCss } from "../../lib/brandStyleKit";

export const prerender = false;

export const OPTIONS: APIRoute = async () =>
  new Response(null, { status: 204, headers: BRAND_KIT_CORS_HEADERS });

export const GET: APIRoute = async ({ url }) => {
  const css = buildStandaloneCss(url.origin);
  return new Response(css, {
    status: 200,
    headers: {
      ...BRAND_KIT_CORS_HEADERS,
      "Content-Type": "text/css; charset=utf-8",
    },
  });
};

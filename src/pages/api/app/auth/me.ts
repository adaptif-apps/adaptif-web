import type { APIRoute } from "astro";
import { getAppSessionUser } from "../../../../lib/app/auth";

export const prerender = false;

export const GET: APIRoute = async ({ cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }
  return new Response(JSON.stringify({ user }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

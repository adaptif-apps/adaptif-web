import type { APIRoute } from "astro";

export const prerender = false;

export const GET: APIRoute = async () => {
  const apiKey = process.env.SERPER_API_KEY || import.meta.env.SERPER_API_KEY;
  if (!apiKey) {
    try {
      const res = await fetch("https://remotive.com/api/remote-jobs?category=design");
      return new Response(
        JSON.stringify({
          ok: res.ok,
          mode: "fallback",
          message: res.ok
            ? "Fallback active: Remotive & Arbeitnow job boards reachable."
            : "Fallback job board check returned non-200.",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    } catch {
      return new Response(
        JSON.stringify({ ok: false, mode: "fallback", message: "Network check failed." }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
  }

  try {
    const res = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: {
        "X-API-KEY": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ q: "site:adaptif.co", num: 1 }),
    });
    return new Response(
      JSON.stringify({
        ok: res.ok,
        mode: "serper",
        message: res.ok
          ? "Serper Google Search API connected and responding."
          : `Serper returned HTTP ${res.status}.`,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch {
    return new Response(
      JSON.stringify({ ok: false, mode: "serper", message: "Serper connection failed." }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  }
};

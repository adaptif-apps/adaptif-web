import type { APIRoute } from "astro";
import { getAppSessionUser } from "../../../../lib/app/auth";

export const prerender = false;

const FALLBACK_GIFS = [
  { id: "111ebonMs90YLu", title: "Thumbs up", url: "https://media.giphy.com/media/111ebonMs90YLu/giphy.gif", preview: "https://media.giphy.com/media/111ebonMs90YLu/200w.gif" },
  { id: "artj92V8o75VPL7AeQ", title: "Celebration", url: "https://media.giphy.com/media/artj92V8o75VPL7AeQ/giphy.gif", preview: "https://media.giphy.com/media/artj92V8o75VPL7AeQ/200w.gif" },
  { id: "7rj2ZgttvgomY", title: "Clapping", url: "https://media.giphy.com/media/7rj2ZgttvgomY/giphy.gif", preview: "https://media.giphy.com/media/7rj2ZgttvgomY/200w.gif" },
  { id: "xT0xeJpnrWC4XWblEk", title: "Mind blown", url: "https://media.giphy.com/media/xT0xeJpnrWC4XWblEk/giphy.gif", preview: "https://media.giphy.com/media/xT0xeJpnrWC4XWblEk/200w.gif" },
  { id: "OcZp0maz6ALok", title: "High five", url: "https://media.giphy.com/media/OcZp0maz6ALok/giphy.gif", preview: "https://media.giphy.com/media/OcZp0maz6ALok/200w.gif" },
  { id: "13HgwGsXF0aiGY", title: "Typing fast", url: "https://media.giphy.com/media/13HgwGsXF0aiGY/giphy.gif", preview: "https://media.giphy.com/media/13HgwGsXF0aiGY/200w.gif" },
  { id: "mi6DsSSNKDbUY", title: "Rocket launch", url: "https://media.giphy.com/media/mi6DsSSNKDbUY/giphy.gif", preview: "https://media.giphy.com/media/mi6DsSSNKDbUY/200w.gif" },
  { id: "3oz8xIsloV7zOmt81G", title: "Thank you", url: "https://media.giphy.com/media/3oz8xIsloV7zOmt81G/giphy.gif", preview: "https://media.giphy.com/media/3oz8xIsloV7zOmt81G/200w.gif" },
  { id: "l0MYt5jPR6QX5pnqM", title: "Dance party", url: "https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/giphy.gif", preview: "https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/200w.gif" },
  { id: "3o7abKhOpu0NwenH3O", title: "SpongeBob excited", url: "https://media.giphy.com/media/3o7abKhOpu0NwenH3O/giphy.gif", preview: "https://media.giphy.com/media/3o7abKhOpu0NwenH3O/200w.gif" },
  { id: "26u4lOMA8JKSnL9Uk", title: "Done!", url: "https://media.giphy.com/media/26u4lOMA8JKSnL9Uk/giphy.gif", preview: "https://media.giphy.com/media/26u4lOMA8JKSnL9Uk/200w.gif" },
  { id: "5GoVLqeAOo6PK", title: "Excited", url: "https://media.giphy.com/media/5GoVLqeAOo6PK/giphy.gif", preview: "https://media.giphy.com/media/5GoVLqeAOo6PK/200w.gif" },
];

export const GET: APIRoute = async ({ request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }

  const url = new URL(request.url);
  const q = String(url.searchParams.get("q") || "").trim();
  const limit = Math.min(24, Math.max(4, Number(url.searchParams.get("limit") || 18)));
  const apiKey = process.env.GIPHY_API_KEY || import.meta.env.GIPHY_API_KEY || "";

  if (apiKey) {
    try {
      const endpoint = q
        ? `https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(apiKey)}&q=${encodeURIComponent(q)}&limit=${limit}&rating=pg-13`
        : `https://api.giphy.com/v1/gifs/trending?api_key=${encodeURIComponent(apiKey)}&limit=${limit}&rating=pg-13`;
      const resp = await fetch(endpoint);
      if (resp.ok) {
        const json = await resp.json();
        const gifs = Array.isArray(json?.data)
          ? json.data
              .map((item: any) => ({
                id: String(item.id || ""),
                title: String(item.title || "GIF"),
                url: item.images?.original?.url || item.images?.downsized?.url || "",
                preview: item.images?.fixed_width_small?.url || item.images?.fixed_width?.url || item.images?.original?.url || "",
              }))
              .filter((g: any) => g.url)
          : [];
        if (gifs.length > 0) {
          return new Response(JSON.stringify({ gifs, source: "giphy" }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
      }
    } catch {
      // Fall back to curated Giphy library below
    }
  }

  const ql = q.toLowerCase();
  const filtered = ql
    ? FALLBACK_GIFS.filter((g) => g.title.toLowerCase().includes(ql))
    : FALLBACK_GIFS;

  return new Response(JSON.stringify({ gifs: filtered, source: "giphy-curated" }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

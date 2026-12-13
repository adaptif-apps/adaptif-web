import type { APIRoute } from "astro";
import { recordTelemetryBatch, type TelemetryEventInput } from "../../../lib/uxOptimizerDb";

export const prerender = false;

const BOT_UA_REGEX = /bot|crawler|spider|headless|lighthouse|pingdom|uptimerobot|slurp|bingpreview/i;

export const POST: APIRoute = async ({ request }) => {
  try {
    const ua = request.headers.get("user-agent") || "";
    if (BOT_UA_REGEX.test(ua)) {
      return new Response(JSON.stringify({ ok: true, skipped: "bot" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    const rawText = await request.text();
    if (!rawText || rawText.length > 32000) {
      return new Response(JSON.stringify({ ok: false, error: "Invalid payload size" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const parsed = JSON.parse(rawText);
    const events: TelemetryEventInput[] = Array.isArray(parsed?.events)
      ? parsed.events
      : Array.isArray(parsed)
      ? parsed
      : [];

    const saved = await recordTelemetryBatch(events);
    return new Response(JSON.stringify({ ok: true, saved }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ ok: false, error: err?.message || "Telemetry error" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

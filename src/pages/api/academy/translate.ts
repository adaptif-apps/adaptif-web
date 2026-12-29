import type { APIRoute } from "astro";
import { hasValidStudioSession } from "../../../lib/studioAuth";
import {
  getAcademyAiCredentials,
  getAcademyItemById,
  updateAcademyItem,
  type AcademySlide
} from "../../../lib/academyDb";

export const prerender = false;

async function translateChunkWithAi(
  payload: {
    title: string;
    subtitle: string;
    description: string;
    category: string;
    slides: AcademySlide[];
  },
  provider: "gemini" | "openai",
  apiKey: string
): Promise<{
  titleEs: string;
  subtitleEs: string;
  descriptionEs: string;
  categoryEs: string;
  slidesEs: AcademySlide[];
}> {
  const prompt = `You are a bilingual technical course translator and instructional editor.
Translate the following course metadata (title, subtitle, description, category) and slide deck from English into clear, natural, modern Spanish (neutral Latin American / global Spanish, avoiding awkward literalisms).

STRICT PRESERVATION RULES:
1. Return ONLY valid JSON: { "titleEs": "...", "subtitleEs": "...", "descriptionEs": "...", "categoryEs": "...", "slidesEs": [ ... ] } with the EXACT same number of slides (${payload.slides.length}) and the exact same structure, ids, layout, surfaceMode, blockMode, threePreset, threeSeed, leftSlot, rightSlot, image, captureUrl, and archetype values.
2. Translate ONLY human-readable copy: title, subtitle, description, category, eyebrow, body, bullets, callout, imagePlaceholder, captureInstruction, block.title, block.body, block.bullets, block.callout, uiMockup.spotlightLabel, and natural-language labels/hints in uiMockup.items.
3. DO NOT translate or break actual CLI commands (like "claude --init ./workspace", "npm run build"), file paths ("CLAUDE.md"), JSON keys, code snippets, or URLs. Keep technical terms like "Prompt", "Workflow", "MCP", "API", "Agent", or "System Prompt" natural as used in Spanish tech courses.
4. Keep any inline HTML tags like <span class="title-highlight">...</span>, <strong>...</strong>, <code>...</code>, or <mark class="slide-hl-mark">...</mark> intact around the translated words.

INPUT JSON:
${JSON.stringify(payload)}`;

  let parsed: any = null;
  if (provider === "openai") {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        response_format: { type: "json_object" },
        temperature: 0.2,
        messages: [
          { role: "system", content: "Return strict JSON only." },
          { role: "user", content: prompt }
        ]
      }),
      signal: AbortSignal.timeout(90000)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || "OpenAI translation failed");
    parsed = JSON.parse(data.choices[0].message.content);
  } else {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2
          }
        }),
        signal: AbortSignal.timeout(90000)
      }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || "Gemini translation failed");
    parsed = JSON.parse(data.candidates[0].content.parts[0].text);
  }

  if (!Array.isArray(parsed?.slidesEs) || parsed.slidesEs.length !== payload.slides.length) {
    throw new Error("Translated slide count mismatch");
  }

  const pick = (val: unknown, fallback: string) =>
    typeof val === "string" && val.trim() ? val.trim() : fallback;

  return {
    titleEs: pick(parsed.titleEs, payload.title),
    subtitleEs: pick(parsed.subtitleEs, payload.subtitle),
    descriptionEs: pick(parsed.descriptionEs, payload.description),
    categoryEs: pick(parsed.categoryEs, payload.category),
    slidesEs: parsed.slidesEs
  };
}

export const POST: APIRoute = async ({ request, cookies }) => {
  if (!hasValidStudioSession(cookies)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" }
    });
  }
  try {
    const body = await request.json();
    const id = typeof body?.id === "string" ? body.id.trim() : "";
    if (!id) {
      return new Response(JSON.stringify({ error: "Missing course id" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    const item = await getAcademyItemById(id);
    if (!item) {
      return new Response(JSON.stringify({ error: "Course or guide not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" }
      });
    }

    const { provider, apiKey } = await getAcademyAiCredentials();
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "No AI API key configured in Studio Preferences." }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    const slides = Array.isArray(item.slides) ? item.slides : [];
    const { titleEs, subtitleEs, descriptionEs, categoryEs, slidesEs } = await translateChunkWithAi(
      {
        title: item.title,
        subtitle: item.subtitle || "",
        description: item.description || "",
        category: item.category || "",
        slides
      },
      provider,
      apiKey
    );

    const updated = await updateAcademyItem(item.id, {
      landingData: {
        ...item.landingData,
        titleEs,
        subtitleEs,
        descriptionEs,
        categoryEs,
        slidesEs
      } as any
    });

    return new Response(
      JSON.stringify({
        ok: true,
        titleEs,
        subtitleEs,
        descriptionEs,
        categoryEs,
        slidesEs: updated?.landingData?.slidesEs ?? slidesEs
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("Academy translate error:", err);
    return new Response(
      JSON.stringify({ error: err?.message || "Failed to translate course" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

import type { APIRoute } from "astro";
import { hasValidStudioSession } from "../../../lib/studioAuth";
import {
  SLIDE_LAYOUTS,
  getAcademyAiCredentials,
  getAcademyItemById,
  updateAcademyItem,
  type AcademySlide,
  type SlideLayout
} from "../../../lib/academyDb";
import { deriveSlideBlocks, pickDefaultSurfaceMode } from "../../../lib/slideRenderer";

export const prerender = false;

function deterministicLayoutForSlide(slide: AcademySlide, idx: number, total: number): SlideLayout {
  if (idx === 0) return "cover";
  if (idx === total - 1) return "cta";
  if (slide.image || slide.imagePlaceholder) return "split";

  const text = `${slide.eyebrow} ${slide.title} ${slide.body} ${slide.callout || ""}`.toLowerCase();

  if (/\b(prompt|template|formula|script|json|command)\b/.test(text)) return "prompt-recipe";
  if (/\b(workflow|pipeline|architecture|stack|system|assembling|flow)\b/.test(text)) return "diagram";
  if (/\b(convergence|synergy|pillars|intersection|overlap|trifecta|balance)\b/.test(text)) return "venn";
  if (/\b(module|chapter|part\s+[0-9]+|section\s+[0-9]+|phase\s+overview)\b/.test(text)) return "chapter";
  if (/\b(three|3\s+pillars|core\s+principles|advantages|foundations)\b/.test(text)) return "pillars";
  if (/\b(introduction|overview|economics|manifesto|executive\s+summary|why\s+this\s+matters)\b/.test(text)) return "spread";
  if (/\b(chart|graph|benchmark|growth|roas|retention|trend|metrics)\b/.test(text)) return "chart";
  if (/\b(vs\.?|traditional|before|after|compare|comparison|shift|difference)\b/.test(text)) return "comparison";
  if (/\b(checklist|verify|audit|launch|qa|rules|best practices)\b/.test(text)) return "checklist";
  if (/\b(step|phase|timeline|roadmap|days?|weeks?|process)\b/.test(text)) return "timeline";
  if (/([0-9]+%|10x|\$[0-9]+)/.test(text)) return "stat-hero";

  const cycle: SlideLayout[] = ["grid", "timeline", "comparison", "diagram", "checklist", "quote", "bullets"];
  return cycle[idx % cycle.length];
}

async function assignLayoutsWithAi(
  slides: AcademySlide[],
  provider: "gemini" | "openai",
  apiKey: string
): Promise<SlideLayout[] | null> {
  const summary = slides.map((s, idx) => ({
    idx,
    hasMedia: Boolean(s.image || s.imagePlaceholder),
    eyebrow: s.eyebrow,
    title: s.title,
    body: s.body.slice(0, 140),
    bulletsCount: Array.isArray(s.bullets) ? s.bullets.length : 0,
    hasCallout: Boolean(s.callout)
  }));

  const prompt = `You are a presentation art director. Assign the best visual SlideLayout to each slide below to maximize visual variety and clarity.

Allowed layouts: ${SLIDE_LAYOUTS.join(", ")}

Rules:
- idx 0 MUST be "cover".
- Last idx (${slides.length - 1}) MUST be "cta".
- Any slide with hasMedia=true MUST be "split".
- Across the remaining middle slides, distribute a rich variety of "diagram", "venn", "chapter", "pillars", "spread", "chart", "timeline", "comparison", "prompt-recipe", "stat-hero", "checklist", "grid", "quote", and "bullets" (avoid repeating the same layout back-to-back).
- Return ONLY valid JSON: { "layouts": ["cover", "...", "cta"] } with length EXACTLY ${slides.length}.

SLIDES:
${JSON.stringify(summary)}`;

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
        temperature: 0.3,
        messages: [
          { role: "system", content: "Return strict JSON only." },
          { role: "user", content: prompt }
        ]
      }),
      signal: AbortSignal.timeout(20000)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || "OpenAI failed");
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
            temperature: 0.3
          }
        }),
        signal: AbortSignal.timeout(20000)
      }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || "Gemini failed");
    parsed = JSON.parse(data.candidates[0].content.parts[0].text);
  }

  if (!Array.isArray(parsed?.layouts) || parsed.layouts.length !== slides.length) {
    return null;
  }

  return parsed.layouts.map((l: any, idx: number) => {
    if (idx === 0) return "cover";
    if (idx === slides.length - 1) return "cta";
    if (slides[idx].image || slides[idx].imagePlaceholder) return "split";
    return (SLIDE_LAYOUTS as readonly string[]).includes(String(l))
      ? (String(l) as SlideLayout)
      : deterministicLayoutForSlide(slides[idx], idx, slides.length);
  });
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
      return new Response(JSON.stringify({ error: "Missing item id" }), {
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

    const currentSlides = Array.isArray(item.slides) ? item.slides : [];
    if (currentSlides.length === 0) {
      return new Response(JSON.stringify({ error: "No slides to style" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    let nextLayouts: SlideLayout[] | null = null;
    let engine = "smart-rules";
    const { provider, apiKey } = await getAcademyAiCredentials();

    if (apiKey) {
      try {
        nextLayouts = await assignLayoutsWithAi(currentSlides, provider, apiKey);
        if (nextLayouts) engine = provider;
      } catch {
        // Fallback to deterministic layout rules if AI quota is hit
      }
    }

    if (!nextLayouts) {
      nextLayouts = currentSlides.map((s, idx) => deterministicLayoutForSlide(s, idx, currentSlides.length));
    }

    const updatedSlides: AcademySlide[] = currentSlides.map((s, idx) => {
      const nextLayout = nextLayouts![idx] || s.layout;
      const nextSurface = pickDefaultSurfaceMode(nextLayout, idx, currentSlides.length);
      const isSpecialSlide =
        idx === 0 ||
        idx === currentSlides.length - 1 ||
        nextLayout === "cover" ||
        nextLayout === "index" ||
        nextLayout === "chapter" ||
        nextLayout === "cta";

      if (isSpecialSlide) {
        const cleaned = { ...s, layout: nextLayout, surfaceMode: nextSurface };
        delete cleaned.blockMode;
        delete cleaned.blocks;
        return cleaned;
      }

      const derived = deriveSlideBlocks({
        ...s,
        layout: nextLayout,
        surfaceMode: nextSurface,
        blockMode: undefined,
        blocks: undefined
      });
      const mergedBlocks = derived.blocks.map((blk, bIdx) => {
        const existingBlk = Array.isArray(s.blocks) ? s.blocks[bIdx] : undefined;
        return {
          ...blk,
          ...(existingBlk?.title !== undefined ? { title: existingBlk.title } : {}),
          ...(existingBlk?.body !== undefined ? { body: existingBlk.body } : {}),
          ...(Array.isArray(existingBlk?.bullets) ? { bullets: existingBlk.bullets } : {}),
          ...(existingBlk?.callout !== undefined ? { callout: existingBlk.callout } : {}),
          ...(existingBlk?.uiMockup ? { uiMockup: existingBlk.uiMockup } : {})
        };
      });

      return {
        ...s,
        layout: nextLayout,
        surfaceMode: nextSurface,
        blockMode: derived.mode,
        blocks: mergedBlocks
      };
    });

    await updateAcademyItem(item.id, { slides: updatedSlides });

    return new Response(
      JSON.stringify({
        ok: true,
        engine,
        slides: updatedSlides
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("Auto-style slides error:", err);
    return new Response(
      JSON.stringify({ error: err?.message || "Failed to auto-style slides" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

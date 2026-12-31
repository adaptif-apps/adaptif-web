import type { APIRoute } from "astro";

export const prerender = false;

const FALLBACK_CLUSTERS: Array<{ match: RegExp; terms: string[] }> = [
  {
    match: /brand|identity|visual|logo|creative|art director/i,
    terms: [
      "brand designer",
      "creative director",
      "visual design",
      "design system",
      "marketing",
      "webflow",
      "framer",
    ],
  },
  {
    match: /ux|ui|product|figma|interface/i,
    terms: [
      "product design",
      "ui/ux",
      "design",
      "framer",
      "webflow",
      "growth",
      "conversion",
    ],
  },
  {
    match: /ecom|shopify|klaviyo|email|retention|dtc/i,
    terms: [
      "ecommerce",
      "shopify",
      "klaviyo",
      "email marketing",
      "retention",
      "growth",
      "conversion",
    ],
  },
  {
    match: /saas|b2b|startup|series|software|ai/i,
    terms: [
      "saas",
      "growth",
      "marketing",
      "demand gen",
      "product",
      "design",
      "content",
    ],
  },
  {
    match: /market|growth|seo|paid|ads|cro|conversion|content/i,
    terms: [
      "marketing",
      "growth",
      "conversion",
      "content",
      "demand gen",
      "brand",
      "design",
    ],
  },
];

function buildFallbackKeywords(rawQuery: string): string[] {
  const baseParts = rawQuery
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const out = new Set<string>(baseParts);

  for (const cluster of FALLBACK_CLUSTERS) {
    if (cluster.match.test(rawQuery)) {
      for (const term of cluster.terms) {
        out.add(term);
      }
    }
  }

  if (out.size <= baseParts.length) {
    ["design", "marketing", "growth", "product", "creative", "brand"].forEach((t) =>
      out.add(t)
    );
  }

  return Array.from(out).slice(0, 8);
}

function parseKeywords(raw: string, originalQuery: string): string[] {
  const base = originalQuery
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const seen = new Set<string>(base.map((s) => s.toLowerCase()));
  const result = [...base];

  const cleaned = raw
    .replace(/^```(?:json|text)?/i, "")
    .replace(/```$/i, "")
    .trim();

  let candidates: string[] = [];
  if (cleaned.startsWith("[")) {
    try {
      const parsed = JSON.parse(cleaned);
      if (Array.isArray(parsed)) {
        candidates = parsed.map((x) => String(x || "").trim());
      }
    } catch {
      candidates = cleaned.split(/[,;\n]+/);
    }
  } else {
    candidates = cleaned.split(/[,;\n]+/);
  }

  for (const item of candidates) {
    const clean = item.replace(/^[-*•\d."'\s]+|["'\s]+$/g, "").trim();
    if (!clean || clean.length < 2 || clean.length > 36) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
    if (result.length >= 8) break;
  }

  return result;
}

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json().catch(() => ({}));
    const query = typeof body?.query === "string" ? body.query.trim() : "";
    const technique = typeof body?.technique === "string" ? body.technique : "jobs";

    if (!query) {
      return new Response(
        JSON.stringify({ error: "Enter a keyword or niche first." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY || import.meta.env.GEMINI_API_KEY || "";
    if (!apiKey) {
      const keywords = buildFallbackKeywords(query);
      return new Response(
        JSON.stringify({
          ok: true,
          source: "preset",
          keywords,
          enhancedQuery: keywords.join(", "),
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    const prompt =
      technique === "dorks"
        ? `You are a B2B lead generation strategist for a senior design and conversion studio. Expand the user's niche "${query}" into 7 short, high-intent search keywords/phrases (1 to 3 words each) to discover decision makers and growing companies. Return ONLY a JSON array of strings.`
        : `You are a B2B lead generation strategist for a senior design and conversion studio. Expand the user's job-board keyword "${query}" into 7 short, high-recall hiring keywords (1 to 2 words each, e.g. "design", "creative", "growth", "marketing", "webflow") that match real job board titles and categories. Return ONLY a JSON array of strings.`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let aiKeywords: string[] = [];

    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.4,
            responseMimeType: "application/json",
          },
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as any;
        const text =
          data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        aiKeywords = parseKeywords(text, query);
      }
    } catch {
      aiKeywords = [];
    } finally {
      clearTimeout(timer);
    }

    const finalKeywords =
      aiKeywords.length >= 3 ? aiKeywords : buildFallbackKeywords(query);
    const source = aiKeywords.length >= 3 ? "ai" : "preset";

    return new Response(
      JSON.stringify({
        ok: true,
        source,
        keywords: finalKeywords,
        enhancedQuery: finalKeywords.join(", "),
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("[api/leads/enhance-keywords] POST failed:", err);
    return new Response(
      JSON.stringify({ error: "Could not enhance keywords right now." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

import type { APIRoute } from "astro";
import { getAcademyAiCredentials, type AcademyKind } from "../../../lib/academyDb";
import { scrapeCourseMarketTrends, type ScrapedTrendSignal } from "../../../lib/courseTrendScraper";
import { hasValidStudioSession } from "../../../lib/studioAuth";

export const prerender = false;

export interface TrendSource {
  title: string;
  url: string;
}

export interface CourseTrendIdea {
  title: string;
  angle: string;
  whyTrending: string;
  demandSignal: string;
  platformFocus: string;
  suggestedPrice: string;
  targetAudience: string;
  keyModules: string[];
  referenceUrls: string[];
  competitorGaps?: string[];
  freshnessRisks?: string[];
  verifiedAt?: string;
}

function buildDirectScraperFallback(params: {
  signals: ScrapedTrendSignal[];
  niche: string;
  kind: AcademyKind;
  language: string;
}): { marketSummary: string; trends: CourseTrendIdea[] } {
  const { signals, niche, kind, language } = params;
  const isEs = language === "es";

  const trends: CourseTrendIdea[] = signals.slice(0, 6).map((sig) => ({
    title: sig.title,
    angle: isEs
      ? `Adaptar este formato ganador de ${sig.platform} al sistema visual y practico de Adaptif sobre ${niche}.`
      : `Adapt this proven ${sig.platform} format into an Adaptif hands-on system for ${niche}.`,
    whyTrending:
      sig.snippet ||
      (isEs
        ? `Detectado directamente en ${sig.platform} como contenido activo para "${niche}".`
        : `Detected directly on ${sig.platform} as active demand for "${niche}".`),
    demandSignal: sig.metricBadge,
    platformFocus: sig.platform,
    suggestedPrice: kind === "guide" ? (isEs ? "Gratis (Lead Magnet)" : "Free (Lead Magnet)") : "$79 - $149",
    targetAudience: isEs
      ? `Equipos creativos, marcas e-commerce y profesionales buscando dominar ${niche}`
      : `Creative teams, e-commerce brands, and operators mastering ${niche}`,
    keyModules: isEs
      ? [
          "Fundamentos y sistema base",
          "Flujo de trabajo paso a paso",
          "Plantillas y prompts aplicables",
          "Caso practico y optimizacion"
        ]
      : [
          "Core Framework & Setup",
          "Step-by-Step Workflow",
          "Ready-to-Use Templates & Prompts",
          "Live Case Study & Optimization"
        ],
    referenceUrls: [sig.url]
  }));

  const marketSummary =
    signals.length > 0
      ? isEs
        ? `${signals.length} señales en vivo para "${niche}" en YouTube, Udemy, Gumroad y web.`
        : `${signals.length} live signals found for "${niche}" across YouTube, Udemy, Gumroad & web.`
      : isEs
        ? `No se encontraron resultados directos para "${niche}". Prueba con un termino mas amplio en ingles o español.`
        : `No direct results were returned for "${niche}". Try a broader keyword.`;

  return { marketSummary, trends };
}

function buildSynthesisPrompt(params: {
  niche: string;
  kind: AcademyKind;
  language: string;
  signals: ScrapedTrendSignal[];
}): string {
  const { niche, kind, language, signals } = params;
  const kindLabel = kind === "course" ? "paid online courses" : "lead-magnet guides & playbooks";

  const evidenceBlock = signals
    .slice(0, 14)
    .map(
      (s, i) =>
        `[${i + 1}] (${s.platform} | ${s.metricBadge}) ${s.title}\nURL: ${s.url}\nSnippet: ${s.snippet}`
    )
    .join("\n\n");

  return `You are an expert market researcher for Adaptif (a creative & AI-powered agency specializing in AI creative production, branding, ad creative, web/product design, marketing strategy, and e-commerce growth).

Using ONLY the real scraped market signals below, synthesize the top 6 commercial ${kindLabel} opportunities for Adaptif in the niche "${niche}".
OUTPUT LANGUAGE: ${language === "es" ? "Spanish (keep platform/brand names in English where natural)" : "English"}

SCRAPED MARKET SIGNALS:
${evidenceBlock}

Return ONLY a valid JSON object matching this schema:
{
  "marketSummary": "2-3 sentence summary of what buyers in this niche are actively engaging with based on the scraped evidence.",
  "trends": [
    {
      "title": "Compelling, commercial course/guide title",
      "angle": "1-sentence unique positioning angle for Adaptif",
      "whyTrending": "1-2 sentences citing the scraped signal (views, platform, bestseller status, or topic demand)",
      "demandSignal": "Short badge text like 'Udemy Bestseller Signal' or 'YouTube 120K views'",
      "platformFocus": "Primary platform from the evidence (e.g. Udemy, YouTube, Gumroad, Coursera)",
      "suggestedPrice": "e.g. $79 - $149 (or Free Lead Magnet for guides)",
      "targetAudience": "Specific buyer persona",
      "keyModules": ["Module 1", "Module 2", "Module 3", "Module 4"],
      "competitorGaps": ["1-2 concrete things existing courses miss or teach too vaguely so Adaptif can justify $45-$100"],
      "freshnessRisks": ["1-2 tools/versions that change fast and need periodic updates"],
      "referenceUrls": ["1 to 2 exact URLs copied from the SCRAPED MARKET SIGNALS above"]
    }
  ]
}`;
}

async function synthesizeWithGemini(apiKey: string, prompt: string): Promise<any> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.35
        }
      }),
      signal: AbortSignal.timeout(25000)
    }
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || "Gemini synthesis failed");
  }
  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!raw) throw new Error("Empty response from Gemini");
  return JSON.parse(raw);
}

async function synthesizeWithOpenAI(apiKey: string, prompt: string): Promise<any> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      temperature: 0.35,
      messages: [
        { role: "system", content: "You output strict JSON only." },
        { role: "user", content: prompt }
      ]
    }),
    signal: AbortSignal.timeout(25000)
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || "OpenAI synthesis failed");
  }
  const raw = data?.choices?.[0]?.message?.content;
  if (!raw) throw new Error("Empty response from OpenAI");
  return JSON.parse(raw);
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
    const niche = typeof body?.niche === "string" ? body.niche.trim() : "";
    const platform = typeof body?.platform === "string" ? body.platform.trim() : "all";
    const kind: AcademyKind = body?.kind === "guide" ? "guide" : "course";
    const language = body?.language === "en" ? "en" : "es";

    if (!niche) {
      return new Response(JSON.stringify({ error: "Please enter an industry niche or topic to research." }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    // 1. Always run our own web scraper first (0 AI quota cost, real live URLs & signals)
    const signals = await scrapeCourseMarketTrends({ niche, platform });
    const groundingSources: TrendSource[] = signals.slice(0, 12).map((s) => ({
      title: `${s.platform}: ${s.title}`,
      url: s.url
    }));

    if (signals.length === 0) {
      return new Response(
        JSON.stringify({
          ok: true,
          engine: "scraper-only",
          provider: "scraper",
          niche,
          platform,
          kind,
          marketSummary:
            language === "es"
              ? `El scraper no obtuvo resultados para "${niche}". Intenta con un termino mas general.`
              : `No live results were returned for "${niche}". Try a broader search term.`,
          trends: [],
          groundingSources: []
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    // 2. Optionally synthesize with AI if a key with available quota exists; otherwise fall back cleanly
    const { provider, apiKey } = await getAcademyAiCredentials();
    let parsed: any = null;
    let usedEngine = "scraper-only";
    let aiNotice = "";

    if (apiKey) {
      try {
        const prompt = buildSynthesisPrompt({ niche, kind, language, signals });
        parsed =
          provider === "openai"
            ? await synthesizeWithOpenAI(apiKey, prompt)
            : await synthesizeWithGemini(apiKey, prompt);
        usedEngine = `scraper+${provider}`;
      } catch (aiErr: any) {
        aiNotice = aiErr?.message || "AI synthesis skipped; showing direct scraped results.";
      }
    }

    const fallback = buildDirectScraperFallback({ signals, niche, kind, language });
    const rawTrends = Array.isArray(parsed?.trends) && parsed.trends.length > 0 ? parsed.trends : fallback.trends;
    const marketSummary =
      typeof parsed?.marketSummary === "string" && parsed.marketSummary.trim()
        ? parsed.marketSummary
        : fallback.marketSummary;

    const trends: CourseTrendIdea[] = rawTrends.slice(0, 8).map((t: any) => ({
      title: String(t?.title || "Untitled Course Idea"),
      angle: String(t?.angle || ""),
      whyTrending: String(t?.whyTrending || ""),
      demandSignal: String(t?.demandSignal || "Trending Signal"),
      platformFocus: String(t?.platformFocus || "Web"),
      suggestedPrice: String(t?.suggestedPrice || (kind === "guide" ? "Free" : "$99")),
      targetAudience: String(t?.targetAudience || ""),
      keyModules: Array.isArray(t?.keyModules) ? t.keyModules.map((m: any) => String(m)).slice(0, 6) : [],
      competitorGaps: Array.isArray(t?.competitorGaps) ? t.competitorGaps.map((g: any) => String(g)).slice(0, 3) : [],
      freshnessRisks: Array.isArray(t?.freshnessRisks) ? t.freshnessRisks.map((r: any) => String(r)).slice(0, 3) : [],
      referenceUrls: Array.isArray(t?.referenceUrls)
        ? t.referenceUrls.filter((u: any) => typeof u === "string" && u.startsWith("http")).slice(0, 3)
        : []
    }));

    return new Response(
      JSON.stringify({
        ok: true,
        engine: usedEngine,
        provider: usedEngine === "scraper-only" ? "scraper" : provider,
        aiNotice,
        niche,
        platform,
        kind,
        marketSummary,
        trends,
        groundingSources
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("Academy trends search error:", err);
    return new Response(
      JSON.stringify({ error: err?.message || "Failed to search course trends." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

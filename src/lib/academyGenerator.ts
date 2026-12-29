import {
  SLIDE_BLOCK_TYPES,
  SLIDE_LAYOUTS,
  SLIDE_SLOT_TYPES,
  SLIDE_SURFACE_MODES,
  SLIDE_UI_MOCKUP_ARCHETYPES,
  type AcademyKind,
  type AcademySlide,
  type SlideBlock,
  type SlideBlockType,
  type SlideLayout,
  type SlideSlotType,
  type SlideSurfaceMode,
  type SlideUiMockup,
  type SlideUiMockupArchetype
} from "./academyDb";
import { pickDefaultSurfaceMode } from "./slideRenderer";
import { ANTI_SLOP_RULES } from "./coursePipeline";

/**
 * Shared system prompt for generating a complete Course Landing Page (landingData.funnel)
 * plus a full pedagogical Slide Deck (28-34 slides for courses, 12-15 slides for guides).
 * Used by BOTH /api/academy/generate and /api/campaigns/[id]/generate-step.
 */
export function buildAcademySystemPrompt(
  kind: AcademyKind,
  outputLanguage: "en" | "es" = "en",
  extraContext?: string
): string {
  const isCourse = kind === "course";
  const langInstruction =
    outputLanguage === "es"
      ? "Write ALL generated output (title, subtitle, description, category, landingData, funnel sections, FAQs, and all slides) in clear, natural, persuasive Spanish (neutral Latin American / global Spanish), keeping technical tool names and CLI/code snippets in English where natural."
      : "Write ALL generated output (title, subtitle, description, category, landingData, funnel sections, FAQs, and all slides) in natural, persuasive American English (en-US), even if the input notes, links, or uploaded files are in Spanish or another language.";

  const courseFunnelSchema = isCourse
    ? `,
    "funnel": {
      "valueStrip": ["4-5 short trust/value highlights like 'Instant PDF + Web Slides'"],
      "beforeAfter": {
        "eyebrow": "The Shift",
        "title": "Why most approaches stall vs. this system",
        "subtitle": "1-sentence contrast summary",
        "beforeItems": [{"title": "Pain 1", "body": "1 sentence"}, {"title": "Pain 2", "body": "1 sentence"}, {"title": "Pain 3", "body": "1 sentence"}],
        "afterItems": [{"title": "Win 1", "body": "1 sentence"}, {"title": "Win 2", "body": "1 sentence"}, {"title": "Win 3", "body": "1 sentence"}]
      },
      "visualComparison": {
        "eyebrow": "Side-by-Side",
        "title": "See the difference in execution",
        "body": "2 sentences explaining the before vs after transformation.",
        "beforeLabel": "Without System",
        "afterLabel": "With This Course"
      },
      "pillars": {
        "eyebrow": "Core Architecture",
        "title": "6 pillars of the system",
        "subtitle": "1-sentence overview",
        "items": [{"title": "Pillar 1", "body": "1-2 sentences"}, {"title": "Pillar 2", "body": "1-2 sentences"}, {"title": "Pillar 3", "body": "1-2 sentences"}, {"title": "Pillar 4", "body": "1-2 sentences"}, {"title": "Pillar 5", "body": "1-2 sentences"}, {"title": "Pillar 6", "body": "1-2 sentences"}]
      },
      "systemShowcase": {
        "eyebrow": "Complete Workflow",
        "title": "How every piece connects",
        "subtitle": "1-sentence summary of the end-to-end pipeline",
        "caption": "Short caption describing the workflow"
      },
      "explorer": {
        "eyebrow": "Inside the System",
        "title": "Explore what you get",
        "subtitle": "1-sentence summary",
        "tabs": [
          {"label": "Tab 1", "title": "Tab Headline", "body": "2 sentences", "specs": [{"label": "Spec 1", "value": "Detail"}, {"label": "Spec 2", "value": "Detail"}, {"label": "Spec 3", "value": "Detail"}, {"label": "Spec 4", "value": "Detail"}]},
          {"label": "Tab 2", "title": "Tab Headline", "body": "2 sentences", "specs": [{"label": "Spec 1", "value": "Detail"}, {"label": "Spec 2", "value": "Detail"}, {"label": "Spec 3", "value": "Detail"}, {"label": "Spec 4", "value": "Detail"}]},
          {"label": "Tab 3", "title": "Tab Headline", "body": "2 sentences", "specs": [{"label": "Spec 1", "value": "Detail"}, {"label": "Spec 2", "value": "Detail"}, {"label": "Spec 3", "value": "Detail"}, {"label": "Spec 4", "value": "Detail"}]}
        ]
      },
      "curriculum": {
        "eyebrow": "Full Curriculum",
        "title": "Everything covered step by step",
        "subtitle": "1-sentence summary",
        "modules": [{"tag": "01", "title": "Topic title", "body": "1 short sentence"}]
      },
      "outcomes": {
        "eyebrow": "Target Outcomes",
        "title": "What you can ship right after finishing",
        "subtitle": "1-sentence summary",
        "bullets": [{"title": "Outcome 1", "body": "1 sentence"}, {"title": "Outcome 2", "body": "1 sentence"}, {"title": "Outcome 3", "body": "1 sentence"}, {"title": "Outcome 4", "body": "1 sentence"}]
      },
      "deliverables": {
        "eyebrow": "Included Assets",
        "title": "Everything included with your purchase",
        "items": [
          {"badge": "Slides", "title": "Interactive Slide Deck", "body": "1 sentence"},
          {"badge": "PDF", "title": "Vector PDF Handbook", "body": "1 sentence"},
          {"badge": "Templates", "title": "Ready-to-Use Prompts & Assets", "body": "1 sentence"},
          {"badge": "Access", "title": "Lifetime Updates", "body": "1 sentence"}
        ]
      },
      "closingCta": {
        "eyebrow": "Ready to Build",
        "title": "Get instant access today",
        "body": "1-2 compelling closing sentences",
        "checklist": ["Instant slide deck access", "Downloadable vector PDF", "Companion templates & updates"]
      }
    }`
    : "";

  const targetSlideCount = isCourse ? 30 : 14;

  return `You are the Adaptif Academy Curriculum Architect.
Synthesize all provided source context into a structured JSON object for a ${isCourse ? "PRO COURSE (complete conversion-focused Course Landing Page + in-depth tactical Slide Deck)" : "FREE GUIDE (concise, approachable, high-level playbook)"}.${extraContext ? `\n\n${extraContext}` : ""}

Return ONLY valid JSON matching this exact schema:
{
  "title": "Compelling title (max 70 chars)",
  "subtitle": "Crisp 1-sentence value proposition (max 150 chars)",
  "description": "2-3 sentences summarizing what the reader gets",
  "category": "Short category like 'AI Workflows', 'Brand Systems', or 'Creative Automation'",
  "landingData": {
    "heroBadge": "${isCourse ? "Pro Course" : "Free Tactical Guide"}",
    "readTime": "${isCourse ? `45 min deep-dive · ${targetSlideCount} slides` : `15 min read · ${targetSlideCount} slides`}",
    "audience": "Specific target roles",
    "takeaways": ["4 to 5 concrete takeaways"],
    "faq": [{"q": "Question?", "a": "Clear answer."}]${courseFunnelSchema}
  },
  "slides": [
    {
      "layout": "cover | split | bullets | grid | quote | cta | timeline | comparison | prompt-recipe | stat-hero | checklist | diagram | venn | chapter | pillars | spread | index | chart | funnel | radar",
      "surfaceMode": "dark | light | split-light-dark | split-dark-light",
      "blockMode": "1-block | 2-blocks",
      "blocks": [
        {
          "type": "prose | hairline-list | kpi | checklist | prompt-box | ui | image | chart | funnel | radar | venn",
          "surface": "dark | light",
          "title": "Block-specific heading",
          "body": "Block-specific concise copy",
          "bullets": ["Block-specific points (never duplicate Block A bullets into Block B)"],
          "callout": "Optional block takeaway"
        }
      ],
      "leftSlot": "Optional: prose | kpi | hairline-list | prompt-box",
      "rightSlot": "Optional: hairline-list | venn | prompt-box | checklist | image | chart | funnel | radar",
      "eyebrow": "Short section label",
      "title": "Slide headline",
      "body": "1-2 concise sentences",
      "bullets": ["3-4 crisp points"],
      "callout": "Optional short takeaway tip",
      "imagePlaceholder": "Optional visual description when layout is 'split'",
      "uiMockup": {
        "archetype": "terminal-cli | flow-canvas | agent-trace | code-artifact | settings-panel | chat-workspace | node-workflow | prompt-workbench | table-dashboard | creative-spaces | video-storyboard",
        "appTitle": "Short app title",
        "spotlightLabel": "Optional 2-3 word status badge",
        "items": [{"label": "Row label", "value": "Value or command", "hint": "Short detail", "badge": "Tag", "highlight": true}]
      }
    }
  ]
}

Rules:
- LANGUAGE REQUIREMENT: ${langInstruction}
${ANTI_SLOP_RULES}
- Separate the two outputs cleanly:
  1) "landingData" is conversion-focused sales landing page copy for the public Course Landing Page.
  2) "slides" is the ACTUAL COURSE HANDBOOK delivered to buyers (tactical, step-by-step execution).
- First slide MUST use layout "cover" and surfaceMode "dark".
- Last slide MUST use layout "cta".
- Vary "surfaceMode" across slides for editorial contrast: mix "dark", "light", "split-light-dark", and "split-dark-light".
- Generate between ${isCourse ? "20 and 26" : "8 and 12"} high-signal slides (never filler) with copyable prompts, exact tool steps, before/after contrasts, and checklists.
- Keep each slide punchy so every 16:9 slide and vector PDF page fits cleanly without overflowing.`;
}

function sanitizeUiMockup(raw: any): SlideUiMockup | undefined {
  if (
    !raw ||
    typeof raw !== "object" ||
    !(SLIDE_UI_MOCKUP_ARCHETYPES as readonly string[]).includes(String(raw.archetype))
  ) {
    return undefined;
  }
  const items = Array.isArray(raw.items)
    ? raw.items.slice(0, 5).map((it: any) => ({
        label: String(it?.label ?? "").slice(0, 40),
        value: it?.value !== undefined ? String(it.value).slice(0, 64) : undefined,
        hint: it?.hint ? String(it.hint).slice(0, 64) : undefined,
        badge: it?.badge ? String(it.badge).slice(0, 20) : undefined,
        enabled: typeof it?.enabled === "boolean" ? it.enabled : undefined,
        highlight: typeof it?.highlight === "boolean" ? it.highlight : undefined
      }))
    : [];
  if (items.length === 0) return undefined;
  return {
    archetype: String(raw.archetype) as SlideUiMockupArchetype,
    appTitle: String(raw.appTitle ?? "Workspace").slice(0, 48),
    spotlightLabel: raw.spotlightLabel ? String(raw.spotlightLabel).slice(0, 32) : undefined,
    items
  };
}

export function normalizeGeneratedSlides(
  rawSlides: any[],
  kind: AcademyKind,
  scrapedImageUrls: string[] = []
): AcademySlide[] {
  const targetSlideCount = kind === "course" ? 24 : 10;
  let splitImgIdx = 0;
  let slides: AcademySlide[] = Array.isArray(rawSlides)
    ? rawSlides.map((s: any, idx: number) => {
        const layout: SlideLayout = SLIDE_LAYOUTS.includes(s?.layout) ? s.layout : "bullets";
        const surfaceMode: SlideSurfaceMode = (SLIDE_SURFACE_MODES as readonly string[]).includes(
          String(s?.surfaceMode)
        )
          ? (String(s.surfaceMode) as SlideSurfaceMode)
          : pickDefaultSurfaceMode(layout, idx, targetSlideCount);
        const allowSlots =
          layout !== "cover" && layout !== "index" && layout !== "chapter" && layout !== "cta";
        const rawLeftSlot = (SLIDE_SLOT_TYPES as readonly string[]).includes(String(s?.leftSlot))
          ? (String(s.leftSlot) as SlideSlotType)
          : undefined;
        const rawRightSlot = (SLIDE_SLOT_TYPES as readonly string[]).includes(String(s?.rightSlot))
          ? (String(s.rightSlot) as SlideSlotType)
          : undefined;
        const isDuplicatePair =
          (rawLeftSlot === "hairline-list" && rawRightSlot === "checklist") ||
          (rawLeftSlot === "checklist" && rawRightSlot === "hairline-list") ||
          (rawLeftSlot && rawLeftSlot === rawRightSlot);
        const leftSlot = allowSlots && !isDuplicatePair ? rawLeftSlot : undefined;
        const rightSlot =
          allowSlots && !isDuplicatePair && !(rawRightSlot === "image" && layout !== "split")
            ? rawRightSlot
            : undefined;

        let slideImg = typeof s?.image === "string" && s.image.startsWith("http") ? s.image : undefined;
        if (!slideImg && layout === "split" && scrapedImageUrls.length > 0) {
          slideImg = scrapedImageUrls[splitImgIdx % scrapedImageUrls.length];
          splitImgIdx++;
        }

        const validBlocks: SlideBlock[] | undefined =
          Array.isArray(s?.blocks) && s.blocks.length > 0 && allowSlots
            ? s.blocks.slice(0, 2).map((b: any, bIdx: number) => {
                const bType: SlideBlockType = (SLIDE_BLOCK_TYPES as readonly string[]).includes(
                  String(b?.type)
                )
                  ? (String(b.type) as SlideBlockType)
                  : bIdx === 0
                    ? "prose"
                    : "ui";
                const bMockup = sanitizeUiMockup(b?.uiMockup);
                return {
                  type: bType,
                  surface: b?.surface === "light" ? "light" : "dark",
                  ...(b?.title ? { title: String(b.title) } : {}),
                  ...(b?.body ? { body: String(b.body) } : {}),
                  ...(Array.isArray(b?.bullets) ? { bullets: b.bullets.map(String) } : {}),
                  ...(b?.callout ? { callout: String(b.callout) } : {}),
                  ...(bMockup ? { uiMockup: bMockup } : {})
                };
              })
            : undefined;

        const validUiMockup = sanitizeUiMockup(s?.uiMockup);

        return {
          id: `s-${idx + 1}`,
          layout: idx === 0 ? "cover" : idx === rawSlides.length - 1 ? "cta" : layout,
          surfaceMode: idx === 0 ? "dark" : surfaceMode,
          ...(validBlocks ? { blockMode: validBlocks.length === 1 ? "1-block" : "2-blocks", blocks: validBlocks } : {}),
          ...(leftSlot && rightSlot ? { leftSlot, rightSlot } : {}),
          eyebrow: String(s?.eyebrow ?? ""),
          title: String(s?.title ?? `Slide ${idx + 1}`),
          body: String(s?.body ?? ""),
          bullets: Array.isArray(s?.bullets) ? s.bullets.map(String) : [],
          callout: s?.callout ? String(s.callout) : undefined,
          ...(slideImg ? { image: slideImg } : {}),
          ...(validUiMockup ? { uiMockup: validUiMockup } : {})
        };
      })
    : [];

  const nonDarkCount = slides.filter((s, idx) => idx > 0 && s.surfaceMode && s.surfaceMode !== "dark").length;
  if (slides.length > 3 && nonDarkCount < Math.floor(slides.length * 0.25)) {
    slides = slides.map((s, idx) => ({
      ...s,
      surfaceMode: pickDefaultSurfaceMode(s.layout, idx, slides.length)
    }));
  }

  return slides;
}

/**
 * Generates a Spanish translation (titleEs, subtitleEs, descriptionEs, categoryEs, slidesEs)
 * for an English course deck so the Slide Viewer EN/ES toggle works immediately.
 * Fails gracefully (returns null) so course creation is never blocked.
 */
export async function translateCourseToSpanish(params: {
  title: string;
  subtitle: string;
  description: string;
  category: string;
  slides: AcademySlide[];
}): Promise<{
  titleEs: string;
  subtitleEs: string;
  descriptionEs: string;
  categoryEs: string;
  slidesEs: AcademySlide[];
} | null> {
  if (!Array.isArray(params.slides) || params.slides.length === 0) return null;
  try {
    const { generateStructuredJson } = await import("./aiJsonClient");
    const prompt = `You are a bilingual technical course translator and instructional editor.
Translate the following course metadata (title, subtitle, description, category) and slide deck from English into clear, natural, modern Spanish (neutral Latin American / global Spanish).

STRICT PRESERVATION RULES:
1. Return ONLY valid JSON: { "titleEs": "...", "subtitleEs": "...", "descriptionEs": "...", "categoryEs": "...", "slidesEs": [ ... ] } with the EXACT same number of slides (${params.slides.length}) and exact same ids, layout, surfaceMode, blockMode, leftSlot, rightSlot, image, captureUrl, and archetype values.
2. Translate ONLY human-readable copy. DO NOT translate CLI commands, file paths, JSON keys, code snippets, or URLs.
3. Keep inline HTML tags intact around translated words. Never use em-dashes.`;

    const parsed = await generateStructuredJson(prompt, JSON.stringify(params));
    if (!Array.isArray(parsed?.slidesEs) || parsed.slidesEs.length !== params.slides.length) {
      return null;
    }
    const pick = (v: unknown, fb: string) => (typeof v === "string" && v.trim() ? v.trim() : fb);
    return {
      titleEs: pick(parsed.titleEs, params.title),
      subtitleEs: pick(parsed.subtitleEs, params.subtitle),
      descriptionEs: pick(parsed.descriptionEs, params.description),
      categoryEs: pick(parsed.categoryEs, params.category),
      slidesEs: parsed.slidesEs
    };
  } catch (err) {
    console.warn("[academyGenerator] Optional Spanish translation skipped:", err);
    return null;
  }
}

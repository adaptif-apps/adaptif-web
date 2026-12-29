import type { APIRoute } from "astro";
import { scrapeAndCaptureUrl } from "../../../lib/courseScraper";
import { hasValidStudioSession } from "../../../lib/studioAuth";
import { translateCourseToSpanish } from "../../../lib/academyGenerator";
import {
  SLIDE_BLOCK_TYPES,
  SLIDE_LAYOUTS,
  SLIDE_SLOT_TYPES,
  SLIDE_SURFACE_MODES,
  SLIDE_UI_MOCKUP_ARCHETYPES,
  createAcademyItem,
  defaultFunnelVisibility,
  getAcademyAiCredentials,
  getAcademyItemById,
  updateAcademyItem,
  type AcademyItem,
  type AcademyKind,
  type AcademySlide,
  type AcademyStatus,
  type SlideBlock,
  type SlideBlockType,
  type SlideLayout,
  type SlideSlotType,
  type SlideSurfaceMode,
  type SlideUiMockup,
  type SlideUiMockupArchetype
} from "../../../lib/academyDb";
import { pickDefaultSurfaceMode } from "../../../lib/slideRenderer";

export const prerender = false;

interface UploadedFileInput {
  name: string;
  mimeType: string;
  textContent?: string;
  base64Data?: string;
}

function extractYoutubeId(urlStr: string): string | null {
  try {
    const u = new URL(urlStr);
    if (u.hostname.includes("youtu.be")) {
      return u.pathname.replace("/", "").trim() || null;
    }
    if (u.hostname.includes("youtube.com")) {
      return u.searchParams.get("v") || u.pathname.split("/").pop() || null;
    }
  } catch {}
  return null;
}

async function fetchYoutubeContext(urlStr: string): Promise<string> {
  const videoId = extractYoutubeId(urlStr);
  if (!videoId) return "";

  const parts: string[] = [`YouTube URL: ${urlStr}`];
  try {
    const oembedRes = await fetch(
      `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&format=json`,
      { signal: AbortSignal.timeout(6000) }
    );
    if (oembedRes.ok) {
      const meta = await oembedRes.json();
      if (meta?.title) parts.push(`Video Title: ${meta.title}`);
      if (meta?.author_name) parts.push(`Channel: ${meta.author_name}`);
    }
  } catch {}

  try {
    const htmlRes = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`, {
      headers: { "User-Agent": "Mozilla/5.0", "Accept-Language": "en-US,en;q=0.9" },
      signal: AbortSignal.timeout(7000)
    });
    if (htmlRes.ok) {
      const html = await htmlRes.text();
      const descMatch = html.match(/"shortDescription":"((?:[^"\\]|\\.)*)"/);
      if (descMatch?.[1]) {
        const desc = descMatch[1].replace(/\\n/g, "\n").replace(/\\"/g, '"');
        parts.push(`Description:\n${desc.slice(0, 2500)}`);
      }
      const capMatch = html.match(/"captionTracks":\[\{"baseUrl":"([^"]+)"/);
      if (capMatch?.[1]) {
        const capUrl = capMatch[1].replace(/\\u0026/g, "&");
        const capRes = await fetch(capUrl, { signal: AbortSignal.timeout(6000) });
        if (capRes.ok) {
          const xml = await capRes.text();
          const transcript = xml
            .replace(/<[^>]+>/g, " ")
            .replace(/&amp;/g, "&")
            .replace(/&#39;/g, "'")
            .replace(/&quot;/g, '"')
            .replace(/\s+/g, " ")
            .trim();
          if (transcript) {
            parts.push(`Transcript:\n${transcript.slice(0, 12000)}`);
          }
        }
      }
    }
  } catch {}

  return parts.join("\n");
}

async function fetchWebContext(urlStr: string): Promise<string> {
  try {
    const result = await scrapeAndCaptureUrl({ url: urlStr, captureScreenshot: false });
    const header = result.title ? `Title: ${result.title}\n` : "";
    const desc = result.description ? `Meta Description: ${result.description}\n` : "";
    return `Web Source (${urlStr}) [${result.engine}]:\n${header}${desc}${result.structuredText}`;
  } catch {
    return `Link (${urlStr}): unreachable`;
  }
}

function buildSystemPrompt(kind: AcademyKind, outputLanguage: "en" | "es" = "en"): string {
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
Synthesize all provided source files, images, YouTube transcripts, links, and manual notes into a structured JSON object for a ${isCourse ? "PRO COURSE (in-depth, specific, tactical execution system with high-converting sales funnel copy)" : "FREE GUIDE (concise, approachable, high-level playbook)"}.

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
      "blockMode": "Optional modular mode: 1-block | 2-blocks (prefer for content slides)",
      "blocks": [
        {
          "type": "prose | hairline-list | kpi | checklist | prompt-box | ui | image | chart | funnel | radar | venn",
          "surface": "dark | light",
          "title": "Block-specific heading",
          "body": "Block-specific concise copy",
          "bullets": ["Block-specific points (never duplicate Block A bullets into Block B)"],
          "callout": "Optional block takeaway",
          "uiMockup": "Optional uiMockup object when type is 'ui' with realistic commands/nodes/metrics distinct from Block A bullets"
        }
      ],
      "leftSlot": "Optional modular left column: prose | kpi | hairline-list | prompt-box",
      "rightSlot": "Optional modular right column: hairline-list | venn | prompt-box | checklist | image | chart | funnel | radar",
      "eyebrow": "Short section label",
      "title": "Slide headline",
      "body": "1-2 concise sentences",
      "bullets": ["3-4 crisp points (leave empty array for quote)"],
      "callout": "Optional short takeaway tip",
      "imagePlaceholder": "Optional short description of a helpful visual/diagram/screenshot when layout is 'split' (e.g. 'Diagram of the 4-step AI creative workflow')",
      "captureInstruction": "Optional actionable capture brief when teaching a real app UI step (e.g. 'Capture required: Mouse over sidepanel menu > Settings > Capabilities and toggle Artifacts ON')",
      "captureUrl": "Optional direct deep-link URL to that exact software screen (use the curated deep links in Rules, or omit if not a software UI step)",
      "uiMockup": {
        "archetype": "Optional UI graphic when layout is 'split' or rightSlot is 'image': terminal-cli | flow-canvas | agent-trace | code-artifact | settings-panel | chat-workspace | node-workflow | prompt-workbench | table-dashboard | creative-spaces | video-storyboard",
        "appTitle": "Short app/window title (e.g. 'zsh · claude-code', 'Flow Canvas', 'Agent Trace')",
        "spotlightLabel": "Optional 2-3 word status badge",
        "items": [{"label": "Row/node label", "value": "Value or command", "hint": "Short detail", "badge": "Tag", "highlight": true}]
      }
    }
  ]
}

Rules:
- LANGUAGE REQUIREMENT: ${langInstruction}
- Separate the two outputs cleanly:
  1) "landingData" is conversion-focused sales funnel copy for the public landing page.
  2) "slides" is the ACTUAL COURSE HANDBOOK / PLAYBOOK delivered to buyers (tactical, instructional, step-by-step execution—NOT sales copy).
- First slide MUST use layout "cover" and surfaceMode "dark".
- Last slide MUST use layout "cta".
- Vary "surfaceMode" across slides for editorial contrast: mix "dark", "light", "split-light-dark", and "split-dark-light" (never leave all slides "dark"; use "split-light-dark" or "split-dark-light" on 2-column layouts like "split", "bullets", "comparison", "venn", "stat-hero", and alternate "light" and "dark" across middle slides).
- IMPORTANT TEMPLATE SELECTION RULE: Do NOT force all available layouts into a single deck. Select ONLY the layouts and modular slot combinations ("leftSlot" + "rightSlot") that genuinely fit each slide's instructional content. You may mix modular 2-column blocks freely (for example: "leftSlot": "prose" + "rightSlot": "funnel", "leftSlot": "kpi" + "rightSlot": "chart", "leftSlot": "hairline-list" + "rightSlot": "radar", or "leftSlot": "prompt-box" + "rightSlot": "checklist") whenever combining two blocks teaches better than a fixed layout.
- Available slide layouts ("bullets", "grid", "pillars", "spread", "index", "chart", "funnel", "radar", "split", "quote", "timeline", "comparison", "prompt-recipe", "stat-hero", "checklist", "diagram", "venn", "chapter") — use only those that fit naturally:
  - Use "chart" when comparing 3-5 quantitative benchmarks or growth stages (format bullets as "Label: Value", e.g. "Week 4 (AI Scale): 3.4x").
  - Use "funnel" for conversion pipelines, filtering stages, or drop-off systems (3-5 bullets formatted as "Stage Name: Metric", e.g. "Hook Hold (3s): 42%").
  - Use "radar" for multi-dimensional scoring, model comparisons, or creative QA profiles (4-6 bullets formatted as "Axis: Score", e.g. "Visual Realism: 92").
  - Use "index" optionally near slide 2 as a Table of Contents / Syllabus overview (automatically populated from deck slides).
  - Use "diagram" for system architectures, multi-tool AI pipelines, or interconnected workflows (3-5 node bullets).
  - Use "pillars" for 3 foundational principles or advantages (3 bullets formatted as "Short Title: concise explanation").
  - Use "spread" for editorial introductions or executive summaries (2-3 sentence prose in "body" + 3-4 crisp index points in "bullets").
  - Use "venn" when showing the convergence or intersection of 3 pillars or disciplines (3 pillar bullets + optional 4th core intersection label).
  - Use "chapter" for major module/section dividers (put the 2-digit section number in bullets[0] like "02" and 2-3 optional preview topics in bullets[1..3]).
  - Use "timeline" for step-by-step workflows or sequential phases (3-5 bullets).
  - Use "comparison" for Before vs. After or Option A vs. Option B (4 bullets: first half = Left/Before, second half = Right/After).
  - Use "prompt-recipe" when giving a copyable AI prompt, template, or code/formula (put the prompt/formula in "body" or "callout" and key parameters in "bullets").
  - Use "stat-hero" when highlighting a major benchmark, ROI metric, or key number (put the big metric in "eyebrow" or first 1-3 words of "title", context in "body").
  - Use "checklist" for actionable QA, launch, or execution checklists (4-6 bullets).
- Use at most 2 to 3 "chapter" divider slides per deck, and always include at least 1 "diagram" and 1 "stat-hero" slide for visual variety.
- Include 4 to 6 "split" slides with a clear "imagePlaceholder" ONLY when the slide teaches a real software interface, settings screen, or tool workflow. NEVER add "imagePlaceholder", "captureInstruction", "captureUrl", or "rightSlot": "image" on "cover", "index", "chapter", "cta", "timeline", "diagram", "funnel", "radar", "chart", or "venn" slides.
- For every "split" slide that references a real software interface, set "captureInstruction" (starting with "Capture required: ..." telling the creator the exact menu, hover state, or panel to screenshot) and "captureUrl" using these verified deep links when applicable (never invent unverified sub-routes):
  - Claude Capabilities/Settings: https://claude.ai/settings/capabilities
  - Claude Projects: https://claude.ai/projects
  - Claude Chat: https://claude.ai/new
  - ChatGPT / GPT Image 2.5: https://chatgpt.com/
  - Magnific Spaces: https://magnific.ai/spaces
  - Magnific App: https://magnific.ai/app
  - Higgsfield Studio: https://higgsfield.ai/create
  - Google Flow / Veo: https://labs.google/fx/tools/flow
  - HeyGen: https://app.heygen.com/
  - Flux Playground: https://playground.bfl.ai/
  - OpenAI Codex: https://chatgpt.com/codex
  - Meta Ads Manager: https://adsmanager.facebook.com/
  - n8n Workflows: https://app.n8n.cloud/
  - Runway: https://app.runwayml.com/
  - Kling AI: https://klingai.com/
  - ElevenLabs: https://elevenlabs.io/app/speech-synthesis
  - Midjourney: https://www.midjourney.com/imagine
  - Figma: https://www.figma.com/files
- PEDAGOGICAL COURSE ENGINE (TEACH HOW, NOT JUST WHAT):
  - Never write passive or vague bullets like "Understand X", "Learn about Y", "Prepare your Z", or "Maintain best practices". Every instructional slide MUST teach concrete, executable steps, exact tool paths, real CLI commands, JSON/config snippets, or full copyable prompts with [PLACEHOLDERS].
  - ${isCourse ? `Structure the course into 4 to 5 deep teaching modules (28 to 34 slides total). Follow this 5-slide pedagogical cycle per module whenever teaching a core skill:
    1) Module Divider ("chapter" layout) with section number and 3 concrete learning outcomes.
    2) Mental Model / System Architecture ("1-block" or "2-blocks": prose + flow-canvas / diagram) explaining how the mechanism works under the hood.
    3) Step-by-Step Executable Tutorial ("2-blocks": Block A = numbered steps 01..04 | Block B = real terminal-cli, code-artifact, or prompt-workbench with copyable commands/snippets).
    4) Common Mistakes / Before vs After ("2-blocks" Dark vs Light contrast: Block A dark = rookie mistake & why it breaks | Block B light = production-grade fix ready to copy).
    5) Real Worked Case (Input -> Process -> Output) + Verification Checkpoint ("2-blocks": Block A = worked example | Block B = actionable checklist to verify before moving on).` : `Make every slide tactical and immediately actionable with concrete examples, exact commands/prompts, and a final verification checklist.`}
  - STRICT BLOCK SEPARATION: When using "2-blocks", NEVER repeat Block A's bullets inside Block B. Block A explains the rule/step; Block B provides the technical artifact (copyable prompt, code, CLI command, chart, or worked output).
  - Prioritize technical, copyable UI graphics ("code-artifact", "terminal-cli", "prompt-workbench", "flow-canvas") whenever teaching tools, prompts, or workflows.
- Generate between ${isCourse ? "28 and 34" : "12 and 15"} slides (target ${targetSlideCount} slides) (${isCourse ? "covering the full step-by-step curriculum, copyable prompts/code, worked examples, and module checkpoints from the source material, plus 9 to 12 curriculum modules in funnel.curriculum.modules" : "clear, actionable, tactical slides covering the core playbook, steps, examples, and checklist"}).
- Keep each slide punchy and well-structured so every 16:9 slide and vector PDF page fits cleanly without overflowing.`;
}

async function callGemini(
  apiKey: string,
  systemPrompt: string,
  userText: string,
  images: UploadedFileInput[]
): Promise<any> {
  const parts: any[] = [{ text: `${systemPrompt}\n\nSOURCE MATERIAL:\n${userText}` }];
  for (const img of images.slice(0, 4)) {
    if (img.base64Data) {
      parts.push({
        inlineData: {
          mimeType: img.mimeType || "image/png",
          data: img.base64Data
        }
      });
    }
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.4
        }
      })
    }
  );

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || "Gemini API request failed");
  }
  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!raw) throw new Error("Empty response from Gemini");
  return JSON.parse(raw);
}

async function callOpenAI(
  apiKey: string,
  systemPrompt: string,
  userText: string,
  images: UploadedFileInput[]
): Promise<any> {
  const userContent: any[] = [{ type: "text", text: `SOURCE MATERIAL:\n${userText}` }];
  for (const img of images.slice(0, 4)) {
    if (img.base64Data) {
      userContent.push({
        type: "image_url",
        image_url: { url: `data:${img.mimeType || "image/png"};base64,${img.base64Data}` }
      });
    }
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      temperature: 0.4,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent }
      ]
    })
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || "OpenAI API request failed");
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
    const kind: AcademyKind = body?.kind === "course" ? "course" : "guide";
    const outputLanguage: "en" | "es" = "en";
    const wantStream = body?.stream === true;
    const targetItemId = typeof body?.targetItemId === "string" ? body.targetItemId.trim() : "";
    const { provider, apiKey } = await getAcademyAiCredentials();

    if (!apiKey) {
      return new Response(
        JSON.stringify({
          error: "Missing AI API Key. Add your Gemini or OpenAI API key in Studio → Preferences → AI Engine."
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const links: string[] = Array.isArray(body?.links)
      ? body.links.map(String).map((s: string) => s.trim()).filter(Boolean)
      : [];
    const files: UploadedFileInput[] = Array.isArray(body?.files) ? body.files : [];
    const manualNotes = String(body?.manualNotes ?? "").trim();
    const scrapedImageUrls: string[] = Array.isArray(body?.scrapedImageUrls)
      ? body.scrapedImageUrls.map(String).filter((u: string) => /^https?:\/\//i.test(u))
      : [];

    const fileTexts = files
      .filter((f) => f.textContent && f.textContent.trim().length > 0)
      .map((f) => `File (${f.name}):\n${f.textContent!.slice(0, 12000)}`);
    const images = files.filter((f) => f.mimeType?.startsWith("image/") && f.base64Data);

    const existingItem: AcademyItem | null = targetItemId ? await getAcademyItemById(targetItemId) : null;

    if (links.length === 0 && fileTexts.length === 0 && images.length === 0 && !manualNotes && !existingItem) {
      return new Response(
        JSON.stringify({ error: "Please provide at least one file, link, image, or manual note." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const runSynthesis = async (emit: (event: string, data: any) => void) => {
      emit("progress", { percent: 15, label: "Processing uploaded files & images..." });

      const linkContexts =
        links.length > 0
          ? (emit("progress", { percent: 28, label: "Fetching links & transcripts..." }),
            await Promise.all(
              links.slice(0, 6).map(async (link) => {
                if (link.includes("youtube.com") || link.includes("youtu.be")) {
                  return fetchYoutubeContext(link);
                }
                return fetchWebContext(link);
              })
            ))
          : [];

      const existingContext = existingItem
        ? `EXISTING ${existingItem.kind.toUpperCase()} CONTENT TO COMPLEMENT & ENRICH (keep accurate concepts/structure and merge & upgrade with the new source materials below):\n` +
          JSON.stringify({
            title: existingItem.title,
            subtitle: existingItem.subtitle,
            description: existingItem.description,
            category: existingItem.category,
            landingData: {
              heroBadge: existingItem.landingData?.heroBadge,
              readTime: existingItem.landingData?.readTime,
              audience: existingItem.landingData?.audience,
              takeaways: existingItem.landingData?.takeaways,
              faq: existingItem.landingData?.faq,
              funnel: existingItem.landingData?.funnel
            },
            slides: existingItem.slides
          }).slice(0, 18000)
        : "";

      const combinedSource = [
        existingContext,
        manualNotes ? `Manual Notes / Brief:\n${manualNotes}` : "",
        ...linkContexts,
        ...fileTexts,
        kind === "course" && body?.toolName
          ? `Included Companion Tool: ${body.toolName} (${body.toolType || "Template"}) ${body.toolUrl || ""}`
          : ""
      ]
        .filter(Boolean)
        .join("\n\n---\n\n");

      if (!combinedSource && images.length === 0) {
        throw new Error("Please provide at least one file, link, image, or manual note.");
      }

      emit("progress", {
        percent: 45,
        label: existingItem
          ? `Enriching "${existingItem.title}" with ${provider === "openai" ? "OpenAI" : "Gemini"}...`
          : `Synthesizing curriculum with ${provider === "openai" ? "OpenAI" : "Gemini"}...`
      });

      const systemPrompt = buildSystemPrompt(kind, outputLanguage);
      const generated =
        provider === "openai"
          ? await callOpenAI(apiKey, systemPrompt, combinedSource, images)
          : await callGemini(apiKey, systemPrompt, combinedSource, images);

      emit("progress", {
        percent: 85,
        label: body?.skipSave ? "Finalizing draft preview..." : "Saving course & slides to database..."
      });

      const targetSlideCount = kind === "course" ? 30 : 14;
      const minSlideCount = kind === "course" ? 28 : 12;
      const maxSlideCount = kind === "course" ? 34 : 15;
      const validLayouts = SLIDE_LAYOUTS;
      let splitImgIdx = 0;
      let slides: AcademySlide[] = Array.isArray(generated?.slides)
        ? generated.slides.map((s: any, idx: number) => {
            const layout = validLayouts.includes(s?.layout) ? s.layout : "bullets";
            const surfaceMode: SlideSurfaceMode = (SLIDE_SURFACE_MODES as readonly string[]).includes(
              String(s?.surfaceMode)
            )
              ? (String(s.surfaceMode) as SlideSurfaceMode)
              : pickDefaultSurfaceMode(layout, idx, targetSlideCount);
            const rawLeftSlot = (SLIDE_SLOT_TYPES as readonly string[]).includes(String(s?.leftSlot))
              ? (String(s.leftSlot) as SlideSlotType)
              : undefined;
            const rawRightSlot = (SLIDE_SLOT_TYPES as readonly string[]).includes(String(s?.rightSlot))
              ? (String(s.rightSlot) as SlideSlotType)
              : undefined;
            const allowSlots = layout !== "cover" && layout !== "index" && layout !== "chapter" && layout !== "cta";
            const isDuplicateBulletPair =
              (rawLeftSlot === "hairline-list" && rawRightSlot === "checklist") ||
              (rawLeftSlot === "checklist" && rawRightSlot === "hairline-list") ||
              (rawLeftSlot && rawLeftSlot === rawRightSlot);
            const isDisallowedImgSlot = rawRightSlot === "image" && layout !== "split";
            const leftSlot = allowSlots && !isDuplicateBulletPair && !isDisallowedImgSlot ? rawLeftSlot : undefined;
            const rightSlot = allowSlots && !isDuplicateBulletPair && !isDisallowedImgSlot ? rawRightSlot : undefined;
            let slideImg = typeof s?.image === "string" && s.image.startsWith("http") ? s.image : undefined;
            if (!slideImg && layout === "split" && scrapedImageUrls.length > 0) {
              slideImg = scrapedImageUrls[splitImgIdx % scrapedImageUrls.length];
              splitImgIdx++;
            }
            const captureInstruction =
              typeof s?.captureInstruction === "string" && s.captureInstruction.trim()
                ? s.captureInstruction.trim()
                : undefined;
            const captureUrl =
              typeof s?.captureUrl === "string" && /^https?:\/\//i.test(s.captureUrl.trim())
                ? s.captureUrl.trim()
                : undefined;
            const placeholder =
              layout === "split" || captureInstruction
                ? typeof s?.imagePlaceholder === "string" && s.imagePlaceholder.trim()
                  ? s.imagePlaceholder.trim()
                  : !slideImg
                    ? "Visual placeholder: Click to upload a diagram or screenshot"
                    : undefined
                : undefined;
            const validUiMockup: SlideUiMockup | undefined =
              s?.uiMockup &&
              typeof s.uiMockup === "object" &&
              (SLIDE_UI_MOCKUP_ARCHETYPES as readonly string[]).includes(String(s.uiMockup.archetype))
                ? {
                    archetype: String(s.uiMockup.archetype) as SlideUiMockupArchetype,
                    appTitle: String(s.uiMockup.appTitle ?? "Workspace").slice(0, 48),
                    spotlightLabel: s.uiMockup.spotlightLabel ? String(s.uiMockup.spotlightLabel).slice(0, 32) : undefined,
                    items: Array.isArray(s.uiMockup.items)
                      ? s.uiMockup.items.slice(0, 5).map((it: any) => ({
                          label: String(it?.label ?? "").slice(0, 40),
                          value: it?.value !== undefined ? String(it.value).slice(0, 64) : undefined,
                          hint: it?.hint ? String(it.hint).slice(0, 64) : undefined,
                          badge: it?.badge ? String(it.badge).slice(0, 20) : undefined,
                          enabled: typeof it?.enabled === "boolean" ? it.enabled : undefined,
                          highlight: typeof it?.highlight === "boolean" ? it.highlight : undefined
                        }))
                      : []
                  }
                : undefined;

            const validBlocks: SlideBlock[] | undefined =
              Array.isArray(s?.blocks) && s.blocks.length > 0 && layout !== "cover" && layout !== "index" && layout !== "chapter" && layout !== "cta"
                ? s.blocks.slice(0, 2).map((b: any, bIdx: number) => {
                    const bType: SlideBlockType = (SLIDE_BLOCK_TYPES as readonly string[]).includes(String(b?.type))
                      ? (String(b.type) as SlideBlockType)
                      : bIdx === 0
                        ? "prose"
                        : "ui";
                    const bSurface: "dark" | "light" = b?.surface === "light" ? "light" : "dark";
                    const bMockup: SlideUiMockup | undefined =
                      b?.uiMockup &&
                      typeof b.uiMockup === "object" &&
                      (SLIDE_UI_MOCKUP_ARCHETYPES as readonly string[]).includes(String(b.uiMockup.archetype))
                        ? {
                            archetype: String(b.uiMockup.archetype) as SlideUiMockupArchetype,
                            appTitle: String(b.uiMockup.appTitle ?? "Workspace").slice(0, 48),
                            spotlightLabel: b.uiMockup.spotlightLabel ? String(b.uiMockup.spotlightLabel).slice(0, 32) : undefined,
                            items: Array.isArray(b.uiMockup.items)
                              ? b.uiMockup.items.slice(0, 5).map((it: any) => ({
                                  label: String(it?.label ?? "").slice(0, 40),
                                  value: it?.value !== undefined ? String(it.value).slice(0, 64) : undefined,
                                  hint: it?.hint ? String(it.hint).slice(0, 64) : undefined,
                                  badge: it?.badge ? String(it.badge).slice(0, 20) : undefined,
                                  enabled: typeof it?.enabled === "boolean" ? it.enabled : undefined,
                                  highlight: typeof it?.highlight === "boolean" ? it.highlight : undefined
                                }))
                              : []
                          }
                        : undefined;
                    return {
                      type: bType,
                      surface: bSurface,
                      ...(b?.title ? { title: String(b.title) } : {}),
                      ...(b?.body ? { body: String(b.body) } : {}),
                      ...(Array.isArray(b?.bullets) ? { bullets: b.bullets.map(String) } : {}),
                      ...(b?.callout ? { callout: String(b.callout) } : {}),
                      ...(bMockup && bMockup.items.length > 0 ? { uiMockup: bMockup } : {})
                    };
                  })
                : undefined;
            const validBlockMode: "1-block" | "2-blocks" | undefined = validBlocks
              ? s?.blockMode === "1-block" || validBlocks.length === 1
                ? "1-block"
                : "2-blocks"
              : undefined;

            return {
              id: `s-${idx + 1}`,
              layout,
              surfaceMode,
              ...(validBlockMode ? { blockMode: validBlockMode } : {}),
              ...(validBlocks ? { blocks: validBlocks } : {}),
              ...(leftSlot && rightSlot ? { leftSlot, rightSlot } : {}),
              eyebrow: String(s?.eyebrow ?? ""),
              title: String(s?.title ?? `Slide ${idx + 1}`),
              body: String(s?.body ?? ""),
              bullets: Array.isArray(s?.bullets) ? s.bullets.map(String) : [],
              callout: s?.callout ? String(s.callout) : undefined,
              ...(slideImg ? { image: slideImg } : {}),
              ...(placeholder ? { imagePlaceholder: placeholder } : {}),
              ...(captureInstruction ? { captureInstruction } : {}),
              ...(captureUrl ? { captureUrl } : {}),
              ...(validUiMockup && validUiMockup.items.length > 0 ? { uiMockup: validUiMockup } : {})
            };
          })
        : [];

      // Enforce pedagogical slide count range (28-34 for courses, 12-15 for guides)
      if (slides.length > maxSlideCount) {
        const first = slides[0];
        const last = slides[slides.length - 1];
        const middle = slides.slice(1, maxSlideCount - 1);
        slides = [first, ...middle, last];
      } else if (slides.length > 0 && slides.length < minSlideCount) {
        const last = slides[slides.length - 1];
        const base = slides.slice(0, -1);
        const padLayouts: SlideLayout[] = ["bullets", "split", "grid"];
        let padStep = 0;
        while (base.length + 1 < minSlideCount) {
          padStep++;
          const l = padLayouts[padStep % padLayouts.length];
          base.push({
            id: `s-pad-${padStep}`,
            layout: l,
            surfaceMode: pickDefaultSurfaceMode(l, base.length, targetSlideCount),
            eyebrow: "EXECUTION FRAMEWORK",
            title: `Action Step ${base.length}: Key Implementation Notes`,
            body: "Apply this checkpoint to keep quality consistent and production moving smoothly.",
            bullets: [
              "Define clear inputs and reference assets before starting.",
              "Review outputs against brand standards and target metrics.",
              "Document repeatable prompts or templates for the team."
            ],
            ...(l === "split"
              ? { imagePlaceholder: "Visual placeholder: Workflow example or reference screenshot" }
              : {})
          });
        }
        slides = [...base, last];
      }
      slides = slides.map((s, idx) => ({
        ...s,
        id: `s-${idx + 1}`,
        layout: idx === 0 ? "cover" : idx === slides.length - 1 ? "cta" : s.layout
      }));

      const status: AcademyStatus =
        body?.status === "published" || body?.status === "scheduled" ? body.status : "draft";

      const funnelObj =
        kind === "course" && generated?.landingData?.funnel && typeof generated.landingData.funnel === "object"
          ? { ...generated.landingData.funnel }
          : existingItem?.landingData?.funnel
            ? { ...existingItem.landingData.funnel }
            : undefined;

      if (funnelObj && scrapedImageUrls.length > 0) {
        if (funnelObj.visualComparison && !funnelObj.visualComparison.afterImage) {
          funnelObj.visualComparison.afterImage = scrapedImageUrls[0];
        }
        if (funnelObj.systemShowcase && !funnelObj.systemShowcase.image) {
          funnelObj.systemShowcase.image = scrapedImageUrls[1 % scrapedImageUrls.length];
        }
        if (funnelObj.outcomes && !funnelObj.outcomes.image) {
          funnelObj.outcomes.image = scrapedImageUrls[2 % scrapedImageUrls.length];
        }
      }

      if (slides.length > 0 && slides[0].layout === "cover") {
        slides[0].surfaceMode = "dark";
      }

      // Guarantee dark / light / split surface variety if the model defaulted to all-dark
      const nonDarkCount = slides.filter(
        (s, idx) => idx > 0 && s.surfaceMode && s.surfaceMode !== "dark"
      ).length;
      if (slides.length > 3 && nonDarkCount < Math.floor(slides.length * 0.25)) {
        slides = slides.map((s, idx) => ({
          ...s,
          surfaceMode: pickDefaultSurfaceMode(s.layout, idx, slides.length)
        }));
      }

      const defaultCover =
        kind === "course" ? "/images/why-us/our-technology.jpg" : "/images/why-us/ai-excellence.jpg";
      const nextCoverImage =
        scrapedImageUrls[0] ||
        (existingItem?.coverImage && !existingItem.coverImage.startsWith("/images/why-us/")
          ? existingItem.coverImage
          : defaultCover);

      const nextTitle = String(generated?.title || existingItem?.title || (kind === "course" ? "Generated Course" : "Generated Guide"));
      const nextSubtitle = String(generated?.subtitle ?? existingItem?.subtitle ?? "");
      const nextDescription = String(generated?.description ?? existingItem?.description ?? "");
      const nextCategory = String(generated?.category ?? existingItem?.category ?? "AI Workflows");

      // Automatically generate Spanish slide deck alongside English for courses
      let esTranslation: Awaited<ReturnType<typeof translateCourseToSpanish>> = null;
      if (kind === "course" && slides.length > 0) {
        emit("progress", { percent: 82, label: "Generating Spanish slide deck (EN + ES)..." });
        esTranslation = await translateCourseToSpanish({
          title: nextTitle,
          subtitle: nextSubtitle,
          description: nextDescription,
          category: nextCategory,
          slides
        });
      }

      const nextLandingData: any = {
        heroBadge: String(generated?.landingData?.heroBadge || (kind === "course" ? "Pro Course" : "Free Guide")),
        readTime: String(generated?.landingData?.readTime || `${slides.length} ${slides.length === 1 ? "slide" : "slides"}`),
        audience: String(generated?.landingData?.audience || ""),
        takeaways: Array.isArray(generated?.landingData?.takeaways)
          ? generated.landingData.takeaways.map(String)
          : [],
        faq: Array.isArray(generated?.landingData?.faq)
          ? generated.landingData.faq.map((f: any) => ({ q: String(f?.q ?? ""), a: String(f?.a ?? "") }))
          : [],
        funnelVisibility: defaultFunnelVisibility(existingItem?.landingData?.funnelVisibility),
        funnel: funnelObj,
        ...(esTranslation ? esTranslation : {})
      };

      let item: AcademyItem | null = null;
      let mode: "created" | "updated" = "created";

      if (existingItem) {
        mode = "updated";
        const patchPayload = {
          kind,
          title: String(generated?.title || existingItem.title),
          subtitle: String(generated?.subtitle || existingItem.subtitle),
          description: String(generated?.description || existingItem.description),
          category: String(generated?.category || existingItem.category),
          coverImage: nextCoverImage,
          status,
          publishAt: status === "scheduled" && body?.publishAt ? String(body.publishAt) : existingItem.publishAt,
          priceLabel: kind === "course" ? String(body?.priceLabel || existingItem.priceLabel || "$49") : "Free",
          stripeCheckoutUrl:
            kind === "course" ? String(body?.stripeCheckoutUrl ?? existingItem.stripeCheckoutUrl ?? "") : "",
          shopifyVariantId:
            kind === "course" ? String(body?.shopifyVariantId ?? existingItem.shopifyVariantId ?? "") : "",
          toolName: kind === "course" ? String(body?.toolName ?? existingItem.toolName ?? "") : "",
          toolType: kind === "course" ? String(body?.toolType ?? existingItem.toolType ?? "") : "",
          toolUrl: kind === "course" ? String(body?.toolUrl ?? existingItem.toolUrl ?? "") : "",
          landingData: nextLandingData,
          slides: slides.length > 0 ? slides : existingItem.slides
        };
        if (body?.skipSave) {
          item = { ...existingItem, ...patchPayload };
        } else {
          item = await updateAcademyItem(existingItem.id, patchPayload);
        }
      }

      if (!item) {
        mode = "created";
        item = await createAcademyItem({
          kind,
          title: String(generated?.title || (kind === "course" ? "Generated Course" : "Generated Guide")),
          subtitle: String(generated?.subtitle ?? ""),
          description: String(generated?.description ?? ""),
          category: String(generated?.category ?? "AI Workflows"),
          coverImage: nextCoverImage,
          status,
          publishAt: status === "scheduled" && body?.publishAt ? String(body.publishAt) : null,
          priceLabel: kind === "course" ? String(body?.priceLabel || "$49") : "Free",
          stripeCheckoutUrl: kind === "course" ? String(body?.stripeCheckoutUrl || "") : "",
          shopifyVariantId: kind === "course" ? String(body?.shopifyVariantId || "") : "",
          accessMode: kind === "course" ? "stripe_webhook" : "open",
          toolName: kind === "course" ? String(body?.toolName || "") : "",
          toolType: kind === "course" ? String(body?.toolType || "") : "",
          toolUrl: kind === "course" ? String(body?.toolUrl || "") : "",
          landingData: nextLandingData,
          slides
        });
      }

      emit("done", { percent: 100, item, mode });
      return { item, mode };
    };

    if (wantStream) {
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          const emit = (event: string, data: any) => {
            controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
          };
          try {
            await runSynthesis(emit);
          } catch (err: any) {
            emit("error", { error: err?.message || "AI generation failed" });
          } finally {
            controller.close();
          }
        }
      });

      return new Response(stream, {
        status: 200,
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform"
        }
      });
    }

    const result = await runSynthesis(() => {});
    return new Response(JSON.stringify(result), {
      status: result.mode === "updated" ? 200 : 201,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || "AI generation failed" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

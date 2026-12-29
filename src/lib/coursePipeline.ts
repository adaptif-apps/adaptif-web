import { generateStructuredJson } from "./aiJsonClient";
import type { AcademyKind, AcademySlide } from "./academyDb";

export interface KnowledgeDossier {
  topic: string;
  targetAudience: string;
  toolsAndVersions: string[];
  coreFacts: string[];
  verbatimPromptsOrCommands: string[];
  commonMistakesAndFixes: Array<{ mistake: string; fix: string }>;
  metricsOrBenchmarks: string[];
  concreteExamples: string[];
}

export interface CourseModuleSpec {
  moduleNumber: number;
  title: string;
  outcome: string;
  artifactType: "prompt-recipe" | "checklist" | "troubleshooting" | "case-study" | "comparison";
  targetSlides: number;
}

export interface CourseOutline {
  courseTitle: string;
  promise: string;
  deliverables: string[];
  modules: CourseModuleSpec[];
}

export interface SlideQualityIssue {
  slideIndex: number;
  title: string;
  issues: string[];
}

export interface SlideQualityReport {
  score: number;
  passed: boolean;
  flaggedSlides: SlideQualityIssue[];
  clicheHits: number;
  duplicateHits: number;
  hasConcreteArtifact: boolean;
}

export const BANNED_AI_CLICHES = [
  "unlock",
  "game-changer",
  "game changer",
  "revolutionize",
  "revolutionizing",
  "elevate",
  "seamless",
  "seamlessly",
  "delve",
  "in today's fast-paced",
  "take it to the next level",
  "unleash",
  "supercharge",
  "paradigm shift",
  "cutting-edge",
  "holistic",
  "synergy",
  "empower",
  "ever-evolving landscape",
  "master the art of",
  "harness the power",
  "transform your",
  "desbloquea",
  "revoluciona",
  "lleva al siguiente nivel",
  "sin fisuras",
  "en el vertiginoso mundo",
  "empodera",
  "cambio de paradigma",
  "potencia tu",
  "domina el arte de",
];

export const ANTI_SLOP_RULES = [
  "VOICE & ANTI-SLOP (STRICT):",
  `- NEVER use these AI clichés: ${BANNED_AI_CLICHES.slice(0, 18).join(", ")}.`,
  "- Write like a senior creative director / operator teaching a paid workshop to peers, NOT a marketer or textbook.",
  "- Never use em-dashes. Use periods, colons, commas, or parentheses.",
  "- Every slide must earn a $45-$100 price tag: specific tool names, exact parameters/ratios/settings, concrete examples, and clear failure-mode fixes ('If X happens, change Y to Z').",
  "- Separate teaching from selling: course slides deliver zero hype and 100% actionable execution.",
].join("\n");

export async function extractKnowledgeDossier(
  rawContext: string,
  kind: AcademyKind
): Promise<KnowledgeDossier> {
  const sys = `You are a senior curriculum researcher extracting high-signal facts from raw creator inputs (PDFs, transcripts, notes, links).
Return ONLY valid JSON:
{
  "topic": "Specific narrow topic",
  "targetAudience": "Exact operator/role who buys this",
  "toolsAndVersions": ["Tool + version or setting mentioned"],
  "coreFacts": ["6 to 12 concrete, non-generic technical or strategic facts"],
  "verbatimPromptsOrCommands": ["Exact prompts, formulas, templates, or commands found or implied"],
  "commonMistakesAndFixes": [{"mistake": "Specific failure", "fix": "Exact correction"}],
  "metricsOrBenchmarks": ["Numbers, timings, cost deltas, ratios, or quality thresholds"],
  "concreteExamples": ["Specific before/after scenarios or real deliverables"]
}
Never use em-dashes. Never invent fluff.`;

  const user = `Format: ${kind === "course" ? "Paid Course ($45-$100)" : "Free Tactical Guide"}\n\nRAW SOURCE CONTEXT:\n${rawContext.slice(0, 24000)}`;
  const raw = await generateStructuredJson(sys, user);

  return {
    topic: String(raw?.topic || "").trim(),
    targetAudience: String(raw?.targetAudience || "").trim(),
    toolsAndVersions: Array.isArray(raw?.toolsAndVersions) ? raw.toolsAndVersions.map(String).slice(0, 12) : [],
    coreFacts: Array.isArray(raw?.coreFacts) ? raw.coreFacts.map(String).slice(0, 15) : [],
    verbatimPromptsOrCommands: Array.isArray(raw?.verbatimPromptsOrCommands)
      ? raw.verbatimPromptsOrCommands.map(String).slice(0, 12)
      : [],
    commonMistakesAndFixes: Array.isArray(raw?.commonMistakesAndFixes)
      ? raw.commonMistakesAndFixes.slice(0, 8).map((m: any) => ({
          mistake: String(m?.mistake || "").trim(),
          fix: String(m?.fix || "").trim(),
        }))
      : [],
    metricsOrBenchmarks: Array.isArray(raw?.metricsOrBenchmarks)
      ? raw.metricsOrBenchmarks.map(String).slice(0, 10)
      : [],
    concreteExamples: Array.isArray(raw?.concreteExamples)
      ? raw.concreteExamples.map(String).slice(0, 10)
      : [],
  };
}

export async function planCourseOutline(
  dossier: KnowledgeDossier,
  titleHint: string,
  kind: AcademyKind
): Promise<CourseOutline> {
  const moduleCount = kind === "course" ? "5 to 6" : "3";
  const sys = `You are a curriculum architect designing a ${kind === "course" ? "$45-$100 paid operational course" : "high-utility lead-magnet guide"}.
${ANTI_SLOP_RULES}

Plan ${moduleCount} sequential, hands-on modules where every module produces a tangible artifact (no filler intro modules).
Return ONLY valid JSON:
{
  "courseTitle": "Sharp commercial title (max 68 chars)",
  "promise": "Concrete 1-sentence transformation with measurable outcome",
  "deliverables": ["4-5 concrete usable assets included"],
  "modules": [
    {
      "moduleNumber": 1,
      "title": "Action-oriented module title",
      "outcome": "What the buyer can execute right after this module",
      "artifactType": "prompt-recipe | checklist | troubleshooting | case-study | comparison",
      "targetSlides": ${kind === "course" ? 4 : 3}
    }
  ]
}`;

  const raw = await generateStructuredJson(
    sys,
    `Title Hint: ${titleHint}\n\nKNOWLEDGE DOSSIER:\n${JSON.stringify(dossier, null, 2)}`
  );

  const validArtifacts = ["prompt-recipe", "checklist", "troubleshooting", "case-study", "comparison"] as const;
  const modules: CourseModuleSpec[] = Array.isArray(raw?.modules)
    ? raw.modules.slice(0, 6).map((m: any, i: number) => ({
        moduleNumber: i + 1,
        title: String(m?.title || `Module ${i + 1}`).trim(),
        outcome: String(m?.outcome || "").trim(),
        artifactType: validArtifacts.includes(m?.artifactType) ? m.artifactType : "prompt-recipe",
        targetSlides: Math.min(5, Math.max(3, Number(m?.targetSlides) || 4)),
      }))
    : [];

  return {
    courseTitle: String(raw?.courseTitle || titleHint).trim(),
    promise: String(raw?.promise || "").trim(),
    deliverables: Array.isArray(raw?.deliverables) ? raw.deliverables.map(String).slice(0, 6) : [],
    modules,
  };
}

export async function draftModuleSlides(
  dossier: KnowledgeDossier,
  outline: CourseOutline,
  moduleSpec: CourseModuleSpec,
  outputLanguage: "en" | "es" = "en",
  previousSummaries: string[] = []
): Promise<any[]> {
  const langRule =
    outputLanguage === "es"
      ? "Write in natural, crisp Spanish (keep technical tool names and prompt syntax in English where natural)."
      : "Write in sharp, direct American English (en-US).";
  const dedupeRule =
    previousSummaries.length > 0
      ? `\nALREADY COVERED (DO NOT repeat these metaphors, hooks, opening sentences, or headline angles):\n- ${previousSummaries.join("\n- ")}`
      : "";

  const sys = `You are drafting Module ${moduleSpec.moduleNumber} ("${moduleSpec.title}") of the paid course "${outline.courseTitle}".
${ANTI_SLOP_RULES}${dedupeRule}
LANGUAGE: ${langRule}

Required depth for this module:
- Draft EXACTLY ${moduleSpec.targetSlides} high-signal slides (no filler).
- Include at least ONE copy-pasteable prompt/formula/command block using {{variable}} placeholders OR an exact step-by-step recipe.
- Include at least ONE concrete troubleshooting note ('If X breaks, change Y to Z').
- Vary layout and surfaceMode ("dark", "light", "split-light-dark", "split-dark-light") for visual rhythm.
- Keep copy tight enough to fit cleanly on 16:9 slides.

Return ONLY valid JSON:
{
  "slides": [
    {
      "layout": "chapter | split | bullets | prompt-recipe | comparison | checklist | timeline | grid | stat-hero",
      "surfaceMode": "dark | light | split-light-dark | split-dark-light",
      "eyebrow": "MODULE ${String(moduleSpec.moduleNumber).padStart(2, "0")}",
      "title": "Sharp headline",
      "body": "1-2 dense, practical sentences",
      "bullets": ["3-4 specific, actionable points with real values or steps"],
      "callout": "Concrete troubleshooting tip or QA criterion"
    }
  ]
}`;

  const raw = await generateStructuredJson(
    sys,
    `MODULE SPEC:\n${JSON.stringify(moduleSpec, null, 2)}\n\nCOURSE PROMISE: ${outline.promise}\n\nDOSSIER:\n${JSON.stringify(dossier, null, 2)}`
  );

  return Array.isArray(raw?.slides) ? raw.slides : [];
}

/**
 * Deterministic instant quality audit for generated slides.
 * Flags AI clichés, missing concrete detail, or thin slides before delivery.
 */
export function auditSlideQuality(slides: AcademySlide[]): SlideQualityReport {
  if (!Array.isArray(slides) || slides.length === 0) {
    return { score: 0, passed: false, flaggedSlides: [], clicheHits: 0, duplicateHits: 0, hasConcreteArtifact: false };
  }

  let clicheHits = 0;
  let duplicateHits = 0;
  let hasConcreteArtifact = false;
  const seenOpeners = new Map<string, number>();
  const flaggedSlides: SlideQualityIssue[] = [];

  slides.forEach((slide, idx) => {
    const bodyText = String(slide.body || "").trim();
    const text = [
      slide.title || "",
      bodyText,
      slide.callout || "",
      ...(Array.isArray(slide.bullets) ? slide.bullets : []),
    ]
      .join(" ")
      .toLowerCase();

    if (/\{\{[^}]+\}\}|`[^`]+`|\bmistake:\b|\bfix:\b|\bprompt:\b|\bformula:\b|\bif .+ change .+/i.test(text)) {
      hasConcreteArtifact = true;
    }

    const issues: string[] = [];
    const foundCliches = BANNED_AI_CLICHES.filter((c) => text.includes(c));
    if (foundCliches.length > 0) {
      clicheHits += foundCliches.length;
      issues.push(`AI cliché detected: ${foundCliches.slice(0, 3).join(", ")}`);
    }

    // Detect repeated opening phrases across slides (first 6 words of body)
    const opener = bodyText
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, "")
      .split(/\s+/)
      .slice(0, 6)
      .join(" ");
    if (opener.length >= 20) {
      const prevIdx = seenOpeners.get(opener);
      if (prevIdx !== undefined) {
        duplicateHits += 1;
        issues.push(`Repeated opening phrase (same as slide ${prevIdx + 1}).`);
      } else {
        seenOpeners.set(opener, idx);
      }
    }

    const isStructural = slide.layout === "cover" || slide.layout === "cta" || slide.layout === "chapter";
    if (!isStructural && text.trim().length < 95) {
      issues.push("Slide feels thin; add concrete steps, parameters, or an example.");
    }

    if (issues.length > 0) {
      flaggedSlides.push({
        slideIndex: idx,
        title: String(slide.title || `Slide ${idx + 1}`),
        issues,
      });
    }
  });

  const artifactPenalty = hasConcreteArtifact ? 0 : 12;
  const penalty = clicheHits * 6 + duplicateHits * 8 + flaggedSlides.length * 3 + artifactPenalty;
  const score = Math.max(0, Math.min(100, 100 - penalty));
  return {
    score,
    passed: score >= 78 && clicheHits <= 1 && duplicateHits === 0,
    flaggedSlides,
    clicheHits,
    duplicateHits,
    hasConcreteArtifact,
  };
}

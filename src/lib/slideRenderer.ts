import type {
  AcademySlide,
  SlideBlock,
  SlideBlockType,
  SlideLayout,
  SlideSlotType,
  SlideSurfaceMode,
  SlideThreeOverride,
  SlideUiMockupArchetype
} from "./academyDb";
import { renderUiMockupHtml, synthesizeUiMockupFromSlide } from "./uiMockupRenderer";
import {
  renderAnnotatedWireframeSlide,
  renderPrincipleCardSlide,
  renderThumbZoneSlide,
} from "./slideUxComponents";
import {
  renderHookMatrixSlide,
  renderKillScaleTableSlide,
} from "./slideMarketingComponents";
import {
  renderBeforeAfterDeltaSlide,
  renderMetricDeltaSlide,
  renderScoreMeterSlide,
  renderTimelineStripSlide,
} from "./slideInfographicWidgets";
import { renderMessagingPillarsSlide } from "./slideStrategyComponents";
import { renderBranchNodeGraphSlide, renderVideoBranchNodeGraphSlide } from "./slideBranchNodeGraph";
import { renderMediaLeftSlide, renderMediaRightSlide } from "./slideMediaSplit";
import { renderMotionTitleBlockSlide } from "./motionAtoms";
import {
  renderAiModelSelectorSlide,
  renderAspectRatioGuideSlide,
  renderImageNodeGraphSlide,
  renderImageProgressSlide,
  renderVideoNodeGraphSlide,
} from "./slideImageGenComponents";
import {
  renderNodeFlowSlide,
  renderRetryMatrixSlide,
} from "./slideAutomationComponents";
import {
  renderCutPacingGuideSlide,
  renderStoryboardTimelineSlide,
} from "./slideVideoComponents";

export const SLIDE_BLOCK_OPTIONS: { value: SlideBlockType; label: string }[] = [
  { value: "prose", label: "Prose" },
  { value: "hairline-list", label: "List" },
  { value: "kpi", label: "KPI Hero" },
  { value: "checklist", label: "Checklist" },
  { value: "prompt-box", label: "Prompt" },
  { value: "ui", label: "UI Graphic" },
  { value: "image", label: "Image" },
  { value: "chart", label: "Chart" },
  { value: "funnel", label: "Funnel" },
  { value: "radar", label: "Radar" },
  { value: "venn", label: "Venn" }
];

export function deriveSlideBlocks(slide: AcademySlide): { mode: "1-block" | "2-blocks"; blocks: SlideBlock[] } {
  const modeFromSurface = slide.surfaceMode || "dark";
  const defaultLeftSurface: "dark" | "light" =
    modeFromSurface === "light" || modeFromSurface === "split-light-dark" ? "light" : "dark";
  const defaultRightSurface: "dark" | "light" =
    modeFromSurface === "light" || modeFromSurface === "split-dark-light" ? "light" : "dark";

  if (Array.isArray(slide.blocks) && slide.blocks.length > 0) {
    const mode: "1-block" | "2-blocks" =
      slide.blockMode === "2-blocks" || (slide.blockMode !== "1-block" && slide.blocks.length >= 2)
        ? "2-blocks"
        : "1-block";
    const b0: SlideBlock = {
      surface: defaultLeftSurface,
      title: slide.title,
      body: slide.body,
      bullets: slide.bullets,
      callout: slide.callout,
      ...slide.blocks[0]
    };
    if (mode === "1-block") return { mode, blocks: [b0] };
    const b1: SlideBlock = slide.blocks[1]
      ? { surface: defaultRightSurface, ...slide.blocks[1] }
      : {
          type: slide.image ? "image" : "ui",
          surface: defaultRightSurface,
          image: slide.image,
          imagePlaceholder: slide.imagePlaceholder,
          uiMockup: slide.uiMockup
        };
    return { mode, blocks: [b0, b1] };
  }

  if (slide.leftSlot && slide.rightSlot) {
    return {
      mode: "2-blocks",
      blocks: [
        {
          type: slide.leftSlot,
          surface: defaultLeftSurface,
          title: slide.title,
          body: slide.body,
          bullets: slide.bullets,
          callout: slide.callout
        },
        {
          type: slide.rightSlot === "image" && !slide.image ? "ui" : slide.rightSlot,
          surface: defaultRightSurface,
          bullets: slide.bullets,
          image: slide.image,
          imagePlaceholder: slide.imagePlaceholder,
          uiMockup: slide.uiMockup
        }
      ]
    };
  }

  if (slide.layout === "split" || slide.image || slide.imagePlaceholder || slide.uiMockup) {
    return {
      mode: "2-blocks",
      blocks: [
        {
          type: "prose",
          surface: defaultLeftSurface,
          title: slide.title,
          body: slide.body,
          bullets: slide.bullets,
          callout: slide.callout
        },
        {
          type: slide.image ? "image" : slide.uiMockup || slide.imagePlaceholder ? "ui" : "hairline-list",
          surface: defaultRightSurface,
          bullets: slide.bullets,
          image: slide.image,
          imagePlaceholder: slide.imagePlaceholder,
          uiMockup: slide.uiMockup
        }
      ]
    };
  }

  const singleType: SlideBlockType =
    slide.layout === "chart" || slide.layout === "funnel" || slide.layout === "radar" || slide.layout === "venn" || slide.layout === "checklist"
      ? slide.layout
      : slide.layout === "stat-hero"
        ? "kpi"
        : slide.layout === "prompt-recipe"
          ? "prompt-box"
          : "prose";

  return {
    mode: "1-block",
    blocks: [
      {
        type: singleType,
        surface: defaultLeftSurface,
        title: slide.title,
        body: slide.body,
        bullets: slide.bullets,
        callout: slide.callout
      }
    ]
  };
}

export const SLIDE_UI_MOCKUP_OPTIONS: { value: SlideUiMockupArchetype | "auto"; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "terminal-cli", label: "Terminal CLI" },
  { value: "flow-canvas", label: "Flow Canvas" },
  { value: "agent-trace", label: "Agent Trace" },
  { value: "code-artifact", label: "Code Artifact" },
  { value: "settings-panel", label: "Settings Panel" },
  { value: "chat-workspace", label: "Chat Workspace" },
  { value: "node-workflow", label: "Node Workflow" },
  { value: "prompt-workbench", label: "Prompt Workbench" },
  { value: "table-dashboard", label: "Table Dashboard" },
  { value: "creative-spaces", label: "Creative Spaces" },
  { value: "video-storyboard", label: "Video Storyboard" }
];

export const SLIDE_THREE_BG_OPTIONS: { value: SlideThreeOverride; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "flow", label: "Silk Waves" },
  { value: "velocity", label: "Aurora Caustics" },
  { value: "structure", label: "Contour Rings" },
  { value: "discovery", label: "Orbital Nebula" },
  { value: "none", label: "Static" }
];

export const SLIDE_SURFACE_MODE_OPTIONS: { value: SlideSurfaceMode; label: string; shortLabel: string }[] = [
  { value: "dark", label: "Dark", shortLabel: "Dark" },
  { value: "light", label: "Light", shortLabel: "Light" },
  { value: "split-light-dark", label: "Split Light / Dark", shortLabel: "L / D" },
  { value: "split-dark-light", label: "Split Dark / Light", shortLabel: "D / L" }
];

export const SLIDE_SLOT_OPTIONS: { value: SlideSlotType; label: string }[] = [
  { value: "prose", label: "Prose" },
  { value: "hairline-list", label: "List" },
  { value: "kpi", label: "KPI" },
  { value: "venn", label: "Venn" },
  { value: "prompt-box", label: "Prompt" },
  { value: "checklist", label: "Checklist" },
  { value: "image", label: "Image" },
  { value: "chart", label: "Chart" },
  { value: "funnel", label: "Funnel" },
  { value: "radar", label: "Radar" },
  { value: "annotated-wireframe", label: "Annotated Wireframe" },
  { value: "thumb-zone-map", label: "Thumb Zone Map" },
  { value: "principle-card", label: "Principle Card" },
  { value: "hook-matrix", label: "Hook Matrix (3x4)" },
  { value: "kill-scale-table", label: "Kill / Scale Table" },
  { value: "node-flow-diagram", label: "Node Flow Diagram" },
  { value: "retry-matrix", label: "Error / Retry Matrix" },
  { value: "storyboard-timeline", label: "Storyboard Timeline" },
  { value: "cut-pacing-guide", label: "Cut Pacing Guide" },
  { value: "metric-delta-card", label: "Metric + Delta Card" },
  { value: "before-after-delta", label: "Before / After Delta" },
  { value: "messaging-pillars", label: "Messaging Pillars Stack" },
  { value: "timeline-strip", label: "Process Timeline" },
  { value: "score-meter", label: "Score Meter" },
  { value: "image-node-graph", label: "Image Node Graph" },
  { value: "branch-node-graph", label: "Branching Node Graph (1-2-4)" },
  { value: "video-node-graph", label: "Video Node Graph" },
  { value: "video-branch-graph", label: "Video Branching Graph (1-2-4)" },
  { value: "media-right", label: "Content Left + Full-Bleed Image Right" },
  { value: "media-left", label: "Full-Bleed Image Left + Content Right" },
  { value: "render-progress-preview", label: "Live Render Preview" },
  { value: "ai-model-selector", label: "AI Model Selector" },
  { value: "aspect-ratio-guide", label: "Aspect Ratio Guide" },
  { value: "motion-title-block", label: "Motion Title + Desc" }
];

export const SLIDE_LAYOUT_OPTIONS: { value: SlideLayout; label: string }[] = [
  { value: "cover", label: "Cover" },
  { value: "split", label: "Split" },
  { value: "bullets", label: "Bullets" },
  { value: "grid", label: "Grid" },
  { value: "quote", label: "Quote" },
  { value: "cta", label: "CTA" },
  { value: "timeline", label: "Timeline" },
  { value: "comparison", label: "Comparison" },
  { value: "prompt-recipe", label: "Prompt Recipe" },
  { value: "stat-hero", label: "Stat Hero" },
  { value: "checklist", label: "Checklist" },
  { value: "diagram", label: "Diagram" },
  { value: "venn", label: "Venn" },
  { value: "chapter", label: "Chapter" },
  { value: "pillars", label: "Pillars" },
  { value: "spread", label: "Spread" },
  { value: "index", label: "Dynamic Index" },
  { value: "chart", label: "SVG Chart" },
  { value: "funnel", label: "Funnel" },
  { value: "radar", label: "Radar" },
  { value: "annotated-wireframe", label: "Annotated Wireframe" },
  { value: "thumb-zone-map", label: "Thumb Zone Map" },
  { value: "principle-card", label: "Principle Card" },
  { value: "hook-matrix", label: "Hook Matrix (3x4)" },
  { value: "kill-scale-table", label: "Kill / Scale Table" },
  { value: "node-flow-diagram", label: "Node Flow Diagram" },
  { value: "retry-matrix", label: "Error / Retry Matrix" },
  { value: "storyboard-timeline", label: "Storyboard Timeline" },
  { value: "cut-pacing-guide", label: "Cut Pacing Guide" },
  { value: "metric-delta-card", label: "Metric + Delta Card" },
  { value: "before-after-delta", label: "Before / After Delta" },
  { value: "messaging-pillars", label: "Messaging Pillars Stack" },
  { value: "timeline-strip", label: "Process Timeline" },
  { value: "score-meter", label: "Score Meter" },
  { value: "image-node-graph", label: "Image Node Graph" },
  { value: "branch-node-graph", label: "Branching Node Graph (1-2-4)" },
  { value: "video-node-graph", label: "Video Node Graph" },
  { value: "video-branch-graph", label: "Video Branching Graph (1-2-4)" },
  { value: "media-right", label: "Content Left + Full-Bleed Image Right" },
  { value: "media-left", label: "Full-Bleed Image Left + Content Right" },
  { value: "render-progress-preview", label: "Live Render Preview" },
  { value: "ai-model-selector", label: "AI Model Selector" },
  { value: "aspect-ratio-guide", label: "Aspect Ratio Guide" },
  { value: "motion-title-block", label: "Motion Title + Desc" }
];

export function getSlideLayoutLabel(layout: string): string {
  return SLIDE_LAYOUT_OPTIONS.find((o) => o.value === layout)?.label || "Bullets";
}

export type SlideThreePresetName = "velocity" | "discovery" | "structure" | "flow" | "chapter";
export type SlideSafeZone = "center" | "left";

export interface SlideVisualMood {
  preset: SlideThreePresetName | null;
  speed: number;
  intensity: number;
  safeZone: SlideSafeZone;
  wordCount: number;
}

const THREE_PRESET_BY_LAYOUT: Record<string, SlideThreePresetName> = {
  cover: "velocity",
  cta: "velocity",
  "stat-hero": "velocity",
  chapter: "chapter",
  quote: "discovery",
  index: "discovery",
  spread: "discovery",
  diagram: "flow",
  venn: "structure",
  comparison: "structure",
  pillars: "structure",
  grid: "structure",
  timeline: "flow",
  split: "flow",
  bullets: "flow",
  chart: "flow",
  funnel: "flow",
  radar: "flow",
  "annotated-wireframe": "structure",
  "thumb-zone-map": "flow",
  "principle-card": "discovery",
  "hook-matrix": "structure",
  "kill-scale-table": "flow",
  "node-flow-diagram": "flow",
  "retry-matrix": "structure",
  "storyboard-timeline": "flow",
  "cut-pacing-guide": "flow"
};

// Only chapter cover slides (and explicit user overrides) animate with Three.js shaders
const ANIMATED_BG_LAYOUTS = new Set<string>(["chapter"]);

const SEMANTIC_VELOCITY_RE =
  /\b(scale|launch|growth|velocity|fast|speed|viral|10x|conversion|convert|hook|momentum|accelerate|escala|lanzamiento|crecimiento|velocidad|rapido|impulso|conversion)\b/gi;
const SEMANTIC_DISCOVERY_RE =
  /\b(discover|insight|truth|principle|vision|future|secret|anatomy|revolution|chapter|why|clarity|mindset|descubr|secreto|anatomia|revolucion|principio|vision|futuro|enfoque|claridad)\b/gi;
const SEMANTIC_STRUCTURE_RE =
  /\b(system|architecture|stack|tool|framework|diagram|layer|node|matrix|pillar|compare|vs|consistent|sistema|arquitectura|herramienta|pilar|estructura|malla|red|consistente)\b/gi;
const SEMANTIC_FLOW_RE =
  /\b(workflow|pipeline|process|step|phase|sequence|timeline|roadmap|production|synthesis|flujo|proceso|paso|etapa|secuencia|produccion|sintesis)\b/gi;

export function analyzeSlideVisualMood(
  slide: Pick<AcademySlide, "layout" | "surfaceMode" | "threePreset" | "eyebrow" | "title" | "body" | "bullets" | "callout">
): SlideVisualMood {
  const combinedText = [
    slide.eyebrow || "",
    slide.title || "",
    slide.body || "",
    ...(slide.bullets || []),
    slide.callout || ""
  ]
    .join(" ")
    .replace(/<[^>]+>/g, " ")
    .trim();

  const wordCount = combinedText ? combinedText.split(/\s+/).length : 0;
  const safeZone: SlideSafeZone =
    slide.layout === "cover" ||
    slide.layout === "cta" ||
    slide.layout === "split" ||
    slide.layout === "bullets" ||
    slide.layout === "spread"
      ? "left"
      : "center";

  const override = slide.threePreset;
  if (override === "none") {
    return { preset: null, speed: 0, intensity: 0, safeZone, wordCount };
  }

  let preset: SlideThreePresetName | null = null;
  if (override && override !== "auto") {
    preset = override;
  } else if (ANIMATED_BG_LAYOUTS.has(slide.layout)) {
    // Keep animated Three.js shader backgrounds focused strictly on chapter cover slides
    preset = "chapter";
  }

  if (!preset) {
    return { preset: null, speed: 0, intensity: 0, safeZone, wordCount };
  }

  // Clamp speed and intensity inversely with copy density so text legibility always wins
  const densityRatio = Math.min(1, Math.max(0, (wordCount - 12) / 55));
  const speed = Number((1.05 - densityRatio * 0.45).toFixed(2));
  const intensity = Number((0.95 - densityRatio * 0.3).toFixed(2));

  return { preset, speed, intensity, safeZone, wordCount };
}

const TWO_COL_SPLIT_FRIENDLY: ReadonlySet<SlideLayout> = new Set([
  "split",
  "bullets",
  "cta",
  "venn",
  "stat-hero",
  "comparison"
]);

export function pickDefaultSurfaceMode(
  layout: SlideLayout,
  idx: number,
  total: number
): SlideSurfaceMode {
  if (idx === 0 || layout === "cover") return "dark";
  if (idx === total - 1 && layout === "cta") return "split-dark-light";
  const slot = idx % 5;
  if (slot === 1) return "light";
  if (slot === 2) return TWO_COL_SPLIT_FRIENDLY.has(layout) ? "split-light-dark" : "dark";
  if (slot === 3) return "dark";
  if (slot === 4) return TWO_COL_SPLIT_FRIENDLY.has(layout) ? "split-dark-light" : "light";
  return "dark";
}

function filterGraphicBullets(bullets: string[]): string[] {
  return bullets.filter((b) => {
    const t = String(b || "").trim();
    return t.length > 3 && !/^\d+\.?$/.test(t);
  });
}

function renderSvgChartMarkup(bullets: string[]): string {
  const fallback = [
    "Week 1 (Static): 1.4x",
    "Week 2 (UGC v1): 2.1x",
    "Week 3 (Hook Lab): 2.9x",
    "Week 4 (AI Scale): 3.4x"
  ];
  const cleanBullets = filterGraphicBullets(bullets);
  const rawItems = (cleanBullets.length > 0 ? cleanBullets : fallback).slice(0, 6);
  const parsed = rawItems.map((raw, i) => {
    const str = String(raw ?? "");
    const colonIdx = str.lastIndexOf(":");
    const pipeIdx = str.lastIndexOf("|");
    const sepIdx = colonIdx > 0 ? colonIdx : pipeIdx > 0 ? pipeIdx : -1;
    const label = sepIdx > 0 ? str.slice(0, sepIdx).trim() : str;
    const valStr = sepIdx > 0 ? str.slice(sepIdx + 1).trim() : `${(i + 1) * 20}%`;
    const numMatch = valStr.match(/([0-9]+(?:\.[0-9]+)?)/);
    const num = numMatch ? Math.max(0.1, Number(numMatch[1])) : (i + 1) * 20;
    return { label, valStr, num };
  });
  const maxVal = Math.max(...parsed.map((p) => p.num), 1);
  const rowH = 44;
  const svgH = parsed.length * rowH + 18;
  const barMaxW = 210;
  const barsSvg = parsed
    .map((p, i) => {
      const y = i * rowH + 14;
      const barW = Math.max(24, Math.round((p.num / maxVal) * barMaxW));
      const isPeak = p.num === maxVal;
      const shortLabel = p.label.length > 22 ? `${p.label.slice(0, 21)}…` : p.label;
      const shortVal = p.valStr.length > 18 ? `${p.valStr.slice(0, 17)}…` : p.valStr;
      return `<g class="chart-row" style="--ci:${i};"><text x="0" y="${y + 13}" class="chart-label">${esc(shortLabel)}</text><rect x="156" y="${y + 1}" width="${barMaxW}" height="16" rx="4" class="chart-track"/><rect x="156" y="${y + 1}" width="${barW}" height="16" rx="4" class="chart-bar-rect${isPeak ? " is-peak" : ""}"/><text x="378" y="${y + 13}" class="chart-val${isPeak ? " is-peak" : ""}">${esc(shortVal)}</text></g>`;
    })
    .join("");
  return `<div class="chart-stage"><svg viewBox="0 0 520 ${svgH}" class="chart-svg" role="img" aria-label="Performance bar chart"><line x1="156" y1="4" x2="156" y2="${svgH - 6}" class="chart-axis"/><line x1="261" y1="4" x2="261" y2="${svgH - 6}" class="chart-grid-line"/><line x1="366" y1="4" x2="366" y2="${svgH - 6}" class="chart-grid-line"/>${barsSvg}</svg></div>`;
}

function renderSvgFunnelMarkup(bullets: string[]): string {
  const fallback = [
    "Impressions (Top): 100k",
    "Hook Hold (3s): 42%",
    "Click-Through: 4.8%",
    "Lead Capture: 1.9%",
    "Paid Conversion: 0.8%"
  ];
  const cleanBullets = filterGraphicBullets(bullets);
  const rawItems = (cleanBullets.length > 0 ? cleanBullets : fallback).slice(0, 5);
  const parsed = rawItems.map((raw) => {
    const str = String(raw ?? "");
    const colonIdx = str.lastIndexOf(":");
    const pipeIdx = str.lastIndexOf("|");
    const sepIdx = colonIdx > 0 ? colonIdx : pipeIdx > 0 ? pipeIdx : -1;
    const label = sepIdx > 0 ? str.slice(0, sepIdx).trim() : str.trim();
    const valStr = sepIdx > 0 ? str.slice(sepIdx + 1).trim() : "";
    return { label, valStr };
  });
  const n = parsed.length;
  const rowH = 54;
  const svgH = n * rowH + 16;
  const cx = 136;
  const topW = 224;
  const botW = 78;

  const stagesSvg = parsed
    .map((p, i) => {
      const wTop = topW - (i / n) * (topW - botW);
      const wBot = topW - ((i + 1) / n) * (topW - botW);
      const yTop = i * rowH + 8;
      const yBot = yTop + rowH - 6;
      const yMid = (yTop + yBot) / 2;
      const xRightMid = cx + (wTop + wBot) / 4;
      const pts = `${(cx - wTop / 2).toFixed(1)},${yTop} ${(cx + wTop / 2).toFixed(1)},${yTop} ${(cx + wBot / 2).toFixed(1)},${yBot} ${(cx - wBot / 2).toFixed(1)},${yBot}`;
      const isPeak = i === n - 1;
      const numLabel = `0${i + 1}`;
      const labelY = p.valStr ? yMid - 4 : yMid + 4;
      const valHtml = p.valStr
        ? `<text x="284" y="${yMid + 13}" class="funnel-val${isPeak ? " is-peak" : ""}">${esc(p.valStr.slice(0, 32))}</text>`
        : "";
      return `<g class="funnel-stage${isPeak ? " is-peak" : ""}" style="--fi:${i};"><polygon points="${pts}" class="funnel-trap" /><text x="${cx}" y="${yMid + 4}" text-anchor="middle" class="funnel-step-num">${numLabel}</text><line x1="${(xRightMid + 6).toFixed(1)}" y1="${yMid}" x2="274" y2="${yMid}" class="funnel-leader" /><circle cx="274" cy="${yMid}" r="2.5" class="funnel-dot" /><text x="284" y="${labelY}" class="funnel-label">${esc(p.label.slice(0, 28))}</text>${valHtml}</g>`;
    })
    .join("");

  return `<div class="funnel-stage-wrap"><svg viewBox="0 0 530 ${svgH}" class="funnel-svg" role="img" aria-label="Conversion funnel diagram">${stagesSvg}</svg></div>`;
}

function renderSvgRadarMarkup(bullets: string[]): string {
  const fallback = [
    "Hook Retention: 92",
    "Visual Realism: 88",
    "Pacing & Cuts: 84",
    "Audio Sync: 78",
    "CTA Clarity: 95"
  ];
  const cleanBullets = filterGraphicBullets(bullets);
  const rawItems = (cleanBullets.length >= 3 ? cleanBullets : fallback).slice(0, 6);
  const parsed = rawItems.map((raw, i) => {
    const str = String(raw ?? "");
    const colonIdx = str.lastIndexOf(":");
    const pipeIdx = str.lastIndexOf("|");
    const sepIdx = colonIdx > 0 ? colonIdx : pipeIdx > 0 ? pipeIdx : -1;
    const label = sepIdx > 0 ? str.slice(0, sepIdx).trim() : str.trim();
    const valStr = sepIdx > 0 ? str.slice(sepIdx + 1).trim() : `${70 + ((i * 7) % 25)}`;
    const numMatch = valStr.match(/([0-9]+(?:\.[0-9]+)?)/);
    let rawNum = numMatch ? Number(numMatch[1]) : 75;
    if (rawNum <= 1) rawNum = rawNum * 100;
    else if (rawNum <= 10) rawNum = rawNum * 10;
    const pct = Math.max(18, Math.min(100, rawNum)) / 100;
    return { label, valStr, pct };
  });

  const n = parsed.length;
  const cx = 230;
  const cy = 160;
  const maxR = 100;
  const angles = parsed.map((_, i) => -Math.PI / 2 + (2 * Math.PI * i) / n);

  const ringsSvg = [0.25, 0.5, 0.75, 1]
    .map((scale) => {
      const pts = angles
        .map((a) => `${(cx + maxR * scale * Math.cos(a)).toFixed(1)},${(cy + maxR * scale * Math.sin(a)).toFixed(1)}`)
        .join(" ");
      return `<polygon points="${pts}" class="radar-ring${scale === 1 ? " is-outer" : ""}" />`;
    })
    .join("");

  const spokesSvg = angles
    .map(
      (a) =>
        `<line x1="${cx}" y1="${cy}" x2="${(cx + maxR * Math.cos(a)).toFixed(1)}" y2="${(cy + maxR * Math.sin(a)).toFixed(1)}" class="radar-spoke" />`
    )
    .join("");

  const dataPts = parsed
    .map((p, i) => {
      const a = angles[i];
      const r = maxR * p.pct;
      return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
    })
    .join(" ");

  const dotsAndLabelsSvg = parsed
    .map((p, i) => {
      const a = angles[i];
      const r = maxR * p.pct;
      const dx = cx + r * Math.cos(a);
      const dy = cy + r * Math.sin(a);
      const lx = cx + (maxR + 20) * Math.cos(a);
      const ly = cy + (maxR + 20) * Math.sin(a);
      const cosA = Math.cos(a);
      const anchor = Math.abs(cosA) < 0.22 ? "middle" : cosA > 0 ? "start" : "end";
      const labelY = Math.sin(a) > 0.7 ? ly + 6 : Math.sin(a) < -0.7 ? ly - 6 : ly;
      return `<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="4" class="radar-dot" /><text x="${lx.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="${anchor}" class="radar-label">${esc(p.label.slice(0, 20))}</text><text x="${lx.toFixed(1)}" y="${(labelY + 13).toFixed(1)}" text-anchor="${anchor}" class="radar-val">${esc(p.valStr.slice(0, 12))}</text>`;
    })
    .join("");

  return `<div class="radar-stage"><svg viewBox="0 0 460 320" class="radar-svg" role="img" aria-label="Comparative radar chart">${ringsSvg}${spokesSvg}<polygon points="${dataPts}" class="radar-area" />${dotsAndLabelsSvg}</svg></div>`;
}

function renderModularSlot(
  slotType: SlideSlotType,
  slide: AcademySlide,
  idx: number,
  isEditMode: boolean,
  titleHtml: string,
  titleEd: string,
  bodyHtml: string,
  calloutHtml: string,
  bullets: string[]
): string {
  if (slotType === "kpi") {
    const rawEyebrow = String(slide.eyebrow || "").trim();
    const firstWord = String(slide.title || "").trim().split(/\s+/)[0] || "";
    const contextText = `${slide.callout || ""} ${slide.body || ""}`;
    const metricRegex = /([0-9]+(?:\.[0-9]+)?[%xX+]|10x|\$[0-9,.]+[kKmM]?)/;
    const metricMatch =
      rawEyebrow.match(metricRegex) ||
      firstWord.match(metricRegex) ||
      contextText.match(metricRegex);
    const metricDisplay = metricMatch ? metricMatch[1] : "3.4x";
    const resolvedTitleHtml = titleHtml || renderHighlightedTitle(slide.callout ? "Key Impact" : "Performance Lift");
    const resolvedBodyHtml = bodyHtml || (slide.callout ? `<p class="slide-body">${esc(slide.callout)}</p>` : "");
    return `<div class="stat-kpi">${esc(metricDisplay)}</div><h2 class="slide-title"${titleEd}>${resolvedTitleHtml}</h2>${resolvedBodyHtml}${titleHtml ? calloutHtml : ""}`;
  }

  if (slotType === "hairline-list") {
    const rows = (bullets.length > 0 ? bullets : ["Key insight", "Execution rule", "Measurable outcome"]).slice(0, 5);
    return `<div class="bullet-rows">${rows
      .map((b, bIdx) => {
        const raw = String(b ?? "");
        let rowHtml = renderInlineRichHtml(raw);
        if (!/<(?:b|strong|i|em|u|s|code|mark|span)\b/i.test(raw)) {
          const colonIdx = raw.indexOf(":");
          if (colonIdx > 0 && colonIdx <= 28) {
            const lead = raw.slice(0, colonIdx).trim();
            const rest = raw.slice(colonIdx + 1).trim();
            rowHtml = `<strong class="bullet-row-lead">${esc(lead)}:</strong> ${esc(rest)}`;
          }
        }
        return `<div class="bullet-row"><span class="bullet-row-num">0${bIdx + 1}</span><p class="bullet-row-text"${edAttrs(isEditMode, idx, "bullet", bIdx)}>${rowHtml}</p></div>`;
      })
      .join("")}</div>`;
  }

  if (slotType === "venn") {
    const circles = [
      bullets[0] || "Creative Hook",
      bullets[1] || "Photoreal Avatar",
      bullets[2] || "Direct-Response Pacing"
    ];
    const coreText = bullets[3] || "Winning Ad";
    const posClasses = ["is-top", "is-left", "is-right"];
    const circlesHtml = circles
      .map((text, bIdx) => `<div class="venn-circle ${posClasses[bIdx]}"><span class="venn-idx">0${bIdx + 1}</span><p class="venn-label"${edAttrs(isEditMode, idx, "bullet", bIdx)}>${esc(text)}</p></div>`)
      .join("");
    const coreEd = bullets[3] ? edAttrs(isEditMode, idx, "bullet", 3) : "";
    return `<div class="venn-stage"><div class="venn-glow" aria-hidden="true"></div>${circlesHtml}<div class="venn-core"><span class="venn-core-dot" aria-hidden="true"></span><span class="venn-core-tag"${coreEd}>${esc(coreText)}</span></div></div>`;
  }

  if (slotType === "prompt-box") {
    const promptText = slide.callout || slide.body || "Enter your reusable prompt or system formula here...";
    const promptField = slide.callout ? "callout" : "body";
    const copyBtn = isEditMode
      ? ""
      : `<button type="button" class="pr-copy-btn no-print" data-copy-prompt="${idx}">Copy Prompt</button>`;
    return `<div class="pr-box"><div class="pr-box-head"><span class="pr-box-label">Prompt / Formula</span>${copyBtn}</div><pre class="pr-code"${edAttrs(isEditMode, idx, promptField)}>${esc(promptText)}</pre></div>`;
  }

  if (slotType === "checklist") {
    const items = (bullets.length > 0 ? bullets : ["Verify hook retention", "Lock character anchor", "Export 1080p"]).slice(0, 6);
    const checkSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg>`;
    return `<div class="chk-grid is-single-col">${items
      .map(
        (b, bIdx) =>
          `<div class="chk-item"><span class="chk-box">${checkSvg}</span><span class="chk-text"${edAttrs(isEditMode, idx, "bullet", bIdx)}>${esc(b)}</span></div>`
      )
      .join("")}</div>`;
  }

  if (slotType === "image") {
    return renderSplitRightMarkup(slide, idx, isEditMode);
  }

  if (slotType === "chart") {
    return renderSvgChartMarkup(bullets);
  }
  if (slotType === "funnel") {
    return renderSvgFunnelMarkup(bullets);
  }
  if (slotType === "radar") {
    return renderSvgRadarMarkup(bullets);
  }

  // Default: "prose"
  if (!titleHtml && !bodyHtml && !calloutHtml) {
    return `<h2 class="slide-title"${titleEd}>${renderHighlightedTitle("Key Takeaway")}</h2><p class="slide-body">Add concise supporting copy or switch this block type in the inspector.</p>`;
  }
  return `<h2 class="slide-title"${titleEd}>${titleHtml}</h2>${bodyHtml}${calloutHtml}`;
}

function esc(val: unknown): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function sanitizeInlineSlideHtml(raw: string): string {
  // Allow only safe inline formatting tags used by the slide rich-text bubble
  return raw
    .replace(/<(?!\/?(?:b|strong|i|em|u|s|code|mark|span)\b)[^>]*>/gi, "")
    .replace(/<(mark|span)\b([^>]*)>/gi, (_m, tag: string, attrs: string) => {
      const clsMatch = attrs.match(/\bclass\s*=\s*["']([^"']*)["']/i);
      const styleMatch = attrs.match(/\bstyle\s*=\s*["']([^"']*)["']/i);
      const kept: string[] = [];
      if (clsMatch) {
        const safeCls = clsMatch[1]
          .split(/\s+/)
          .filter((c) => c === "title-highlight" || c === "slide-hl-mark" || c === "slide-inline-code")
          .join(" ");
        if (safeCls) kept.push(`class="${safeCls}"`);
      }
      if (styleMatch) {
        const colorMatch = styleMatch[1].match(/color\s*:\s*([^;]+)/i);
        if (colorMatch) {
          const c = colorMatch[1].replace(/[^#a-zA-Z0-9(),.\s%-]/g, "").trim();
          if (c) kept.push(`style="color:${c}"`);
        }
      }
      return `<${tag.toLowerCase()}${kept.length ? " " + kept.join(" ") : ""}>`;
    })
    .replace(/<(b|strong|i|em|u|s|code)\b[^>]*>/gi, (_m, tag: string) => `<${tag.toLowerCase()}>`);
}

function renderInlineRichHtml(val: unknown): string {
  const str = String(val ?? "");
  if (/<(?:b|strong|i|em|u|s|code|mark|span)\b/i.test(str)) {
    return sanitizeInlineSlideHtml(str);
  }
  return esc(str);
}

function renderHighlightedTitle(title: unknown): string {
  const text = String(title ?? "").trim();
  if (!text) return "";
  if (/<(?:b|strong|i|em|u|s|code|mark|span)\b/i.test(text)) {
    return sanitizeInlineSlideHtml(text);
  }
  const words = text.split(/\s+/);
  if (words.length === 1) {
    return `<span class="title-highlight">${esc(words[0])}</span>`;
  }
  const splitIdx = words.length >= 5 ? words.length - 2 : words.length - 1;
  const head = words.slice(0, splitIdx).map(esc).join(" ");
  const tail = words.slice(splitIdx).map(esc).join(" ");
  return `${head} <span class="title-highlight">${tail}</span>`;
}

function edAttrs(isEditMode: boolean, idx: number, field: string, bulletIdx?: number): string {
  if (!isEditMode) return "";
  const bAttr = bulletIdx !== undefined ? ` data-bullet-idx="${bulletIdx}"` : "";
  return ` contenteditable="true" spellcheck="false" data-slide-idx="${idx}" data-slide-field="${field}"${bAttr}`;
}

const CURATED_CAPTURE_LINKS: Array<{ match: RegExp; url: string }> = [
  { match: /\bclaude\b.*\b(capabilit|artifact|setting|connector|feature)/i, url: "https://claude.ai/settings/capabilities" },
  { match: /\bclaude\b.*\bproject/i, url: "https://claude.ai/projects" },
  { match: /\bclaude\b/i, url: "https://claude.ai/new" },
  { match: /\bmagnific\b.*\b(space|workflow|node|flow)/i, url: "https://magnific.ai/spaces" },
  { match: /\bmagnific\b/i, url: "https://magnific.ai/app" },
  { match: /\bhiggsfield\b/i, url: "https://higgsfield.ai/create" },
  { match: /\bcodex\b/i, url: "https://chatgpt.com/codex" },
  { match: /\bsora\b/i, url: "https://sora.chatgpt.com/" },
  { match: /\bchatgpt\b.*\b(setting|custom|gpt)/i, url: "https://chatgpt.com/#settings" },
  { match: /\b(gpt\s*image|dall-?e|chatgpt|openai)\b/i, url: "https://chatgpt.com/" },
  { match: /\b(meta\s*ads|ads\s*manager|facebook\s*ads)\b/i, url: "https://adsmanager.facebook.com/" },
  { match: /\bn8n\b/i, url: "https://app.n8n.cloud/" },
  { match: /\bmake\.com\b|\bintegromat\b/i, url: "https://www.make.com/" },
  { match: /\brunway\b/i, url: "https://app.runwayml.com/" },
  { match: /\bkling\b/i, url: "https://klingai.com/" },
  { match: /\b(veo|google\s*flow|imagen)\b/i, url: "https://labs.google/fx/tools/flow" },
  { match: /\bheygen\b/i, url: "https://app.heygen.com/" },
  { match: /\bcapcut\b/i, url: "https://www.capcut.com/" },
  { match: /\belevenlabs\b/i, url: "https://elevenlabs.io/app/speech-synthesis" },
  { match: /\bmidjourney\b/i, url: "https://www.midjourney.com/imagine" },
  { match: /\bflux\b/i, url: "https://playground.bfl.ai/" },
  { match: /\bluma\b/i, url: "https://lumalabs.ai/dream-machine" },
  { match: /\bhailuo\b|\bminimax\b/i, url: "https://hailuoai.video/" },
  { match: /\bideogram\b/i, url: "https://ideogram.ai/" },
  { match: /\brecraft\b/i, url: "https://www.recraft.ai/" },
  { match: /\bpika\b/i, url: "https://pika.art/" },
  { match: /\bfal\.ai\b|\bfal\b/i, url: "https://fal.ai/models" },
  { match: /\breplicate\b/i, url: "https://replicate.com/explore" },
  { match: /\bfigma\b/i, url: "https://www.figma.com/files" }
];

export function resolveCaptureBriefUrl(slide: AcademySlide): string {
  const raw = (slide.captureUrl || "").trim();
  if (/^https?:\/\//i.test(raw)) return raw;
  const hay = [
    slide.captureInstruction || "",
    slide.imagePlaceholder || "",
    slide.uiMockup?.appTitle || "",
    slide.title || "",
    slide.eyebrow || ""
  ].join(" ");
  for (const entry of CURATED_CAPTURE_LINKS) {
    if (entry.match.test(hay)) return entry.url;
  }
  return "";
}

function renderCaptureBriefCard(slide: AcademySlide, idx: number, alwaysShow = false): string {
  const rawText = (slide.captureInstruction || slide.imagePlaceholder || "").trim();
  if (!rawText && !slide.captureUrl && !alwaysShow) return "";
  const cleanText = rawText.replace(/^capture\s*required\s*:\s*/i, "").trim() || "Upload or paste a screenshot of this interface step.";
  const targetUrl = resolveCaptureBriefUrl(slide);
  const goToLink = targetUrl
    ? `<a href="${esc(targetUrl)}" target="_blank" rel="noopener noreferrer" class="asv-capture-goto">Go to <span aria-hidden="true">&#8599;</span></a>`
    : "";
  return `<div class="asv-capture-brief" data-capture-brief="${idx}">
    <div class="asv-capture-brief-head">
      <span class="asv-capture-badge">Capture Required</span>
      ${goToLink}
    </div>
    <p class="asv-capture-instruction">${esc(cleanText)}</p>
    <div class="asv-capture-actions">
      <span class="asv-capture-hint">Paste (Cmd+V) or drop image here</span>
      <button type="button" class="asv-capture-upload-btn" data-upload-slide-img="${idx}">Upload</button>
    </div>
  </div>`;
}

export function renderSplitRightMarkup(slide: AcademySlide, idx: number, isEditMode: boolean): string {
  if (slide.image) {
    const uploadBtn = isEditMode
      ? `<button type="button" class="asv-img-upload-pill" data-upload-slide-img="${idx}">Change Image</button>`
      : "";
    return `<div class="split-img-box"${isEditMode ? ` data-drop-slide-img="${idx}"` : ""}><img src="${esc(slide.image)}" alt="${esc(slide.title)}" class="split-img" />${uploadBtn}</div>`;
  }
  if (!isEditMode || slide.uiMockup) {
    const mockup = synthesizeUiMockupFromSlide(slide);
    const caption = (slide.imagePlaceholder || slide.captureInstruction || "")
      .replace(/^capture\s*required\s*:\s*/i, "")
      .trim();
    const uploadBtn = isEditMode
      ? `<button type="button" class="asv-img-upload-pill" data-upload-slide-img="${idx}">Upload Screenshot</button>`
      : "";
    return `<div class="split-mockup-wrap"${isEditMode ? ` data-drop-slide-img="${idx}"` : ""}>${renderUiMockupHtml(mockup, caption)}${uploadBtn}</div>`;
  }
  const briefHtml = renderCaptureBriefCard(slide, idx, true);
  return `<div class="split-mockup-wrap is-edit-dropzone" data-drop-slide-img="${idx}">${briefHtml}</div>`;
}

export function renderSlideContentHtml(
  slide: AcademySlide,
  idx: number,
  isEditMode: boolean,
  allSlides?: AcademySlide[]
): string {
  const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const titleEd = edAttrs(isEditMode, idx, "title");
  const bodyEd = edAttrs(isEditMode, idx, "body");
  const calloutEd = edAttrs(isEditMode, idx, "callout");

  const bodyHtml =
    slide.body || isEditMode ? `<p class="slide-body"${bodyEd}>${esc(slide.body)}</p>` : "";
  const calloutHtml =
    slide.callout || isEditMode ? `<div class="slide-callout"${calloutEd}>${esc(slide.callout)}</div>` : "";
  const bulletsListHtml =
    bullets.length > 0
      ? `<ul class="slide-bullet-list">${bullets
          .map((b, bIdx) => `<li${edAttrs(isEditMode, idx, "bullet", bIdx)}>${esc(b)}</li>`)
          .join("")}</ul>`
      : "";

  const titleHtml = renderHighlightedTitle(slide.title);

  if (slide.layout === "annotated-wireframe") {
    return renderAnnotatedWireframeSlide(slide, idx, edAttrs, titleHtml, isEditMode);
  }
  if (slide.layout === "thumb-zone-map") {
    return renderThumbZoneSlide(slide, idx, edAttrs, titleHtml, isEditMode);
  }
  if (slide.layout === "principle-card") {
    return renderPrincipleCardSlide(slide, idx, edAttrs, titleHtml, isEditMode);
  }
  if (slide.layout === "hook-matrix") {
    return renderHookMatrixSlide(slide, idx, edAttrs, titleHtml, isEditMode);
  }
  if (slide.layout === "kill-scale-table") {
    return renderKillScaleTableSlide(slide, idx, edAttrs, titleHtml, isEditMode);
  }
  if (slide.layout === "node-flow-diagram") {
    return renderNodeFlowSlide(slide, idx, edAttrs, titleHtml, isEditMode);
  }
  if (slide.layout === "retry-matrix") {
    return renderRetryMatrixSlide(slide, idx, edAttrs, titleHtml, isEditMode);
  }
  if (slide.layout === "storyboard-timeline") {
    return renderStoryboardTimelineSlide(slide, idx, edAttrs, titleHtml, isEditMode);
  }
  if (slide.layout === "cut-pacing-guide") {
    return renderCutPacingGuideSlide(slide, idx, edAttrs, titleHtml, isEditMode);
  }
  if (slide.layout === "metric-delta-card") {
    return renderMetricDeltaSlide(slide, idx, edAttrs, titleHtml, isEditMode);
  }
  if (slide.layout === "before-after-delta") {
    return renderBeforeAfterDeltaSlide(slide, idx, edAttrs, titleHtml, isEditMode);
  }
  if (slide.layout === "messaging-pillars") {
    return renderMessagingPillarsSlide(slide, idx, edAttrs, titleHtml, isEditMode);
  }
  if (slide.layout === "branch-node-graph") {
    return renderBranchNodeGraphSlide(slide, idx, edAttrs, titleHtml, isEditMode);
  }
  if (slide.layout === "video-node-graph") {
    return renderVideoNodeGraphSlide(slide, idx, edAttrs, titleHtml, isEditMode);
  }
  if (slide.layout === "video-branch-graph") {
    return renderVideoBranchNodeGraphSlide(slide, idx, edAttrs, titleHtml, isEditMode);
  }
  if (slide.layout === "media-right") {
    return renderMediaRightSlide(slide, idx, edAttrs, titleHtml, isEditMode);
  }
  if (slide.layout === "motion-title-block") {
    return renderMotionTitleBlockSlide(slide, idx, edAttrs, titleHtml, isEditMode);
  }
  if (slide.layout === "media-left") {
    return renderMediaLeftSlide(slide, idx, edAttrs, titleHtml, isEditMode);
  }
  if (slide.layout === "timeline-strip") {
    return renderTimelineStripSlide(slide, idx, edAttrs, titleHtml, isEditMode);
  }
  if (slide.layout === "score-meter") {
    return renderScoreMeterSlide(slide, idx, edAttrs, titleHtml, isEditMode);
  }
  if (slide.layout === "image-node-graph") {
    return renderImageNodeGraphSlide(slide, idx, edAttrs, titleHtml, isEditMode);
  }
  if (slide.layout === "render-progress-preview") {
    return renderImageProgressSlide(slide, idx, edAttrs, titleHtml, isEditMode);
  }
  if (slide.layout === "ai-model-selector") {
    return renderAiModelSelectorSlide(slide, idx, edAttrs, titleHtml, isEditMode);
  }
  if (slide.layout === "aspect-ratio-guide") {
    return renderAspectRatioGuideSlide(slide, idx, edAttrs, titleHtml, isEditMode);
  }

  // 1. Cover (Cinematic Agency Editorial — always checked before split image override)
  if (slide.layout === "cover") {
    const coverBody =
      slide.body || isEditMode ? `<p class="slide-body is-cover"${bodyEd}>${esc(slide.body)}</p>` : "";
    const pillsHtml =
      bullets.length > 0
        ? `<div class="slide-pills">${bullets
            .map((b, bIdx) => `<span class="slide-pill"${edAttrs(isEditMode, idx, "bullet", bIdx)}>${esc(b)}</span>`)
            .join("")}</div>`
        : "";
    return `<div class="slide-cover-wrap is-cinematic"><div class="cover-accent-line" aria-hidden="true"></div><h2 class="slide-title is-cover"${titleEd}>${titleHtml}</h2>${coverBody}${pillsHtml}</div>`;
  }

  // 1a. Chapter & Dynamic Index always render their dedicated layouts (never overridden by modular slots)
  if (slide.layout === "chapter") {
    const rawIndex = bullets[0] ? String(bullets[0]).trim() : "";
    const isIndexToken = /^#?\d{1,3}$/.test(rawIndex);
    const chapterNum = isIndexToken ? rawIndex.replace(/^#/, "").padStart(2, "0") : String(idx + 1).padStart(2, "0");
    const topics = (isIndexToken ? bullets.slice(1) : bullets).slice(0, 3);
    const topicsHtml = topics.length
      ? `<div class="chapter-topics">${topics
          .map((t, tIdx) => {
            const bIdx = isIndexToken ? tIdx + 1 : tIdx;
            return `<div class="chapter-topic"><span class="chapter-topic-num">0${tIdx + 1}</span><span class="chapter-topic-text"${edAttrs(isEditMode, idx, "bullet", bIdx)}>${esc(t)}</span></div>`;
          })
          .join("")}</div>`
      : "";
    return `<div class="slide-chapter-wrap"><div class="chapter-outline-num" aria-hidden="true">${esc(chapterNum)}</div><div class="chapter-main"><div class="chapter-dot-row"><span class="chapter-dot" aria-hidden="true"></span><span class="chapter-kicker">Section ${esc(chapterNum)}</span></div><h2 class="slide-title is-chapter"${titleEd}>${titleHtml}</h2>${bodyHtml}</div>${topicsHtml}</div>`;
  }

  const isTocSlide =
    slide.layout === "index" ||
    (slide.layout !== "cover" &&
      slide.layout !== "cta" &&
      /\b(table of contents|course architecture|syllabus|curriculum)\b/i.test(`${slide.eyebrow || ""} ${slide.title || ""}`));

  if (isTocSlide) {
    type IndexEntry = { title: string; pageLabel: string; targetIdx: number | null; bulletIdx: number | null };
    let entries: IndexEntry[] = [];
    const findMatchingSlideIdx = (entryText: string, entryPos: number): number | null => {
      if (!Array.isArray(allSlides) || allSlides.length <= 1) return null;
      const cleaned = entryText.replace(/^\d+[.)\s-]+/, "").trim();
      const words = cleaned
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 4);
      let bestIdx: number | null = null;
      let bestScore = 0;
      allSlides.forEach((candidate, cIdx) => {
        if (cIdx === idx || candidate.layout === "cover" || candidate.layout === "index") return;
        const hay = `${candidate.eyebrow || ""} ${candidate.title || ""} ${candidate.body || ""}`.toLowerCase();
        let score = candidate.layout === "chapter" ? 1 : 0;
        for (const w of words) {
          if (hay.includes(w)) score += 2;
        }
        if (score > bestScore && score >= 2) {
          bestScore = score;
          bestIdx = cIdx;
        }
      });
      if (bestIdx !== null) return bestIdx;
      const chapters = allSlides
        .map((s, sIdx) => ({ s, sIdx }))
        .filter(({ s, sIdx }) => sIdx !== idx && s.layout === "chapter");
      if (chapters[entryPos]) return chapters[entryPos].sIdx;
      const nonSpecial = allSlides
        .map((s, sIdx) => ({ s, sIdx }))
        .filter(({ s, sIdx }) => sIdx !== idx && s.layout !== "cover" && s.layout !== "index");
      if (nonSpecial.length > 0) {
        const mapped = Math.min(nonSpecial.length - 1, Math.round((entryPos / Math.max(1, bullets.length - 1)) * (nonSpecial.length - 1)));
        return nonSpecial[mapped]?.sIdx ?? null;
      }
      return null;
    };

    if (bullets.length > 0) {
      entries = bullets.slice(0, 10).map((b, bIdx) => {
        const raw = String(b || "").trim();
        const pipeIdx = raw.indexOf("|");
        const cleanTitle = pipeIdx > 0 ? raw.slice(pipeIdx + 1).trim() : raw.replace(/^\d+[.)\s-]+/, "").trim();
        const targetIdx = findMatchingSlideIdx(raw, bIdx);
        return {
          title: cleanTitle || raw,
          pageLabel: targetIdx !== null ? `p.${String(targetIdx + 1).padStart(2, "0")}` : `0${bIdx + 1}`,
          targetIdx,
          bulletIdx: bIdx
        };
      });
    } else if (Array.isArray(allSlides) && allSlides.length > 1) {
      const chapters = allSlides
        .map((s, sIdx) => ({ s, sIdx }))
        .filter(({ s, sIdx }) => sIdx !== idx && s.layout === "chapter");
      const candidates = chapters.length >= 2
        ? chapters
        : allSlides
            .map((s, sIdx) => ({ s, sIdx }))
            .filter(({ s, sIdx }) => sIdx !== idx && s.layout !== "cover" && s.layout !== "index");
      const maxEntries = 10;
      const step = candidates.length > maxEntries ? candidates.length / maxEntries : 1;
      for (let i = 0; i < Math.min(maxEntries, candidates.length); i++) {
        const pick = candidates[Math.floor(i * step)];
        if (pick) {
          entries.push({
            title: String(pick.s.title || `Slide ${pick.sIdx + 1}`),
            pageLabel: `p.${String(pick.sIdx + 1).padStart(2, "0")}`,
            targetIdx: pick.sIdx,
            bulletIdx: null
          });
        }
      }
    } else {
      const fallback = bullets.length > 0
        ? bullets
        : [
            "02 | The Synthetic UGC Revolution",
            "04 | Building Consistent Avatars",
            "06 | Prompt Engineering & Camera Lock",
            "09 | Voice & Lip-Sync Pipeline",
            "12 | Assembling the 30-Second Ad",
            "16 | Creative Testing Velocity"
          ];
      entries = fallback.slice(0, 10).map((raw, bIdx) => {
        const str = String(raw ?? "");
        const pipeIdx = str.indexOf("|");
        const dotIdx = str.indexOf("·");
        const sepIdx = pipeIdx > 0 && pipeIdx < 8 ? pipeIdx : dotIdx > 0 && dotIdx < 8 ? dotIdx : -1;
        const pageNum = sepIdx > 0 ? str.slice(0, sepIdx).trim().replace(/^p\.?/i, "") : String(bIdx + 2).padStart(2, "0");
        const title = sepIdx > 0 ? str.slice(sepIdx + 1).trim() : str;
        return {
          title,
          pageLabel: `p.${pageNum.padStart(2, "0")}`,
          targetIdx: null,
          bulletIdx: bIdx
        };
      });
    }

    const isTwoCol = entries.length > 5;
    const rowsHtml = entries
      .map((entry, eIdx) => {
        const num = String(eIdx + 1).padStart(2, "0");
        const isClickable = entry.targetIdx !== null;
        const navAttr = isClickable ? ` data-goto-slide="${entry.targetIdx}" role="button" tabindex="0"` : "";
        const clickCls = isClickable ? " is-clickable" : "";
        const arrowHtml = isClickable ? `<span class="index-row-arrow" aria-hidden="true">&#8599;</span>` : "";
        const textEd = entry.bulletIdx !== null ? edAttrs(isEditMode, idx, "bullet", entry.bulletIdx) : "";
        return `<div class="index-row${clickCls}"${navAttr}><span class="index-row-num">${num}</span><span class="index-row-title"${textEd}>${esc(entry.title)}</span><span class="index-row-page">${esc(entry.pageLabel)}</span>${arrowHtml}</div>`;
      })
      .join("");

    return `<div class="slide-index-wrap"><div class="index-left"><h2 class="slide-title"${titleEd}>${titleHtml}</h2>${bodyHtml}${calloutHtml}</div><div class="index-rows${isTwoCol ? " is-two-col" : ""}">${rowsHtml}</div></div>`;
  }

  // 1a. Modular 1-Block / 2-Block System (when blockMode or blocks[] is explicitly active)
  if (slide.blockMode || (Array.isArray(slide.blocks) && slide.blocks.length > 0)) {
    const { mode, blocks } = deriveSlideBlocks(slide);
    const renderOneBlock = (blk: SlideBlock, bIdx: number) => {
      const blkTitle = blk.title !== undefined ? blk.title : bIdx === 0 ? slide.title : "";
      const blkBody = blk.body !== undefined ? blk.body : bIdx === 0 ? slide.body : "";
      const blkBullets = Array.isArray(blk.bullets) ? blk.bullets : bIdx === 0 ? bullets : [];
      const blkCallout = blk.callout !== undefined ? blk.callout : bIdx === 0 ? slide.callout : undefined;

      const blkTitleEd = edAttrs(isEditMode, idx, bIdx === 0 ? "title" : `block-${bIdx}-title`);
      const blkBodyEd = edAttrs(isEditMode, idx, bIdx === 0 ? "body" : `block-${bIdx}-body`);
      const blkCalloutEd = edAttrs(isEditMode, idx, bIdx === 0 ? "callout" : `block-${bIdx}-callout`);
      const blkTitleHtml = blkTitle ? renderHighlightedTitle(blkTitle) : "";
      const blkBodyHtml = blkBody ? `<p class="slide-body"${blkBodyEd}>${renderInlineRichHtml(blkBody)}</p>` : "";
      const blkCalloutHtml = blkCallout ? `<div class="slide-callout"${blkCalloutEd}>${renderInlineRichHtml(blkCallout)}</div>` : "";

      const blockSlide: AcademySlide = {
        ...slide,
        title: blkTitle,
        body: blkBody,
        bullets: blkBullets,
        callout: blkCallout,
        image: blk.image ?? slide.image,
        imagePlaceholder: blk.imagePlaceholder ?? slide.imagePlaceholder,
        uiMockup: blk.uiMockup ?? slide.uiMockup
      };

      let inner = "";
      if (blk.type === "ui") {
        const uiContextSlide: AcademySlide = {
          ...blockSlide,
          title: blkTitle || slide.title,
          body: blkBody || slide.body,
          bullets: blkBullets.length > 0 ? blkBullets : bullets
        };
        const mockup = synthesizeUiMockupFromSlide(uiContextSlide);
        const caption = (blockSlide.imagePlaceholder || blockSlide.captureInstruction || "")
          .replace(/^capture\s*required\s*:\s*/i, "")
          .trim();
        const uploadBtn = isEditMode
          ? `<button type="button" class="asv-img-upload-pill" data-upload-slide-img="${idx}">Upload Screenshot</button>`
          : "";
        inner = `<div class="split-mockup-wrap"${isEditMode ? ` data-drop-slide-img="${idx}"` : ""}>${renderUiMockupHtml(mockup, caption)}${uploadBtn}</div>`;
      } else if (blk.type === "prose") {
        const listHtml =
          blkBullets.length > 0
            ? `<ul class="slide-bullet-list">${blkBullets
                .map((b, bi) => `<li${edAttrs(isEditMode, idx, bIdx === 0 ? "bullet" : `block-${bIdx}-bullet`, bi)}>${renderInlineRichHtml(b)}</li>`)
                .join("")}</ul>`
            : "";
        inner = `${blkTitleHtml ? `<h2 class="slide-title"${blkTitleEd}>${blkTitleHtml}</h2>` : ""}${blkBodyHtml}${listHtml}${blkCalloutHtml}`;
      } else {
        inner = renderModularSlot(
          blk.type as SlideSlotType,
          blockSlide,
          idx,
          isEditMode,
          blkTitleHtml,
          blkTitleEd,
          blkBodyHtml,
          blkCalloutHtml,
          blkBullets
        );
      }

      const densityCls = mode === "1-block" ? "is-full" : "is-half";
      const variant = mode === "1-block" ? "full" : "half";
      const surf = blk.surface || "dark";
      const splitSideCls = bIdx === 0 ? "is-block-a" : "is-block-b";
      return `<div class="slide-block-slot ${densityCls} ${splitSideCls}" data-block-idx="${bIdx}" data-block-surface="${surf}" data-variant="${variant}">${inner}</div>`;
    };

    const gridCls = mode === "1-block" ? "is-one-block" : "is-two-blocks";
    return `<div class="slide-blocks-grid ${gridCls}">${blocks.map((b, bIdx) => renderOneBlock(b, bIdx)).join("")}</div>`;
  }

  // 1b. Composable Modular 2-Column Slots (when AI or editor specifies leftSlot + rightSlot)
  if (slide.leftSlot && slide.rightSlot) {
    const isDuplicateListPair =
      (slide.leftSlot === "hairline-list" && slide.rightSlot === "checklist") ||
      (slide.leftSlot === "checklist" && slide.rightSlot === "hairline-list") ||
      slide.leftSlot === slide.rightSlot;
    const effectiveLeft: SlideSlotType = isDuplicateListPair ? "prose" : slide.leftSlot;
    const leftHtml = renderModularSlot(effectiveLeft, slide, idx, isEditMode, titleHtml, titleEd, bodyHtml, calloutHtml, bullets);
    const rightHtml = renderModularSlot(slide.rightSlot, slide, idx, isEditMode, titleHtml, titleEd, bodyHtml, calloutHtml, bullets);
    return `<div class="slide-modular-wrap"><div class="mod-col is-left" data-variant="half">${leftHtml}</div><div class="mod-col is-right" data-variant="half">${rightHtml}</div></div>`;
  }

  // 2. Image, UI mockup, or visual placeholder split override
  if (slide.image || slide.imagePlaceholder || slide.uiMockup) {
    return `<div class="slide-split-wrap"><div class="split-left"><h2 class="slide-title"${titleEd}>${titleHtml}</h2>${bodyHtml}${bulletsListHtml}${calloutHtml}</div><div class="split-right" data-split-right="${idx}">${renderSplitRightMarkup(slide, idx, isEditMode)}</div></div>`;
  }

  // 3. Quote (Editorial Statement Frame)
  if (slide.layout === "quote") {
    const quoteText = isEditMode ? titleHtml : `&ldquo;${titleHtml}&rdquo;`;
    return `<div class="slide-quote-wrap"><div class="quote-main"><div class="quote-mark" aria-hidden="true">&ldquo;</div><blockquote class="slide-quote"${titleEd}>${quoteText}</blockquote></div><div class="quote-attr">${bodyHtml}</div></div>`;
  }

  // 4. Grid (Asymmetric Bento Grid)
  if (slide.layout === "grid") {
    const isOddCount = bullets.length % 2 === 1 && bullets.length >= 3;
    const cardsHtml = bullets
      .map(
        (b, bIdx) =>
          `<div class="slide-mini-card${bIdx === 0 && isOddCount ? " is-bento-wide" : ""}${bIdx === 0 ? " is-bento-lead" : ""}"><span class="mini-num">0${bIdx + 1}</span><p class="mini-text"${edAttrs(isEditMode, idx, "bullet", bIdx)}>${esc(b)}</p></div>`
      )
      .join("");
    return `<div class="slide-grid-wrap"><div class="slide-head-block"><h2 class="slide-title"${titleEd}>${titleHtml}</h2>${bodyHtml}</div><div class="slide-cards-grid is-bento">${cardsHtml}</div></div>`;
  }

  // 5. Split (text + bullets)
  if (slide.layout === "split") {
    return `<div class="slide-split-wrap"><div class="split-left"><h2 class="slide-title"${titleEd}>${titleHtml}</h2>${bodyHtml}${calloutHtml}</div><div class="split-right" data-split-right="${idx}">${bulletsListHtml}</div></div>`;
  }

  // 6. Timeline (SVG-connected step-by-step pipeline)
  if (slide.layout === "timeline") {
    const steps = (bullets.length > 0 ? bullets : ["Step 1", "Step 2", "Step 3"]).slice(0, 5);
    const arrowSvg = `<div class="tl-connector" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg></div>`;
    const stepsHtml = steps
      .map((b, bIdx) => {
        const card = `<div class="tl-step"><div class="tl-step-top"><div class="tl-node"><span>0${bIdx + 1}</span></div><span class="tl-phase">Phase ${bIdx + 1}</span></div><p class="tl-text"${edAttrs(isEditMode, idx, "bullet", bIdx)}>${esc(b)}</p></div>`;
        return bIdx < steps.length - 1 ? `${card}${arrowSvg}` : card;
      })
      .join("");
    return `<div class="slide-timeline-wrap"><div class="slide-head-block"><h2 class="slide-title"${titleEd}>${titleHtml}</h2>${bodyHtml}</div><div class="tl-track is-connected">${stepsHtml}</div>${calloutHtml}</div>`;
  }

  // 7. Comparison (Before vs. After)
  if (slide.layout === "comparison") {
    const items = bullets.length > 0 ? bullets : ["Manual approach", "Automated system"];
    const mid = Math.max(1, Math.ceil(items.length / 2));
    const leftItems = items.slice(0, mid);
    const rightItems = items.slice(mid);
    const leftHtml = leftItems
      .map((b, i) => `<li${edAttrs(isEditMode, idx, "bullet", i)}>${esc(b)}</li>`)
      .join("");
    const rightHtml = (rightItems.length > 0 ? rightItems : ["Structured execution"])
      .map((b, i) => `<li${edAttrs(isEditMode, idx, "bullet", rightItems.length > 0 ? mid + i : i)}>${esc(b)}</li>`)
      .join("");
    return `<div class="slide-comparison-wrap"><div class="slide-head-block"><h2 class="slide-title"${titleEd}>${titleHtml}</h2>${bodyHtml}</div><div class="cmp-cols"><div class="cmp-col is-before"><span class="cmp-badge">Before / Friction</span><ul class="cmp-list">${leftHtml}</ul></div><div class="cmp-col is-after"><span class="cmp-badge">After / System</span><ul class="cmp-list">${rightHtml}</ul></div></div></div>`;
  }

  // 8. Prompt Recipe (copyable prompt / formula box + parameter pills)
  if (slide.layout === "prompt-recipe") {
    const promptText = slide.callout || slide.body || "Enter your reusable prompt or system formula here...";
    const promptField = slide.callout ? "callout" : "body";
    const promptEd = edAttrs(isEditMode, idx, promptField);
    const copyBtn = isEditMode
      ? ""
      : `<button type="button" class="pr-copy-btn no-print" data-copy-prompt="${idx}">Copy Prompt</button>`;
    const paramsHtml =
      bullets.length > 0
        ? `<div class="pr-params">${bullets
            .map((b, bIdx) => `<span class="pr-param-pill"${edAttrs(isEditMode, idx, "bullet", bIdx)}>${esc(b)}</span>`)
            .join("")}</div>`
        : "";
    return `<div class="slide-prompt-wrap"><div class="slide-head-block"><h2 class="slide-title"${titleEd}>${titleHtml}</h2>${slide.callout && (slide.body || isEditMode) ? bodyHtml : ""}</div><div class="pr-box"><div class="pr-box-head"><span class="pr-box-label">Prompt / Blueprint</span>${copyBtn}</div><pre class="pr-code" id="pr-code-${idx}"${promptEd}>${esc(promptText)}</pre></div>${paramsHtml}</div>`;
  }

  // 9. Stat Hero (bold KPI / metric showcase)
  if (slide.layout === "stat-hero") {
    const metricMatch = (slide.eyebrow || slide.title || "10x").match(/([0-9]+(?:\.[0-9]+)?[%xX+KkMm]?|\$[0-9,.]+[KkMm]?)/);
    const metricDisplay = metricMatch?.[1] || (slide.eyebrow || "10x").slice(0, 12);
    const cardsHtml =
      bullets.length > 0
        ? `<div class="stat-cards">${bullets
            .slice(0, 4)
            .map(
              (b, bIdx) =>
                `<div class="stat-mini"><span class="stat-mini-dot"></span><p${edAttrs(isEditMode, idx, "bullet", bIdx)}>${esc(b)}</p></div>`
            )
            .join("")}</div>`
        : "";
    return `<div class="slide-stat-wrap"><div class="stat-hero-left"><div class="stat-kpi">${esc(metricDisplay)}</div><h2 class="slide-title"${titleEd}>${titleHtml}</h2>${bodyHtml}</div><div class="stat-hero-right">${cardsHtml}${calloutHtml}</div></div>`;
  }

  // 10. Checklist (actionable 2-col verification list)
  if (slide.layout === "checklist") {
    const checksHtml = bullets
      .map(
        (b, bIdx) =>
          `<div class="chk-item"><span class="chk-box" aria-hidden="true"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg></span><span class="chk-text"${edAttrs(isEditMode, idx, "bullet", bIdx)}>${esc(b)}</span></div>`
      )
      .join("");
    return `<div class="slide-checklist-wrap"><div class="slide-head-block"><h2 class="slide-title"${titleEd}>${titleHtml}</h2>${bodyHtml}</div><div class="chk-grid">${checksHtml}</div>${calloutHtml}</div>`;
  }

  // 11. Diagram (Interconnected Architecture / Flow Nodes)
  if (slide.layout === "diagram") {
    const nodes = (bullets.length > 0 ? bullets : ["Input Source", "AI Processing", "Output Asset"]).slice(0, 5);
    const arrowHtml = `<div class="dg-arrow" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"></path><path d="m13 6 6 6-6 6"></path></svg></div>`;
    const nodesHtml = nodes
      .map((b, bIdx) => {
        const isLast = bIdx === nodes.length - 1;
        const roleLabel = bIdx === 0 ? "Input" : isLast ? "Output" : `Stage ${bIdx}`;
        const nodeCard = `<div class="dg-node${isLast ? " is-output" : ""}"><span class="dg-role">${roleLabel}</span><p class="dg-text"${edAttrs(isEditMode, idx, "bullet", bIdx)}>${esc(b)}</p></div>`;
        return !isLast ? `${nodeCard}${arrowHtml}` : nodeCard;
      })
      .join("");
    return `<div class="slide-diagram-wrap"><div class="slide-head-block"><h2 class="slide-title"${titleEd}>${titleHtml}</h2>${bodyHtml}</div><div class="dg-canvas"><div class="dg-flow">${nodesHtml}</div></div>${calloutHtml}</div>`;
  }

  // 12. Venn (3-Circle Luminous Convergence)
  if (slide.layout === "venn") {
    const circles = [
      bullets[0] || "Creative Hook",
      bullets[1] || "Photoreal Avatar",
      bullets[2] || "Direct-Response Pacing"
    ];
    const coreText = bullets[3] || "Winning Ad";
    const posClasses = ["is-top", "is-left", "is-right"];
    const circlesHtml = circles
      .map((text, bIdx) => `<div class="venn-circle ${posClasses[bIdx]}"><span class="venn-idx">0${bIdx + 1}</span><p class="venn-label"${edAttrs(isEditMode, idx, "bullet", bIdx)}>${esc(text)}</p></div>`)
      .join("");
    const coreEd = bullets[3] ? edAttrs(isEditMode, idx, "bullet", 3) : "";
    const coreHtml = `<div class="venn-core"><span class="venn-core-dot" aria-hidden="true"></span><span class="venn-core-tag"${coreEd}>${esc(coreText)}</span></div>`;
    return `<div class="slide-venn-wrap"><div class="slide-venn-copy"><h2 class="slide-title"${titleEd}>${titleHtml}</h2>${bodyHtml}${calloutHtml}</div><div class="venn-stage"><div class="venn-glow" aria-hidden="true"></div>${circlesHtml}${coreHtml}</div></div>`;
  }

  // 14. Pillars (3-Column Editorial Icon Pillars)
  if (slide.layout === "pillars") {
    const items = (bullets.length > 0 ? bullets : ["Core Strategy", "Execution System", "Scale Engine"]).slice(0, 3);
    const icons = [
      `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3Z"/></svg>`,
      `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
      `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/></svg>`
    ];
    const cardsHtml = items
      .map((raw, bIdx) => {
        const text = String(raw ?? "");
        const colonIdx = text.indexOf(":");
        const hasSplit = colonIdx > 0 && colonIdx < 42;
        const cardTitle = hasSplit ? text.slice(0, colonIdx).trim() : `Pillar 0${bIdx + 1}`;
        const cardDesc = hasSplit ? text.slice(colonIdx + 1).trim() : text;
        return `<div class="pillar-card"><div class="pillar-top"><span class="pillar-icon-ring" aria-hidden="true">${icons[bIdx % icons.length]}</span><span class="pillar-idx">0${bIdx + 1}</span></div><h3 class="pillar-title">${esc(cardTitle)}</h3><p class="pillar-desc"${edAttrs(isEditMode, idx, "bullet", bIdx)}>${esc(cardDesc)}</p></div>`;
      })
      .join("");
    return `<div class="slide-pillars-wrap"><div class="slide-head-block"><h2 class="slide-title"${titleEd}>${titleHtml}</h2>${bodyHtml}</div><div class="pillars-grid">${cardsHtml}</div>${calloutHtml}</div>`;
  }

  // 15. Spread (Monumental Numeral + Hairline Rule + 2-Col Magazine Prose/Index)
  if (slide.layout === "spread") {
    const rawFirst = bullets[0] ? String(bullets[0]).trim() : "";
    const isNumToken = /^#?\d{1,3}$/.test(rawFirst);
    const spreadNum = isNumToken ? rawFirst.replace(/^#/, "").padStart(2, "0") : String(idx + 1).padStart(2, "0");
    const listItems = (isNumToken ? bullets.slice(1) : bullets).slice(0, 4);
    const rowsHtml = listItems
      .map((item, rIdx) => {
        const bIdx = isNumToken ? rIdx + 1 : rIdx;
        return `<div class="spread-index-row"><span class="spread-index-num">0${rIdx + 1}</span><span class="spread-index-text"${edAttrs(isEditMode, idx, "bullet", bIdx)}>${esc(item)}</span></div>`;
      })
      .join("");
    return `<div class="slide-spread-wrap"><div class="spread-hero-row"><span class="spread-num" aria-hidden="true">${esc(spreadNum)}</span><h2 class="slide-title is-spread"${titleEd}>${titleHtml}</h2></div><div class="spread-cols"><div class="spread-prose">${bodyHtml}${calloutHtml}</div><div class="spread-index">${rowsHtml}</div></div></div>`;
  }

  // 17. SVG Chart (Proportional Vector Bar Chart)
  if (slide.layout === "chart") {
    return `<div class="slide-chart-wrap"><div class="chart-left"><h2 class="slide-title"${titleEd}>${titleHtml}</h2>${bodyHtml}${calloutHtml}</div>${renderSvgChartMarkup(bullets)}</div>`;
  }

  // 17b. SVG Funnel (Conversion / System Funnel)
  if (slide.layout === "funnel") {
    return `<div class="slide-funnel-wrap"><div class="funnel-left"><h2 class="slide-title"${titleEd}>${titleHtml}</h2>${bodyHtml}${calloutHtml}</div>${renderSvgFunnelMarkup(bullets)}</div>`;
  }

  // 17c. SVG Radar (Multi-Axis Comparative Radar)
  if (slide.layout === "radar") {
    return `<div class="slide-radar-wrap"><div class="radar-left"><h2 class="slide-title"${titleEd}>${titleHtml}</h2>${bodyHtml}${calloutHtml}</div>${renderSvgRadarMarkup(bullets)}</div>`;
  }

  // 18. CTA (Action Launchpad Split)
  if (slide.layout === "cta") {
    const steps = (bullets.length > 0 ? bullets : ["Audit your current workflow", "Apply the system template", "Ship and measure results"]).slice(0, 4);
    const stepsHtml = steps
      .map(
        (b, bIdx) =>
          `<div class="cta-step-card"><span class="cta-step-num">0${bIdx + 1}</span><p class="cta-step-text"${edAttrs(isEditMode, idx, "bullet", bIdx)}>${esc(b)}</p><span class="cta-step-arrow" aria-hidden="true">→</span></div>`
      )
      .join("");
    return `<div class="slide-cta-wrap"><div class="cta-left"><span class="cta-pill">Action Plan</span><h2 class="slide-title"${titleEd}>${titleHtml}</h2>${bodyHtml}${calloutHtml}</div><div class="cta-steps">${stepsHtml}</div></div>`;
  }

  // 15. Default: Bullets (Editorial Numbered Hairline Rows)
  const bulletRowsHtml = bullets.length
    ? `<div class="bullet-rows">${bullets
        .map(
          (b, bIdx) =>
            `<div class="bullet-row"><span class="bullet-row-num">0${bIdx + 1}</span><p class="bullet-row-text"${edAttrs(isEditMode, idx, "bullet", bIdx)}>${esc(b)}</p></div>`
        )
        .join("")}</div>`
    : "";
  return `<div class="slide-bullets-wrap"><div class="bullets-left"><h2 class="slide-title"${titleEd}>${titleHtml}</h2>${bodyHtml}${calloutHtml}</div><div class="bullets-right">${bulletRowsHtml}</div></div>`;
}

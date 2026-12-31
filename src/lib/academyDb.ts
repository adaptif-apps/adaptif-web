import { neon } from "@neondatabase/serverless";
import crypto from "node:crypto";
import type { UpsellConfig } from "./upsell";

export type AcademyKind = "guide" | "course";
export type AcademyStatus = "draft" | "published" | "scheduled";
export type CourseAccessMode = "stripe_webhook" | "checkout_redirect" | "open";
export type SlideLayout =
  | "cover"
  | "split"
  | "bullets"
  | "grid"
  | "quote"
  | "cta"
  | "timeline"
  | "comparison"
  | "prompt-recipe"
  | "stat-hero"
  | "checklist"
  | "diagram"
  | "venn"
  | "chapter"
  | "pillars"
  | "spread"
  | "index"
  | "chart"
  | "funnel"
  | "radar"
  | "annotated-wireframe"
  | "thumb-zone-map"
  | "principle-card"
  | "hook-matrix"
  | "kill-scale-table"
  | "node-flow-diagram"
  | "retry-matrix"
  | "storyboard-timeline"
  | "cut-pacing-guide"
  | "metric-delta-card"
  | "before-after-delta"
  | "timeline-strip"
  | "score-meter"
  | "image-node-graph"
  | "render-progress-preview"
  | "ai-model-selector"
  | "aspect-ratio-guide"
  | "messaging-pillars"
  | "branch-node-graph"
  | "video-node-graph"
  | "video-branch-graph"
  | "media-right"
  | "media-left"
  | "motion-title-block";

export const SLIDE_LAYOUTS: readonly SlideLayout[] = [
  "cover",
  "split",
  "bullets",
  "grid",
  "quote",
  "cta",
  "timeline",
  "comparison",
  "prompt-recipe",
  "stat-hero",
  "checklist",
  "diagram",
  "venn",
  "chapter",
  "pillars",
  "spread",
  "index",
  "chart",
  "funnel",
  "radar",
  "annotated-wireframe",
  "thumb-zone-map",
  "principle-card",
  "hook-matrix",
  "kill-scale-table",
  "node-flow-diagram",
  "retry-matrix",
  "storyboard-timeline",
  "cut-pacing-guide",
  "metric-delta-card",
  "before-after-delta",
  "timeline-strip",
  "score-meter",
  "image-node-graph",
  "render-progress-preview",
  "ai-model-selector",
  "aspect-ratio-guide",
  "messaging-pillars",
  "branch-node-graph",
  "video-node-graph",
  "video-branch-graph",
  "media-right",
  "media-left",
  "motion-title-block"
] as const;

export type SlideSurfaceMode = "dark" | "light" | "split-light-dark" | "split-dark-light";

export type SlideThreeOverride = "auto" | "velocity" | "discovery" | "flow" | "structure" | "none";

export type SlideUiMockupArchetype =
  | "settings-panel"
  | "chat-workspace"
  | "node-workflow"
  | "prompt-workbench"
  | "table-dashboard"
  | "creative-spaces"
  | "video-storyboard"
  | "terminal-cli"
  | "flow-canvas"
  | "agent-trace"
  | "code-artifact";

export interface SlideUiMockupItem {
  label: string;
  value?: string;
  hint?: string;
  badge?: string;
  enabled?: boolean;
  highlight?: boolean;
}

export interface SlideUiMockup {
  archetype: SlideUiMockupArchetype;
  appTitle: string;
  activeNav?: string;
  navItems?: string[];
  spotlightLabel?: string;
  items: SlideUiMockupItem[];
}

export const SLIDE_UI_MOCKUP_ARCHETYPES: readonly SlideUiMockupArchetype[] = [
  "settings-panel",
  "chat-workspace",
  "node-workflow",
  "prompt-workbench",
  "table-dashboard",
  "creative-spaces",
  "video-storyboard",
  "terminal-cli",
  "flow-canvas",
  "agent-trace",
  "code-artifact"
] as const;

export const SLIDE_THREE_OVERRIDES: readonly SlideThreeOverride[] = [
  "auto",
  "velocity",
  "discovery",
  "flow",
  "structure",
  "none"
] as const;

export type SlideSlotType =
  | "prose"
  | "hairline-list"
  | "kpi"
  | "venn"
  | "image"
  | "prompt-box"
  | "checklist"
  | "chart"
  | "funnel"
  | "radar"
  | "annotated-wireframe"
  | "thumb-zone-map"
  | "principle-card"
  | "hook-matrix"
  | "kill-scale-table"
  | "node-flow-diagram"
  | "retry-matrix"
  | "storyboard-timeline"
  | "cut-pacing-guide"
  | "metric-delta-card"
  | "before-after-delta"
  | "timeline-strip"
  | "score-meter"
  | "image-node-graph"
  | "render-progress-preview"
  | "ai-model-selector"
  | "aspect-ratio-guide"
  | "messaging-pillars"
  | "branch-node-graph"
  | "video-node-graph"
  | "video-branch-graph"
  | "media-right"
  | "media-left"
  | "motion-title-block";

export const SLIDE_SURFACE_MODES: readonly SlideSurfaceMode[] = [
  "dark",
  "light",
  "split-light-dark",
  "split-dark-light"
] as const;

export const SLIDE_SLOT_TYPES: readonly SlideSlotType[] = [
  "prose",
  "hairline-list",
  "kpi",
  "venn",
  "image",
  "prompt-box",
  "checklist",
  "chart",
  "funnel",
  "radar",
  "annotated-wireframe",
  "thumb-zone-map",
  "principle-card",
  "hook-matrix",
  "kill-scale-table",
  "node-flow-diagram",
  "retry-matrix",
  "storyboard-timeline",
  "cut-pacing-guide",
  "metric-delta-card",
  "before-after-delta",
  "timeline-strip",
  "score-meter",
  "image-node-graph",
  "render-progress-preview",
  "ai-model-selector",
  "aspect-ratio-guide",
  "messaging-pillars",
  "branch-node-graph",
  "video-node-graph",
  "video-branch-graph",
  "media-right",
  "media-left",
  "motion-title-block"
] as const;

export type SlideBlockType = SlideSlotType | "ui";

export const SLIDE_BLOCK_TYPES: readonly SlideBlockType[] = [
  "prose",
  "hairline-list",
  "kpi",
  "checklist",
  "prompt-box",
  "ui",
  "image",
  "chart",
  "funnel",
  "radar",
  "venn"
] as const;

export interface SlideBlock {
  type: SlideBlockType;
  surface?: "dark" | "light";
  title?: string;
  body?: string;
  bullets?: string[];
  callout?: string;
  image?: string;
  imagePlaceholder?: string;
  uiMockup?: SlideUiMockup;
}

export interface AcademySlide {
  id: string;
  layout: SlideLayout;
  surfaceMode?: SlideSurfaceMode;
  threePreset?: SlideThreeOverride;
  threeSeed?: string;
  leftSlot?: SlideSlotType;
  rightSlot?: SlideSlotType;
  blockMode?: "1-block" | "2-blocks";
  blocks?: SlideBlock[];
  eyebrow: string;
  title: string;
  body: string;
  bullets: string[];
  image?: string;
  images?: string[];
  imagePlaceholder?: string;
  captureInstruction?: string;
  captureUrl?: string;
  uiMockup?: SlideUiMockup;
  callout?: string;
  narrationCue?: string;
}

export type FunnelBlockKey =
  | "valueStrip"
  | "beforeAfter"
  | "visualComparison"
  | "pillars"
  | "systemShowcase"
  | "explorer"
  | "toolSpotlight"
  | "curriculum"
  | "modules"
  | "outcomes"
  | "deliverables"
  | "closingCta"
  | "faq";

export type FunnelVisibility = Record<FunnelBlockKey, boolean>;

export const FUNNEL_BLOCKS: { key: FunnelBlockKey; label: string; desc: string }[] = [
  { key: "valueStrip", label: "Value Strip", desc: "4–5 quick trust & format highlights" },
  { key: "beforeAfter", label: "Before / After Grid", desc: "6-card problem vs. solution contrast" },
  { key: "visualComparison", label: "Visual Split Proof", desc: "Side-by-side transformation visual" },
  { key: "pillars", label: "Core Method Pillars", desc: "6-card framework principles" },
  { key: "systemShowcase", label: "System Showcase", desc: "Full-width workflow or diagram frame" },
  { key: "explorer", label: "Interactive Explorer", desc: "Tabbed module & specs preview" },
  { key: "toolSpotlight", label: "Companion Tool", desc: "Included template or micro-app card" },
  { key: "curriculum", label: "Curriculum Grid", desc: "Micro-cards covering every topic" },
  { key: "modules", label: "Course Modules", desc: "3-column module cards synced with slides" },
  { key: "outcomes", label: "Target Outcomes", desc: "Outcome bullets + vertical visual" },
  { key: "deliverables", label: "Deliverables Grid", desc: "4-card breakdown of included assets" },
  { key: "closingCta", label: "Closing Offer Banner", desc: "Final conversion card & checklist" },
  { key: "faq", label: "FAQ Accordion", desc: "Objection-handling Q&A section" }
];

export const DEFAULT_FUNNEL_ORDER: FunnelBlockKey[] = FUNNEL_BLOCKS.map((b) => b.key);

export function normalizeFunnelOrder(raw?: unknown): FunnelBlockKey[] {
  const validKeys = new Set<string>(DEFAULT_FUNNEL_ORDER);
  const out: FunnelBlockKey[] = [];
  if (Array.isArray(raw)) {
    for (const k of raw) {
      if (typeof k === "string" && validKeys.has(k) && !out.includes(k as FunnelBlockKey)) {
        out.push(k as FunnelBlockKey);
      }
    }
  }
  for (const k of DEFAULT_FUNNEL_ORDER) {
    if (!out.includes(k)) out.push(k);
  }
  return out;
}

export function defaultFunnelVisibility(overrides?: Partial<Record<FunnelBlockKey, boolean>>): FunnelVisibility {
  const base: FunnelVisibility = {
    valueStrip: true,
    beforeAfter: true,
    visualComparison: true,
    pillars: true,
    systemShowcase: true,
    explorer: true,
    toolSpotlight: true,
    curriculum: true,
    modules: true,
    outcomes: true,
    deliverables: true,
    closingCta: true,
    faq: true
  };
  if (overrides && typeof overrides === "object") {
    for (const { key } of FUNNEL_BLOCKS) {
      if (typeof overrides[key] === "boolean") {
        base[key] = overrides[key] as boolean;
      }
    }
  }
  return base;
}

export interface CourseFunnelData {
  valueStrip: string[];
  beforeAfter: {
    eyebrow: string;
    title: string;
    subtitle: string;
    beforeItems: { title: string; body: string }[];
    afterItems: { title: string; body: string }[];
  };
  visualComparison: {
    eyebrow: string;
    title: string;
    body: string;
    beforeLabel: string;
    afterLabel: string;
    image: string;
    beforeImage?: string;
    afterImage?: string;
  };
  pillars: {
    eyebrow: string;
    title: string;
    subtitle: string;
    items: { title: string; body: string }[];
  };
  systemShowcase: {
    eyebrow: string;
    title: string;
    subtitle: string;
    image: string;
    caption: string;
  };
  explorer: {
    eyebrow: string;
    title: string;
    subtitle: string;
    tabs: {
      label: string;
      title: string;
      body: string;
      image: string;
      specs: { label: string; value: string }[];
    }[];
  };
  curriculum: {
    eyebrow: string;
    title: string;
    subtitle: string;
    modules: { tag: string; title: string; body: string }[];
  };
  outcomes: {
    eyebrow: string;
    title: string;
    subtitle: string;
    image: string;
    bullets: { title: string; body: string }[];
  };
  deliverables: {
    eyebrow: string;
    title: string;
    items: { badge: string; title: string; body: string }[];
  };
  closingCta: {
    eyebrow: string;
    title: string;
    body: string;
    checklist: string[];
    image: string;
  };
}

export type CourseThemePreset =
  | "obsidian-editorial"
  | "neon-blueprint"
  | "studio-light"
  | "executive-minimal";

export type CourseArchetype =
  | "image-generation"
  | "video-generation"
  | "automations"
  | "creative-strategy"
  | "ai-marketing"
  | "ai-web-design";

export interface CourseArchetypeMeta {
  id: CourseArchetype;
  name: string;
  badge: string;
  tagline: string;
  heroStyle: string;
  specializedSections: string[];
  slideFocus: string;
}

export const COURSE_ARCHETYPES: CourseArchetypeMeta[] = [
  {
    id: "image-generation",
    name: "Image Generation",
    badge: "Visual AI",
    tagline: "Prompt-to-image showcase hero, style consistency grid, before/after comparison, and visual prompt recipes.",
    heroStyle: "Visual Split & Prompt Output Showcase",
    specializedSections: ["Prompt Anatomy", "Style Consistency Grid", "Before & After", "Gallery Showcase"],
    slideFocus: "prompt-recipe, split visual comparisons, style parameter grids",
  },
  {
    id: "video-generation",
    name: "Video Generation",
    badge: "Motion AI",
    tagline: "Motion reel hero, storyboard pipeline, camera & physics controls, and frame-to-video workflow.",
    heroStyle: "Motion Reel & Storyboard Frame Hero",
    specializedSections: ["Storyboard Pipeline", "Camera & Motion Controls", "Frame-to-Video Workflow", "Production Comparison"],
    slideFocus: "timeline storyboards, motion control breakdowns, frame-by-frame recipes",
  },
  {
    id: "automations",
    name: "Automations & Workflows",
    badge: "Systems AI",
    tagline: "Interactive node-flow hero, trigger-to-output blueprint, integration stack matrix, and ROI time-saved breakdown.",
    heroStyle: "Node Blueprint & ROI Metric Hero",
    specializedSections: ["Trigger-to-Output Blueprint", "Integrations Matrix", "ROI & Time Saved", "Live Workflow Walkthrough"],
    slideFocus: "diagram node flows, funnel/architecture charts, checklist & system specs",
  },
  {
    id: "creative-strategy",
    name: "Creative Strategy / General",
    badge: "Editorial",
    tagline: "Signature Adaptif editorial hero, strategic pillars, interactive curriculum explorer, and executive takeaways.",
    heroStyle: "Editorial Value & Curriculum Hero",
    specializedSections: ["Value Strip", "Strategic Pillars", "Curriculum Explorer", "Executive Outcomes"],
    slideFocus: "pillars, venn/radar frameworks, editorial spreads, strategic timelines",
  },
  {
    id: "ai-marketing",
    name: "AI Ads & Marketing",
    badge: "Growth AI",
    tagline: "Performance metric hero, creative testing matrix, ad funnel breakdowns, and ROAS optimization playbooks.",
    heroStyle: "Performance Metric & Ad Creative Hero",
    specializedSections: ["ROAS Benchmarks", "Creative Testing Matrix", "Funnel Architecture", "Hook & Script Bank"],
    slideFocus: "funnel diagrams, stat-hero metrics, chart benchmarks, before/after ad comparisons",
  },
  {
    id: "ai-web-design",
    name: "AI Web & Product Design",
    badge: "Product AI",
    tagline: "UI showcase hero, design system anatomy, rapid prototyping workflow, and shipping checklist.",
    heroStyle: "Interactive UI & Design System Hero",
    specializedSections: ["Design System Anatomy", "UI Prototyping Flow", "Component Specs", "Launch QA Checklist"],
    slideFocus: "split UI mockups, grid component systems, diagram flows, launch checklists",
  },
];

export const COURSE_THEME_PRESETS: {
  id: CourseThemePreset;
  name: string;
  tagline: string;
  bg: string;
  surface: string;
  accent: string;
  text: string;
}[] = [
  {
    id: "obsidian-editorial",
    name: "Obsidian Editorial",
    tagline: "Signature Adaptif dark obsidian with crisp cyan accents.",
    bg: "#050a14",
    surface: "#0b1322",
    accent: "#10b3f0",
    text: "#f4f7fb",
  },
  {
    id: "neon-blueprint",
    name: "Neon Blueprint",
    tagline: "Technical blueprint grid for software & AI workflows.",
    bg: "#040d18",
    surface: "#081729",
    accent: "#22d3ee",
    text: "#ecfeff",
  },
  {
    id: "studio-light",
    name: "Studio Light",
    tagline: "High-contrast editorial light deck & landing.",
    bg: "#f8fafc",
    surface: "#ffffff",
    accent: "#0284c7",
    text: "#0f172a",
  },
  {
    id: "executive-minimal",
    name: "Executive Minimal",
    tagline: "Warm charcoal & ivory typography for leadership playbooks.",
    bg: "#0c0e12",
    surface: "#151921",
    accent: "#38bdf8",
    text: "#f1f5f9",
  },
];

export interface AcademyLandingData {
  heroBadge: string;
  readTime: string;
  audience: string;
  takeaways: string[];
  faq: { q: string; a: string }[];
  themePreset?: CourseThemePreset;
  archetype?: CourseArchetype;
  funnelVisibility?: FunnelVisibility;
  funnelOrder?: FunnelBlockKey[];
  funnel?: Partial<CourseFunnelData>;
  customPdfUrl?: string;
  activeDeckSource?: "native" | "pdf";
  customModules?: { tag: string; title: string; body: string }[];
  heroSignal1?: string;
  heroSignal2?: string;
  heroGallery?: { label: string; image: string }[];
  upsell?: UpsellConfig;
  titleEs?: string;
  slidesEs?: AcademySlide[];
}

export interface AcademyItem {
  id: string;
  slug: string;
  kind: AcademyKind;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  coverImage: string;
  status: AcademyStatus;
  publishAt: string | null;
  priceLabel: string;
  stripeCheckoutUrl: string;
  shopifyVariantId: string;
  accessMode: CourseAccessMode;
  toolName: string;
  toolType: string;
  toolUrl: string;
  landingData: AcademyLandingData;
  slides: AcademySlide[];
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface SlideThemeConfig {
  borderRadius: number;
  accentColor: string;
  cardOpacity: number;
  titleScale: number;
}

export const DEFAULT_SLIDE_THEME_CONFIG: SlideThemeConfig = {
  borderRadius: 14,
  accentColor: "#48C8FF",
  cardOpacity: 0.65,
  titleScale: 1
};

export function normalizeSlideThemeConfig(raw?: Partial<SlideThemeConfig> | null): SlideThemeConfig {
  const r = Number(raw?.borderRadius);
  const o = Number(raw?.cardOpacity);
  const s = Number(raw?.titleScale);
  const accent = typeof raw?.accentColor === "string" && /^#[0-9a-fA-F]{6}$/.test(raw.accentColor.trim())
    ? raw.accentColor.trim()
    : DEFAULT_SLIDE_THEME_CONFIG.accentColor;
  return {
    borderRadius: Number.isFinite(r) ? Math.min(28, Math.max(4, Math.round(r))) : DEFAULT_SLIDE_THEME_CONFIG.borderRadius,
    accentColor: accent,
    cardOpacity: Number.isFinite(o) ? Math.min(0.95, Math.max(0.35, Math.round(o * 100) / 100)) : DEFAULT_SLIDE_THEME_CONFIG.cardOpacity,
    titleScale: Number.isFinite(s) ? Math.min(1.25, Math.max(0.85, Math.round(s * 100) / 100)) : DEFAULT_SLIDE_THEME_CONFIG.titleScale
  };
}

export interface AcademySettings {
  defaultCourseAccessMode: CourseAccessMode;
  hasStripeWebhookSecret: boolean;
  aiProvider: "gemini" | "openai";
  hasAiApiKey: boolean;
  slideThemeConfig: SlideThemeConfig;
  defaultFunnelOrder: FunnelBlockKey[];
  defaultFunnelVisibility: FunnelVisibility;
}

function getDatabaseUrl(): string | undefined {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    import.meta.env.DATABASE_URL ||
    import.meta.env.POSTGRES_URL
  );
}

function getSql() {
  const url = getDatabaseUrl();
  if (!url) {
    throw new Error("Missing DATABASE_URL / POSTGRES_URL environment variable.");
  }
  return neon(url);
}

let schemaReadyPromise: Promise<void> | null = null;

const SEED_GUIDE: Omit<AcademyItem, "createdAt" | "updatedAt"> = {
  id: "guide-ai-creative-velocity",
  slug: "ai-creative-velocity-playbook",
  kind: "guide",
  title: "The AI Creative Velocity Playbook",
  subtitle: "How modern creative teams cut concept-to-launch time by 70% without sacrificing craft.",
  description:
    "A practical, no-fluff framework covering briefing, AI-assisted concepting, art direction guardrails, and rapid iteration loops.",
  category: "AI Workflows",
  coverImage: "/images/why-us/ai-excellence.jpg",
  status: "published",
  publishAt: null,
  priceLabel: "Free",
  stripeCheckoutUrl: "",
  shopifyVariantId: "",
  accessMode: "open",
  toolName: "",
  toolType: "",
  toolUrl: "",
  landingData: {
    heroBadge: "Free Tactical Guide",
    readTime: "12 min read · 6 slides",
    audience: "Creative Directors, Founders & Marketing Leads",
    takeaways: [
      "Structure creative briefs so AI outputs stay 100% on-brand",
      "Build a 3-stage human-in-the-loop review pipeline",
      "Ship multi-channel ad variations in hours instead of weeks",
      "Avoid the most common visual consistency traps"
    ],
    faq: [
      {
        q: "Who is this guide for?",
        a: "Teams and founders who want repeatable, high-craft creative output using AI without generic results."
      },
      {
        q: "Can I download it as a PDF?",
        a: "Yes. Enter your name and email below to unlock the online slide viewer and instant PDF download."
      }
    ]
  },
  slides: [
    {
      id: "s1",
      layout: "cover",
      eyebrow: "Adaptif Academy · Free Guide",
      title: "The AI Creative Velocity Playbook",
      body: "How modern brand teams ship 3x more high-craft campaigns without bloating headcount.",
      bullets: ["Framework", "Guardrails", "Production Loop"]
    },
    {
      id: "s2",
      layout: "bullets",
      eyebrow: "01 · The Bottleneck",
      title: "Why most AI creative workflows stall",
      body: "Speed without direction just produces more revisions. The real leverage is upstream.",
      bullets: [
        "Vague briefs force endless prompt roulette",
        "Disconnected tools break brand typography and color",
        "No standardized QA gate before assets reach stakeholders"
      ],
      callout: "Fix the brief and the system — the prompts become 10x simpler."
    },
    {
      id: "s3",
      layout: "grid",
      eyebrow: "02 · The 3-Stage Engine",
      title: "Concept → System → Scale",
      body: "Separate exploration from production so every stage has clear ownership.",
      bullets: [
        "Stage 1: Human-led creative direction & moodboards",
        "Stage 2: AI-assisted layout & copy variations",
        "Stage 3: Automated resizing & channel adaptation",
        "Stage 4: Senior design polish before launch"
      ]
    },
    {
      id: "s4",
      layout: "quote",
      eyebrow: "Core Principle",
      title: "AI should multiply your taste, not replace it.",
      body: "Use AI to explore 20 directions in 15 minutes, then apply human judgment to refine the winning 10%.",
      bullets: []
    },
    {
      id: "s5",
      layout: "cta",
      eyebrow: "Ready to scale?",
      title: "Plug Adaptif into your creative workflow",
      body: "Get a dedicated creative team + AI velocity in one flat monthly subscription.",
      bullets: ["1–2 day turnarounds", "Unlimited requests & revisions", "Senior design + AI engineering"]
    }
  ],
  sortOrder: 1
};

const SEED_COURSE: Omit<AcademyItem, "createdAt" | "updatedAt"> = {
  id: "course-obsidian-brand-systems",
  slug: "high-converting-brand-systems-with-ai",
  kind: "course",
  title: "High-Converting Brand Systems with AI",
  subtitle: "Build cohesive visual identities, ad engines, and interactive web assets in 48 hours.",
  description:
    "An end-to-end production system including step-by-step slides, downloadable PDF handbook, and a ready-to-use Magnific & Figma prompt kit.",
  category: "Brand & Design Systems",
  coverImage: "/images/why-us/our-technology.jpg",
  status: "published",
  publishAt: null,
  priceLabel: "$49",
  stripeCheckoutUrl: "https://buy.stripe.com/test_example",
  shopifyVariantId: "",
  accessMode: "stripe_webhook",
  toolName: "Adaptif Prompt & Token Kit",
  toolType: "Template + Micro-App",
  toolUrl: "https://adaptif-web.vercel.app",
  landingData: {
    heroBadge: "Pro Course + Companion Kit",
    readTime: "45 min deep-dive · PDF + Online Deck",
    audience: "Designers, Brand Builders & Studio Operators",
    takeaways: [
      "Complete token-first brand architecture for web & social",
      "Exact Magnific & image-gen recipes for studio-grade lighting",
      "Component checklist for high-converting SaaS landing pages",
      "Includes the Adaptif Prompt & Token Kit ready to duplicate"
    ],
    faq: [
      {
        q: "Are there modules or quizzes to complete?",
        a: "No fluff or locked modules. You get immediate access to the complete online slide deck, downloadable PDF, and companion tool."
      },
      {
        q: "What format is the PDF?",
        a: "High-resolution 16:9 vector PDF with selectable text, matching the online slide deck pixel-for-pixel."
      }
    ]
  },
  slides: [
    {
      id: "c1",
      layout: "cover",
      eyebrow: "Adaptif Academy · Pro Course",
      title: "High-Converting Brand Systems with AI",
      body: "From raw positioning to a luminous, cohesive visual system in 48 hours.",
      bullets: ["Token Architecture", "AI Art Direction", "Companion Kit"]
    },
    {
      id: "c2",
      layout: "split",
      eyebrow: "01 · Foundation",
      title: "Design tokens before pixels",
      body: "Locking your surface hierarchy, specular borders, and type scale first prevents AI drift across deliverables.",
      bullets: [
        "Define 1 void, 3 surface elevations, and 1 primary accent",
        "Pair a geometric sans with an editorial serif for contrast",
        "Standardize card radius, bevel highlights, and spacing"
      ],
      callout: "Included in your Companion Kit: copy-paste CSS & Figma variables."
    },
    {
      id: "c3",
      layout: "bullets",
      eyebrow: "02 · Visual Engine",
      title: "Consistent AI imagery at scale",
      body: "How to direct lighting, camera angle, and material finish across 50+ brand assets.",
      bullets: [
        "Use a fixed lighting & material suffix in every prompt",
        "Upscale & refine textures with Magnific presets",
        "Composite UI screenshots inside obsidian glass frames"
      ]
    },
    {
      id: "c4",
      layout: "cta",
      eyebrow: "Companion Tool Included",
      title: "Launch the Adaptif Prompt & Token Kit",
      body: "Use the included template & micro-app link from your course dashboard to generate your next brand system.",
      bullets: ["Full PDF Handbook", "Online Slide Deck", "Companion Template"]
    }
  ],
  sortOrder: 2
};

export async function ensureAcademySchema(): Promise<void> {
  if (schemaReadyPromise) return schemaReadyPromise;

  schemaReadyPromise = (async () => {
    const sql = getSql();

    await sql`
      CREATE TABLE IF NOT EXISTS academy_items (
        id TEXT PRIMARY KEY,
        slug TEXT UNIQUE NOT NULL,
        kind TEXT NOT NULL DEFAULT 'guide',
        title TEXT NOT NULL,
        subtitle TEXT NOT NULL DEFAULT '',
        description TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL DEFAULT 'AI Workflows',
        cover_image TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'draft',
        publish_at TIMESTAMPTZ NULL,
        price_label TEXT NOT NULL DEFAULT '',
        stripe_checkout_url TEXT NOT NULL DEFAULT '',
        shopify_variant_id TEXT NOT NULL DEFAULT '',
        access_mode TEXT NOT NULL DEFAULT 'stripe_webhook',
        tool_name TEXT NOT NULL DEFAULT '',
        tool_type TEXT NOT NULL DEFAULT '',
        tool_url TEXT NOT NULL DEFAULT '',
        landing_data JSONB NOT NULL DEFAULT '{}'::jsonb,
        slides JSONB NOT NULL DEFAULT '[]'::jsonb,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      ALTER TABLE academy_items
      ADD COLUMN IF NOT EXISTS shopify_variant_id TEXT NOT NULL DEFAULT ''
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS academy_leads (
        id TEXT PRIMARY KEY,
        item_id TEXT NOT NULL,
        item_slug TEXT NOT NULL,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS academy_settings (
        id INTEGER PRIMARY KEY DEFAULT 1,
        default_course_access_mode TEXT NOT NULL DEFAULT 'stripe_webhook',
        stripe_webhook_secret TEXT NOT NULL DEFAULT '',
        ai_provider TEXT NOT NULL DEFAULT 'gemini',
        ai_api_key TEXT NOT NULL DEFAULT '',
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      ALTER TABLE academy_settings
      ADD COLUMN IF NOT EXISTS ai_provider TEXT NOT NULL DEFAULT 'gemini'
    `;

    await sql`
      ALTER TABLE academy_settings
      ADD COLUMN IF NOT EXISTS ai_api_key TEXT NOT NULL DEFAULT ''
    `;

    await sql`
      ALTER TABLE academy_settings
      ADD COLUMN IF NOT EXISTS slide_theme_config JSONB NOT NULL DEFAULT '{}'::jsonb
    `;

    await sql`
      ALTER TABLE academy_settings
      ADD COLUMN IF NOT EXISTS landing_layout_config JSONB NOT NULL DEFAULT '{}'::jsonb
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS academy_access_tokens (
        token TEXT PRIMARY KEY,
        item_id TEXT NOT NULL,
        email TEXT NOT NULL DEFAULT '',
        source TEXT NOT NULL DEFAULT 'guide_lead',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      INSERT INTO academy_settings (id, default_course_access_mode, stripe_webhook_secret)
      VALUES (1, 'stripe_webhook', '')
      ON CONFLICT (id) DO NOTHING
    `;

    const countRows = await sql`SELECT COUNT(*)::int AS count FROM academy_items`;
    if (Number(countRows[0]?.count ?? 0) === 0) {
      for (const item of [SEED_GUIDE, SEED_COURSE]) {
        await sql`
          INSERT INTO academy_items (
            id, slug, kind, title, subtitle, description, category, cover_image,
            status, publish_at, price_label, stripe_checkout_url, access_mode,
            tool_name, tool_type, tool_url, landing_data, slides, sort_order
          ) VALUES (
            ${item.id},
            ${item.slug},
            ${item.kind},
            ${item.title},
            ${item.subtitle},
            ${item.description},
            ${item.category},
            ${item.coverImage},
            ${item.status},
            ${item.publishAt},
            ${item.priceLabel},
            ${item.stripeCheckoutUrl},
            ${item.accessMode},
            ${item.toolName},
            ${item.toolType},
            ${item.toolUrl},
            ${JSON.stringify(item.landingData)}::jsonb,
            ${JSON.stringify(item.slides)}::jsonb,
            ${item.sortOrder}
          )
          ON CONFLICT (id) DO NOTHING
        `;
      }
    }
  })().catch((err) => {
    schemaReadyPromise = null;
    throw err;
  });

  return schemaReadyPromise;
}

function mapItem(row: Record<string, any>): AcademyItem {
  const landingRaw = row.landing_data && typeof row.landing_data === "object" ? row.landing_data : {};
  const slidesRaw = Array.isArray(row.slides) ? row.slides : [];

  return {
    id: String(row.id),
    slug: String(row.slug),
    kind: row.kind === "course" ? "course" : "guide",
    title: String(row.title ?? ""),
    subtitle: String(row.subtitle ?? ""),
    description: String(row.description ?? ""),
    category: String(row.category ?? "AI Workflows"),
    coverImage: String(row.cover_image ?? ""),
    status:
      row.status === "published" || row.status === "scheduled" ? row.status : "draft",
    publishAt: row.publish_at ? new Date(row.publish_at).toISOString() : null,
    priceLabel: String(row.price_label ?? ""),
    stripeCheckoutUrl: String(row.stripe_checkout_url ?? ""),
    shopifyVariantId: String(row.shopify_variant_id ?? ""),
    accessMode:
      row.access_mode === "checkout_redirect" || row.access_mode === "open"
        ? row.access_mode
        : "stripe_webhook",
    toolName: String(row.tool_name ?? ""),
    toolType: String(row.tool_type ?? ""),
    toolUrl: String(row.tool_url ?? ""),
    landingData: {
      heroBadge: String(landingRaw.heroBadge ?? (row.kind === "course" ? "Pro Course" : "Free Guide")),
      readTime: String(landingRaw.readTime ?? ""),
      audience: String(landingRaw.audience ?? ""),
      takeaways: Array.isArray(landingRaw.takeaways) ? landingRaw.takeaways.map(String) : [],
      faq: Array.isArray(landingRaw.faq)
        ? landingRaw.faq.map((f: any) => ({ q: String(f?.q ?? ""), a: String(f?.a ?? "") }))
        : [],
      themePreset:
        typeof landingRaw.themePreset === "string" && landingRaw.themePreset.trim()
          ? (landingRaw.themePreset.trim() as CourseThemePreset)
          : undefined,
      archetype:
        typeof landingRaw.archetype === "string" && landingRaw.archetype.trim()
          ? (landingRaw.archetype.trim() as CourseArchetype)
          : undefined,
      funnelVisibility: defaultFunnelVisibility(landingRaw.funnelVisibility),
      funnelOrder: Array.isArray(landingRaw.funnelOrder) ? landingRaw.funnelOrder : undefined,
      funnel: landingRaw.funnel && typeof landingRaw.funnel === "object" ? landingRaw.funnel : undefined,
      activeDeckSource:
        landingRaw.activeDeckSource === "pdf" || landingRaw.activeDeckSource === "native"
          ? landingRaw.activeDeckSource
          : undefined,
      customPdfUrl:
        typeof landingRaw.customPdfUrl === "string" && landingRaw.customPdfUrl.trim()
          ? landingRaw.customPdfUrl.trim()
          : undefined,
      customModules: Array.isArray(landingRaw.customModules)
        ? landingRaw.customModules.map((m: any) => ({
            tag: String(m?.tag ?? "Module"),
            title: String(m?.title ?? ""),
            body: String(m?.body ?? "")
          }))
        : undefined,
      heroSignal1: typeof landingRaw.heroSignal1 === "string" ? landingRaw.heroSignal1 : undefined,
      heroSignal2: typeof landingRaw.heroSignal2 === "string" ? landingRaw.heroSignal2 : undefined,
      heroGallery: Array.isArray(landingRaw.heroGallery)
        ? landingRaw.heroGallery.map((g: any) => ({
            label: String(g?.label ?? "VIEW"),
            image: String(g?.image ?? "")
          }))
        : undefined,
      titleEs: typeof landingRaw.titleEs === "string" ? landingRaw.titleEs : undefined,
      slidesEs: Array.isArray(landingRaw.slidesEs) ? normalizeSlidesArray(landingRaw.slidesEs) : undefined,
      ...(typeof landingRaw.accentColor === "string" ? { accentColor: landingRaw.accentColor } : {}),
      ...(landingRaw.qualityReport && typeof landingRaw.qualityReport === "object" ? { qualityReport: landingRaw.qualityReport } : {}),
      ...(landingRaw.archImages && typeof landingRaw.archImages === "object" ? { archImages: landingRaw.archImages } : {}),
      ...(landingRaw.freshness && typeof landingRaw.freshness === "object" ? { freshness: landingRaw.freshness } : {}),
      ...(landingRaw.upsell && typeof landingRaw.upsell === "object" ? { upsell: landingRaw.upsell } : {}),
    } as AcademyLandingData,
    slides: normalizeSlidesArray(slidesRaw),
    sortOrder: Number(row.sort_order ?? 0),
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString()
  };
}

function normalizeSlidesArray(raw: unknown): AcademySlide[] {
  const slidesRaw = Array.isArray(raw) ? raw : [];
  return slidesRaw.map((s: any, idx: number) => ({
      id: String(s?.id ?? `slide-${idx + 1}`),
      layout: ((SLIDE_LAYOUTS as readonly string[]).includes(s?.layout)
        ? s.layout
        : "bullets") as SlideLayout,
      surfaceMode: (SLIDE_SURFACE_MODES as readonly string[]).includes(s?.surfaceMode)
        ? (s.surfaceMode as SlideSurfaceMode)
        : undefined,
      threePreset: (SLIDE_THREE_OVERRIDES as readonly string[]).includes(s?.threePreset)
        ? (s.threePreset as SlideThreeOverride)
        : undefined,
      threeSeed: s?.threeSeed ? String(s.threeSeed) : undefined,
      leftSlot: (SLIDE_SLOT_TYPES as readonly string[]).includes(s?.leftSlot)
        ? (s.leftSlot as SlideSlotType)
        : undefined,
      rightSlot: (SLIDE_SLOT_TYPES as readonly string[]).includes(s?.rightSlot)
        ? (s.rightSlot as SlideSlotType)
        : undefined,
      eyebrow: String(s?.eyebrow ?? ""),
      title: String(s?.title ?? ""),
      body: String(s?.body ?? ""),
      bullets: Array.isArray(s?.bullets) ? s.bullets.map(String) : [],
      image: s?.image ? String(s.image) : undefined,
      imagePlaceholder: s?.imagePlaceholder ? String(s.imagePlaceholder) : undefined,
      captureInstruction: s?.captureInstruction ? String(s.captureInstruction) : undefined,
      captureUrl: s?.captureUrl ? String(s.captureUrl) : undefined,
      uiMockup:
        s?.uiMockup &&
        typeof s.uiMockup === "object" &&
        (SLIDE_UI_MOCKUP_ARCHETYPES as readonly string[]).includes(String(s.uiMockup.archetype))
          ? {
              archetype: s.uiMockup.archetype as SlideUiMockupArchetype,
              appTitle: String(s.uiMockup.appTitle ?? "Workspace"),
              activeNav: s.uiMockup.activeNav ? String(s.uiMockup.activeNav) : undefined,
              navItems: Array.isArray(s.uiMockup.navItems) ? s.uiMockup.navItems.map(String).slice(0, 5) : undefined,
              spotlightLabel: s.uiMockup.spotlightLabel ? String(s.uiMockup.spotlightLabel) : undefined,
              items: Array.isArray(s.uiMockup.items)
                ? s.uiMockup.items.slice(0, 5).map((it: any) => ({
                    label: String(it?.label ?? ""),
                    value: it?.value !== undefined ? String(it.value) : undefined,
                    hint: it?.hint ? String(it.hint) : undefined,
                    badge: it?.badge ? String(it.badge) : undefined,
                    enabled: typeof it?.enabled === "boolean" ? it.enabled : undefined,
                    highlight: Boolean(it?.highlight)
                  }))
                : []
            }
          : undefined,
      callout: s?.callout ? String(s.callout) : undefined,
      narrationCue: s?.narrationCue ? String(s.narrationCue) : undefined,
      blockMode:
        s?.blockMode === "1-block" || s?.blockMode === "2-blocks"
          ? (s.blockMode as "1-block" | "2-blocks")
          : undefined,
      blocks: Array.isArray(s?.blocks)
        ? s.blocks.slice(0, 2).map((b: any) => ({
            type: (SLIDE_BLOCK_TYPES as readonly string[]).includes(b?.type)
              ? (b.type as SlideBlockType)
              : "prose",
            surface: b?.surface === "light" || b?.surface === "dark" ? b.surface : undefined,
            title: b?.title !== undefined ? String(b.title) : undefined,
            body: b?.body !== undefined ? String(b.body) : undefined,
            bullets: Array.isArray(b?.bullets) ? b.bullets.map(String) : undefined,
            callout: b?.callout !== undefined ? String(b.callout) : undefined,
            image: b?.image ? String(b.image) : undefined,
            imagePlaceholder: b?.imagePlaceholder ? String(b.imagePlaceholder) : undefined,
            uiMockup:
              b?.uiMockup &&
              typeof b.uiMockup === "object" &&
              (SLIDE_UI_MOCKUP_ARCHETYPES as readonly string[]).includes(String(b.uiMockup.archetype))
                ? {
                    archetype: b.uiMockup.archetype as SlideUiMockupArchetype,
                    appTitle: String(b.uiMockup.appTitle ?? "Workspace"),
                    activeNav: b.uiMockup.activeNav ? String(b.uiMockup.activeNav) : undefined,
                    navItems: Array.isArray(b.uiMockup.navItems) ? b.uiMockup.navItems.map(String).slice(0, 5) : undefined,
                    spotlightLabel: b.uiMockup.spotlightLabel ? String(b.uiMockup.spotlightLabel) : undefined,
                    items: Array.isArray(b.uiMockup.items)
                      ? b.uiMockup.items.slice(0, 5).map((it: any) => ({
                          label: String(it?.label ?? ""),
                          value: it?.value !== undefined ? String(it.value) : undefined,
                          hint: it?.hint ? String(it.hint) : undefined,
                          badge: it?.badge ? String(it.badge) : undefined,
                          enabled: typeof it?.enabled === "boolean" ? it.enabled : undefined,
                          highlight: Boolean(it?.highlight)
                        }))
                      : []
                  }
                : undefined
          }))
        : undefined
    }));
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || `item-${Date.now()}`;
}

export async function listAcademyItems(options: {
  kind?: AcademyKind;
  includeUnpublished?: boolean;
} = {}): Promise<AcademyItem[]> {
  await ensureAcademySchema();
  const sql = getSql();

  const rows = options.includeUnpublished
    ? options.kind
      ? await sql`
          SELECT * FROM academy_items
          WHERE kind = ${options.kind}
          ORDER BY sort_order ASC, created_at DESC
        `
      : await sql`
          SELECT * FROM academy_items
          ORDER BY sort_order ASC, created_at DESC
        `
    : options.kind
      ? await sql`
          SELECT * FROM academy_items
          WHERE kind = ${options.kind}
            AND (status = 'published' OR (status = 'scheduled' AND publish_at <= NOW()))
          ORDER BY sort_order ASC, created_at DESC
        `
      : await sql`
          SELECT * FROM academy_items
          WHERE status = 'published' OR (status = 'scheduled' AND publish_at <= NOW())
          ORDER BY sort_order ASC, created_at DESC
        `;

  return rows.map(mapItem);
}

export async function getAcademyItemBySlug(
  slug: string,
  kind?: AcademyKind,
  includeUnpublished = false
): Promise<AcademyItem | null> {
  await ensureAcademySchema();
  const sql = getSql();

  const rows = includeUnpublished
    ? kind
      ? await sql`SELECT * FROM academy_items WHERE slug = ${slug} AND kind = ${kind} LIMIT 1`
      : await sql`SELECT * FROM academy_items WHERE slug = ${slug} LIMIT 1`
    : kind
      ? await sql`
          SELECT * FROM academy_items
          WHERE slug = ${slug} AND kind = ${kind}
            AND (status = 'published' OR (status = 'scheduled' AND publish_at <= NOW()))
          LIMIT 1
        `
      : await sql`
          SELECT * FROM academy_items
          WHERE slug = ${slug}
            AND (status = 'published' OR (status = 'scheduled' AND publish_at <= NOW()))
          LIMIT 1
        `;

  return rows[0] ? mapItem(rows[0]) : null;
}

export async function getAcademyItemById(id: string): Promise<AcademyItem | null> {
  await ensureAcademySchema();
  const sql = getSql();
  const rows = await sql`SELECT * FROM academy_items WHERE id = ${id} LIMIT 1`;
  return rows[0] ? mapItem(rows[0]) : null;
}

export async function createAcademyItem(
  input: Partial<AcademyItem> & { title: string; kind: AcademyKind }
): Promise<AcademyItem> {
  await ensureAcademySchema();
  const sql = getSql();

  const baseSlug = slugify(input.slug || input.title);
  const id = input.id || `${input.kind}-${baseSlug}-${crypto.randomBytes(2).toString("hex")}`;
  const existing = await sql`SELECT 1 FROM academy_items WHERE slug = ${baseSlug} LIMIT 1`;
  const slug = existing.length > 0 ? `${baseSlug}-${crypto.randomBytes(2).toString("hex")}` : baseSlug;

  const rows = await sql`
    INSERT INTO academy_items (
      id, slug, kind, title, subtitle, description, category, cover_image,
      status, publish_at, price_label, stripe_checkout_url, shopify_variant_id, access_mode,
      tool_name, tool_type, tool_url, landing_data, slides, sort_order
    ) VALUES (
      ${id},
      ${slug},
      ${input.kind},
      ${input.title},
      ${input.subtitle ?? ""},
      ${input.description ?? ""},
      ${input.category ?? "AI Workflows"},
      ${input.coverImage ?? ""},
      ${input.status ?? "draft"},
      ${input.publishAt ?? null},
      ${input.priceLabel ?? (input.kind === "guide" ? "Free" : "$49")},
      ${input.stripeCheckoutUrl ?? ""},
      ${input.shopifyVariantId ?? ""},
      ${input.accessMode ?? (input.kind === "guide" ? "open" : "stripe_webhook")},
      ${input.toolName ?? ""},
      ${input.toolType ?? ""},
      ${input.toolUrl ?? ""},
      ${JSON.stringify(input.landingData ?? { heroBadge: input.kind === "course" ? "Pro Course" : "Free Guide", readTime: "", audience: "", takeaways: [], faq: [] })}::jsonb,
      ${JSON.stringify(input.slides ?? [])}::jsonb,
      ${input.sortOrder ?? 0}
    )
    RETURNING *
  `;

  return mapItem(rows[0]);
}

export async function updateAcademyItem(
  id: string,
  patch: Partial<AcademyItem>
): Promise<AcademyItem | null> {
  await ensureAcademySchema();
  const existing = await getAcademyItemById(id);
  if (!existing) return null;

  const sql = getSql();
  const nextSlug = patch.slug ? slugify(patch.slug) : existing.slug;

  const mergedLandingData = patch.landingData
    ? { ...existing.landingData, ...patch.landingData }
    : existing.landingData;

  const rows = await sql`
    UPDATE academy_items SET
      slug = ${nextSlug},
      kind = ${patch.kind ?? existing.kind},
      title = ${patch.title ?? existing.title},
      subtitle = ${patch.subtitle ?? existing.subtitle},
      description = ${patch.description ?? existing.description},
      category = ${patch.category ?? existing.category},
      cover_image = ${patch.coverImage ?? existing.coverImage},
      status = ${patch.status ?? existing.status},
      publish_at = ${patch.publishAt !== undefined ? patch.publishAt : existing.publishAt},
      price_label = ${patch.priceLabel ?? existing.priceLabel},
      stripe_checkout_url = ${patch.stripeCheckoutUrl ?? existing.stripeCheckoutUrl},
      shopify_variant_id = ${patch.shopifyVariantId ?? existing.shopifyVariantId},
      access_mode = ${patch.accessMode ?? existing.accessMode},
      tool_name = ${patch.toolName ?? existing.toolName},
      tool_type = ${patch.toolType ?? existing.toolType},
      tool_url = ${patch.toolUrl ?? existing.toolUrl},
      landing_data = ${JSON.stringify(mergedLandingData)}::jsonb,
      slides = ${JSON.stringify(patch.slides ?? existing.slides)}::jsonb,
      sort_order = ${patch.sortOrder ?? existing.sortOrder},
      updated_at = NOW()
    WHERE id = ${id}
    RETURNING *
  `;

  return rows[0] ? mapItem(rows[0]) : null;
}

export async function deleteAcademyItem(id: string): Promise<boolean> {
  await ensureAcademySchema();
  const sql = getSql();
  const rows = await sql`DELETE FROM academy_items WHERE id = ${id} RETURNING id`;
  return rows.length > 0;
}

export async function getAcademySettings(): Promise<AcademySettings> {
  await ensureAcademySchema();
  const sql = getSql();
  const rows = await sql`
    SELECT default_course_access_mode, stripe_webhook_secret, ai_provider, ai_api_key, slide_theme_config, landing_layout_config
    FROM academy_settings WHERE id = 1 LIMIT 1
  `;
  const row = rows[0] ?? {};
  const mode =
    row.default_course_access_mode === "checkout_redirect" || row.default_course_access_mode === "open"
      ? row.default_course_access_mode
      : "stripe_webhook";
  const envKey = process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || "";
  const landingCfg =
    row.landing_layout_config && typeof row.landing_layout_config === "object"
      ? row.landing_layout_config
      : {};
  return {
    defaultCourseAccessMode: mode,
    hasStripeWebhookSecret: Boolean(row.stripe_webhook_secret),
    aiProvider: row.ai_provider === "openai" ? "openai" : "gemini",
    hasAiApiKey: Boolean(row.ai_api_key || envKey),
    slideThemeConfig: normalizeSlideThemeConfig(row.slide_theme_config),
    defaultFunnelOrder: normalizeFunnelOrder(landingCfg.order),
    defaultFunnelVisibility: defaultFunnelVisibility(landingCfg.visibility)
  };
}

export async function getAcademyAiCredentials(): Promise<{ provider: "gemini" | "openai"; apiKey: string }> {
  await ensureAcademySchema();
  const sql = getSql();
  const rows = await sql`SELECT ai_provider, ai_api_key FROM academy_settings WHERE id = 1 LIMIT 1`;
  const row = rows[0] ?? {};
  const provider: "gemini" | "openai" = row.ai_provider === "openai" ? "openai" : "gemini";
  const dbKey = String(row.ai_api_key ?? "").trim();
  const envKey =
    provider === "openai"
      ? process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY || ""
      : process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || "";
  return { provider, apiKey: dbKey || envKey };
}

export async function getAcademyWebhookSecret(): Promise<string> {
  await ensureAcademySchema();
  const sql = getSql();
  const rows = await sql`SELECT stripe_webhook_secret FROM academy_settings WHERE id = 1 LIMIT 1`;
  return String(rows[0]?.stripe_webhook_secret ?? "");
}

export async function saveAcademySettings(input: {
  defaultCourseAccessMode?: CourseAccessMode;
  stripeWebhookSecret?: string;
  aiProvider?: "gemini" | "openai";
  aiApiKey?: string;
  slideThemeConfig?: Partial<SlideThemeConfig>;
  defaultFunnelOrder?: FunnelBlockKey[];
  defaultFunnelVisibility?: Partial<Record<FunnelBlockKey, boolean>>;
}): Promise<AcademySettings> {
  await ensureAcademySchema();
  const sql = getSql();
  const current = await getAcademySettings();
  const nextMode = input.defaultCourseAccessMode ?? current.defaultCourseAccessMode;
  const nextProvider = input.aiProvider ?? current.aiProvider;
  const nextThemeConfig = input.slideThemeConfig
    ? normalizeSlideThemeConfig({ ...current.slideThemeConfig, ...input.slideThemeConfig })
    : current.slideThemeConfig;
  const nextLandingConfig = {
    order: input.defaultFunnelOrder ? normalizeFunnelOrder(input.defaultFunnelOrder) : current.defaultFunnelOrder,
    visibility: input.defaultFunnelVisibility
      ? defaultFunnelVisibility({ ...current.defaultFunnelVisibility, ...input.defaultFunnelVisibility })
      : current.defaultFunnelVisibility
  };

  await sql`
    UPDATE academy_settings
    SET default_course_access_mode = ${nextMode},
        ai_provider = ${nextProvider},
        slide_theme_config = ${JSON.stringify(nextThemeConfig)}::jsonb,
        landing_layout_config = ${JSON.stringify(nextLandingConfig)}::jsonb,
        updated_at = NOW()
    WHERE id = 1
  `;

  if (input.stripeWebhookSecret !== undefined && input.stripeWebhookSecret.trim() !== "") {
    await sql`
      UPDATE academy_settings
      SET stripe_webhook_secret = ${input.stripeWebhookSecret.trim()}
      WHERE id = 1
    `;
  }

  if (input.aiApiKey !== undefined && input.aiApiKey.trim() !== "") {
    await sql`
      UPDATE academy_settings
      SET ai_api_key = ${input.aiApiKey.trim()}
      WHERE id = 1
    `;
  }

  return getAcademySettings();
}

export async function recordGuideLeadAndCreateToken(input: {
  itemId: string;
  itemSlug: string;
  name: string;
  email: string;
}): Promise<string> {
  await ensureAcademySchema();
  const sql = getSql();

  const leadId = `lead-${crypto.randomUUID()}`;
  await sql`
    INSERT INTO academy_leads (id, item_id, item_slug, name, email)
    VALUES (${leadId}, ${input.itemId}, ${input.itemSlug}, ${input.name}, ${input.email})
  `;

  return createAccessToken(input.itemId, input.email, "guide_lead");
}

export async function createAccessToken(
  itemId: string,
  email: string,
  source: "guide_lead" | "stripe_webhook" | "manual"
): Promise<string> {
  await ensureAcademySchema();
  const sql = getSql();
  const token = crypto.randomBytes(18).toString("hex");
  await sql`
    INSERT INTO academy_access_tokens (token, item_id, email, source)
    VALUES (${token}, ${itemId}, ${email}, ${source})
  `;
  return token;
}

export async function verifyAccessToken(itemId: string, token: string | null | undefined): Promise<boolean> {
  if (!token) return false;
  await ensureAcademySchema();
  const sql = getSql();
  const rows = await sql`
    SELECT 1 FROM academy_access_tokens
    WHERE token = ${token} AND item_id = ${itemId}
    LIMIT 1
  `;
  return rows.length > 0;
}

export function buildSlidesFromLanding(item: AcademyItem): AcademySlide[] {
  const vis = defaultFunnelVisibility(item.landingData.funnelVisibility);
  const f = item.landingData.funnel || {};
  const coverImg = item.coverImage || "/images/why-us/our-technology.jpg";
  const slides: AcademySlide[] = [];

  const valueStrip =
    Array.isArray(f.valueStrip) && f.valueStrip.length > 0
      ? f.valueStrip
      : item.landingData.takeaways.slice(0, 4);

  slides.push({
    id: "landing-cover",
    layout: "cover",
    eyebrow: item.landingData.heroBadge || "Adaptif Academy · Course",
    title: item.title,
    body: item.subtitle || item.description,
    bullets: vis.valueStrip ? valueStrip.slice(0, 4) : []
  });

  if (vis.beforeAfter && f.beforeAfter) {
    const ba = f.beforeAfter;
    const bullets: string[] = [];
    (ba.beforeItems || []).slice(0, 2).forEach((b) => bullets.push(`Before: ${b.title} — ${b.body}`));
    (ba.afterItems || []).slice(0, 2).forEach((a) => bullets.push(`After: ${a.title} — ${a.body}`));
    slides.push({
      id: "landing-before-after",
      layout: "bullets",
      eyebrow: ba.eyebrow || "The Execution Gap",
      title: ba.title || "Before vs. After",
      body: ba.subtitle || "",
      bullets
    });
  }

  if (vis.visualComparison && f.visualComparison) {
    const vc = f.visualComparison;
    slides.push({
      id: "landing-visual-comparison",
      layout: "split",
      eyebrow: vc.eyebrow || "Side-by-Side Impact",
      title: vc.title || "Built for real-world output",
      body: vc.body || "",
      bullets: [
        `${vc.beforeLabel || "Without System"} → ${vc.afterLabel || "With This System"}`
      ],
      image: vc.image || coverImg
    });
  }

  if (vis.pillars && f.pillars?.items?.length) {
    slides.push({
      id: "landing-pillars",
      layout: "grid",
      eyebrow: f.pillars.eyebrow || "Core Architecture",
      title: f.pillars.title || "Core Pillars",
      body: f.pillars.subtitle || "",
      bullets: f.pillars.items.slice(0, 6).map((p) => `${p.title}: ${p.body}`)
    });
  }

  if (vis.systemShowcase && f.systemShowcase) {
    const sc = f.systemShowcase;
    slides.push({
      id: "landing-system-showcase",
      layout: "split",
      eyebrow: sc.eyebrow || "Complete Workflow",
      title: sc.title || "How every piece connects",
      body: sc.subtitle || "",
      bullets: sc.caption ? [sc.caption] : [],
      image: sc.image || coverImg
    });
  }

  if (vis.explorer && f.explorer?.tabs?.length) {
    f.explorer.tabs.forEach((tab, idx) => {
      slides.push({
        id: `landing-explorer-${idx + 1}`,
        layout: "split",
        eyebrow: `${f.explorer?.eyebrow || "System"} · ${tab.label}`,
        title: tab.title,
        body: tab.body,
        bullets: (tab.specs || []).slice(0, 4).map((s) => `${s.label}: ${s.value}`),
        image: tab.image || coverImg
      });
    });
  }

  if (vis.curriculum && f.curriculum?.modules?.length) {
    slides.push({
      id: "landing-curriculum",
      layout: "grid",
      eyebrow: f.curriculum.eyebrow || "Curriculum",
      title: f.curriculum.title || "Course Modules",
      body: f.curriculum.subtitle || "",
      bullets: f.curriculum.modules.slice(0, 6).map((m) => `${m.tag} · ${m.title}`)
    });
  }

  if (vis.outcomes && f.outcomes?.bullets?.length) {
    slides.push({
      id: "landing-outcomes",
      layout: "split",
      eyebrow: f.outcomes.eyebrow || "Target Outcomes",
      title: f.outcomes.title || "What you will ship",
      body: f.outcomes.subtitle || "",
      bullets: f.outcomes.bullets.slice(0, 4).map((b) => `${b.title}: ${b.body}`),
      image: f.outcomes.image || coverImg
    });
  }

  if (vis.closingCta && f.closingCta) {
    slides.push({
      id: "landing-closing",
      layout: "cta",
      eyebrow: f.closingCta.eyebrow || "Next Step",
      title: f.closingCta.title || item.title,
      body: f.closingCta.body || "",
      bullets: (f.closingCta.checklist || []).slice(0, 4)
    });
  }

  // Fallback to existing slides if no funnel blocks produced extra slides
  return slides.length > 1 ? slides : item.slides;
}

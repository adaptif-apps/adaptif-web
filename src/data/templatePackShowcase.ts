import type { CourseArchetype } from "../lib/academyDb";

export interface TemplatePackShowcase {
  id: CourseArchetype;
  name: string;
  shortLabel: string;
  badge: string;
  tagline: string;
  accent: string;
  accentSoft: string;
  secondaryAccent: string;
  surfaceTint: string;
  palette: [string, string, string];
  courseTitle: string;
  courseSubtitle: string;
  coursePrice: string;
  courseMetric: string;
  slideTitle: string;
  slideEyebrow: string;
  slideBullets: string[];
  guideTitle: string;
  guideCta: string;
  blogTitle: string;
  blogExcerpt: string;
  blogReadTime: string;
  signatureBlock: string;
  slideRhythm: string;
  landingSections: string[];
}

const CYAN_THEME = {
  accent: "#48c8ff",
  accentSoft: "rgba(72, 200, 255, 0.22)",
  secondaryAccent: "#38bdf8",
  surfaceTint:
    "radial-gradient(ellipse 85% 60% at 50% 0%, rgba(72, 200, 255, 0.22) 0%, transparent 72%)",
  palette: ["#48c8ff", "#0ea5e9", "#071426"] as [string, string, string],
};

export const TEMPLATE_PACK_SHOWCASES: TemplatePackShowcase[] = [
  {
    id: "image-generation",
    name: "Image Generation",
    shortLabel: "Image",
    badge: "Visual AI",
    tagline: "Editorial product shoots, consistent virtual models, and art-directed lookbooks.",
    ...CYAN_THEME,
    courseTitle: "AI Product Photography System",
    courseSubtitle: "Build consistent e-commerce lookbooks without studio rentals.",
    coursePrice: "$79",
    courseMetric: "90% brand fidelity · 8 angles/SKU",
    slideTitle: "Locking Garment Consistency",
    slideEyebrow: "MODULE 02 · PIPELINE",
    slideBullets: ["Front/back reference sheet", "Fixed seed lighting grid", "Negative prompt QA rules"],
    guideTitle: "Free Studio Prompt Matrix",
    guideCta: "Download PDF Guide",
    blogTitle: "How Brands Replace $8k Shoots With AI Lookbooks",
    blogExcerpt: "The exact input sheet, lighting stack, and QA pass creative teams use to ship editorial campaigns faster.",
    blogReadTime: "6 min read",
    signatureBlock: "Before / After Contact Sheet",
    slideRhythm: "Dark Cover → Split Light/Dark → Contact Grid → Prompt Recipe → Checklist → CTA",
    landingSections: ["Hero", "Value Strip", "Before / After", "Visual Comparison", "6 Pillars", "System Showcase", "Curriculum", "Deliverables", "FAQ", "Closing CTA"],
  },
  {
    id: "video-generation",
    name: "Video Generation",
    shortLabel: "Video",
    badge: "Motion AI",
    tagline: "Storyboards, camera-locked motion ads, and short-form reel pipelines.",
    ...CYAN_THEME,
    courseTitle: "Cinematic AI Product Reels",
    courseSubtitle: "Turn static product shots into thumb-stopping 15s motion ads.",
    coursePrice: "$89",
    courseMetric: "30 fps · 4 hook cuts/product",
    slideTitle: "Camera Move Vocabulary",
    slideEyebrow: "MODULE 03 · MOTION",
    slideBullets: ["Slow dolly push-in (0.3x)", "Locked subject parallax", "Beat-synced 2.5s cut rhythm"],
    guideTitle: "20 Motion Prompt Formulas",
    guideCta: "Get Free Prompt Sheet",
    blogTitle: "Why Most AI Video Ads Look Fake (And How to Fix Them)",
    blogExcerpt: "Three physics constraints, lens cues, and frame-rate rules that separate commercial reels from gimmicks.",
    blogReadTime: "7 min read",
    signatureBlock: "Shot-by-Shot Storyboard Timeline",
    slideRhythm: "Dark Cover → Motion Timeline → Split Frame → Camera Prompt → Audio Sync → CTA",
    landingSections: ["Hero", "Value Strip", "Storyboard Preview", "Before / After", "6 Pillars", "Explorer Tabs", "Curriculum", "Outcomes", "FAQ", "Closing CTA"],
  },
  {
    id: "automations",
    name: "Automations",
    shortLabel: "Auto",
    badge: "Ops & Agents",
    tagline: "No-code workflows, AI agents, and repeatable agency delivery systems.",
    ...CYAN_THEME,
    courseTitle: "Client Onboarding Automation OS",
    courseSubtitle: "Replace manual kickoff tasks with reliable multi-step agent pipelines.",
    coursePrice: "$95",
    courseMetric: "6 hrs saved/client · Zero missed steps",
    slideTitle: "Error-Proof Webhook Routing",
    slideEyebrow: "MODULE 04 · RELIABILITY",
    slideBullets: ["Idempotent retry queue", "Human-in-the-loop gate", "Slack alert payload schema"],
    guideTitle: "12 High-ROI Agency Workflows",
    guideCta: "Unlock Blueprint PDF",
    blogTitle: "Stop Automating Broken Processes",
    blogExcerpt: "Before wiring your next agent, audit these four bottlenecks to avoid scaling operational noise.",
    blogReadTime: "5 min read",
    signatureBlock: "Node Workflow & Webhook Matrix",
    slideRhythm: "Dark Cover → Flow Diagram → Light Spec → Webhook Payload → Troubleshooting → CTA",
    landingSections: ["Hero", "Value Strip", "Workflow Diagram", "Before / After", "6 Pillars", "Explorer Tabs", "Curriculum", "Deliverables", "FAQ", "Closing CTA"],
  },
  {
    id: "creative-strategy",
    name: "Creative Strategy",
    shortLabel: "Strategy",
    badge: "Brand Systems",
    tagline: "Positioning frameworks, creative briefs, and executive storytelling decks.",
    ...CYAN_THEME,
    courseTitle: "AI-Assisted Creative Direction",
    courseSubtitle: "Run sharper moodboards, concept sprints, and client pitch decks.",
    coursePrice: "$69",
    courseMetric: "2x faster pitch cycles",
    slideTitle: "From Insight to Visual Territory",
    slideEyebrow: "MODULE 01 · POSITIONING",
    slideBullets: ["3-axis moodboard tension", "Audience taboo audit", "Single-sentence concept lock"],
    guideTitle: "Executive Creative Brief Template",
    guideCta: "Download Template",
    blogTitle: "The Brief Format Senior Creative Directors Actually Read",
    blogExcerpt: "Cut vague adjectives and align strategists, designers, and stakeholders on one measurable direction.",
    blogReadTime: "6 min read",
    signatureBlock: "3-Axis Positioning Territory Map",
    slideRhythm: "Dark Cover → Editorial Quote → Light Framework → Venn Territory → Brief Template → CTA",
    landingSections: ["Hero", "Value Strip", "Before / After", "6 Pillars", "Framework Explorer", "Outcomes", "Curriculum", "Deliverables", "FAQ", "Closing CTA"],
  },
  {
    id: "ai-marketing",
    name: "AI Ads & Marketing",
    shortLabel: "Marketing",
    badge: "Growth AI",
    tagline: "High-volume creative testing, hook matrices, and conversion copy systems.",
    ...CYAN_THEME,
    courseTitle: "AI Ad Creative Testing System",
    courseSubtitle: "Ship 30+ structured Meta and TikTok ad variants every week.",
    coursePrice: "$79",
    courseMetric: "30+ variants/wk · Day-3 kill rules",
    slideTitle: "The 3x4 Hook Matrix",
    slideEyebrow: "MODULE 02 · TESTING",
    slideBullets: ["Angle x format naming rule", "Thumbstop benchmark (>32%)", "Modular swap sheet for winners"],
    guideTitle: "Free Ad Hook Testing Playbook",
    guideCta: "Get Free Playbook",
    blogTitle: "Stop Guessing: Build a Weekly Creative Testing Engine",
    blogExcerpt: "Turn ad fatigue into a repeatable production rhythm with clear kill/scale thresholds.",
    blogReadTime: "7 min read",
    signatureBlock: "3x4 Hook Matrix & Kill/Scale Table",
    slideRhythm: "Dark Cover → Stat Hero → Hook Matrix → Prompt Recipe → Day-3 Kill Rules → CTA",
    landingSections: ["Hero", "Value Strip", "Metric Strip", "Before / After", "Hook Matrix", "6 Pillars", "Curriculum", "Outcomes", "FAQ", "Closing CTA"],
  },
  {
    id: "ai-web-design",
    name: "AI Web & Design",
    shortLabel: "Web & UI",
    badge: "Design AI",
    tagline: "High-converting landing pages, design tokens, and rapid interactive prototypes.",
    ...CYAN_THEME,
    courseTitle: "AI Landing Page Design Systems",
    courseSubtitle: "Ship editorial, responsive web experiences with reusable tokens.",
    coursePrice: "$75",
    courseMetric: "1 design token source · 48h sprints",
    slideTitle: "Token-First Component Architecture",
    slideEyebrow: "MODULE 03 · SYSTEMS",
    slideBullets: ["Glass rim & blur tokens", "Strict contrast hierarchy", "Responsive 3-col to 1-col grid"],
    guideTitle: "Landing Page QA Checklist",
    guideCta: "Download Checklist",
    blogTitle: "Why Most AI Websites Look Identical (And How to Break Out)",
    blogExcerpt: "A practical guide to custom typography, surface depth, and purposeful microanimations.",
    blogReadTime: "6 min read",
    signatureBlock: "Design Token Spec & Grid Preview",
    slideRhythm: "Dark Cover → Token Spec → Light Grid → Component Anatomy → QA Checklist → CTA",
    landingSections: ["Hero", "Value Strip", "Token Showcase", "Before / After", "6 Pillars", "Explorer Tabs", "Curriculum", "Deliverables", "FAQ", "Closing CTA"],
  },
];

export function getTemplatePackShowcase(
  id: string | null | undefined
): TemplatePackShowcase {
  return (
    TEMPLATE_PACK_SHOWCASES.find((p) => p.id === id) ||
    TEMPLATE_PACK_SHOWCASES[0]
  );
}

export const TEMPLATE_PACK_META = TEMPLATE_PACK_SHOWCASES.map((pack) => ({
  id: pack.id,
  name: pack.name,
  shortLabel: pack.shortLabel,
  badge: pack.badge,
  tagline: pack.tagline,
  accent: pack.accent,
}));

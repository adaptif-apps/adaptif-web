import type { CourseArchetype } from "../lib/academyDb";

export interface ReusableComponentMeta {
  id: string;
  name: string;
  layoutId: string;
  ownerPack: CourseArchetype;
  reusableIn: CourseArchetype[];
  description: string;
  status: "live" | "planned";
  previewUrl?: string;
}

export const REUSABLE_COMPONENT_LIBRARY: ReusableComponentMeta[] = [
  // AI Web & Design
  {
    id: "annotated-wireframe",
    name: "Annotated Wireframe (Do vs. Don't)",
    layoutId: "annotated-wireframe",
    ownerPack: "ai-web-design",
    reusableIn: ["ai-web-design", "ai-marketing", "creative-strategy"],
    description: "Side-by-side wireframe with numbered pins contrasting friction against clear conversion hierarchy.",
    status: "live",
    previewUrl: "/academy/courses/template-preview/slides?pack=ai-web-design&preview=1&source=native",
  },
  {
    id: "thumb-zone-map",
    name: "Thumb Zone / Reachability Map",
    layoutId: "thumb-zone-map",
    ownerPack: "ai-web-design",
    reusableIn: ["ai-web-design", "ai-marketing", "video-generation"],
    description: "Mobile hardware silhouette with Natural, Stretch, and Hard zones to anchor CTA placement.",
    status: "live",
    previewUrl: "/academy/courses/template-preview/slides?pack=ai-web-design&preview=1&source=native",
  },
  {
    id: "principle-card",
    name: "Principle Card (Formula + Rule)",
    layoutId: "principle-card",
    ownerPack: "ai-web-design",
    reusableIn: ["ai-web-design", "creative-strategy", "ai-marketing", "automations"],
    description: "Editorial law/framework card with formula box, design rule, real UI example, and what to avoid.",
    status: "live",
    previewUrl: "/academy/courses/template-preview/slides?pack=ai-web-design&preview=1&source=native",
  },

  // AI Ads & Marketing
  {
    id: "hook-matrix",
    name: "Hook Matrix (3x4)",
    layoutId: "hook-matrix",
    ownerPack: "ai-marketing",
    reusableIn: ["ai-marketing", "video-generation", "creative-strategy"],
    description: "Structured angle x format creative testing grid to ship weekly Meta and TikTok variants.",
    status: "live",
    previewUrl: "/academy/courses/template-preview/slides?pack=ai-marketing&preview=1&source=native",
  },
  {
    id: "kill-scale-table",
    name: "Kill / Scale Decision Table",
    layoutId: "kill-scale-table",
    ownerPack: "ai-marketing",
    reusableIn: ["ai-marketing", "automations"],
    description: "Threshold table with KILL, ITERATE, SCALE, and REFRESH rules for paid media reviews.",
    status: "live",
    previewUrl: "/academy/courses/template-preview/slides?pack=ai-marketing&preview=1&source=native",
  },

  // Automations
  {
    id: "node-flow-diagram",
    name: "Node Flow Diagram",
    layoutId: "node-flow-diagram",
    ownerPack: "automations",
    reusableIn: ["automations", "creative-strategy", "image-generation", "video-generation"],
    description: "Horizontal 4-step pipeline showing Trigger, Enrich, Decision, and Action handoffs.",
    status: "live",
    previewUrl: "/academy/courses/template-preview/slides?pack=automations&preview=1&source=native",
  },
  {
    id: "retry-matrix",
    name: "Error & Retry Matrix",
    layoutId: "retry-matrix",
    ownerPack: "automations",
    reusableIn: ["automations", "ai-web-design"],
    description: "Reliability matrix detailing HTTP rate limits, schema errors, timeouts, and idempotent deduplication.",
    status: "live",
    previewUrl: "/academy/courses/template-preview/slides?pack=automations&preview=1&source=native",
  },

  // Image / Video / Strategy shared classics
  {
    id: "image-node-graph",
    name: "Image Node Graph",
    layoutId: "image-node-graph",
    ownerPack: "image-generation",
    reusableIn: ["image-generation", "video-generation", "automations"],
    description: "Magnific/Higgsfield-style node flow connecting Prompt, Style Ref, Sampler, and 4K Upscale with live pulse.",
    status: "live",
  },
  {
    id: "branch-node-graph",
    name: "Branching Node Graph (1-2-4)",
    layoutId: "branch-node-graph",
    ownerPack: "image-generation",
    reusableIn: ["image-generation", "video-generation", "automations", "creative-strategy", "ai-marketing"],
    description: "Decision tree splitting one root concept into 2 branches and 4 parallel outputs with solid glowing Bezier beams.",
    status: "live",
  },
  {
    id: "render-progress-preview",
    name: "Live Render Progress",
    layoutId: "render-progress-preview",
    ownerPack: "image-generation",
    reusableIn: ["image-generation", "video-generation"],
    description: "Animated denoising preview with live scanline sweep, step counter, resolution, and locked seed readout.",
    status: "live",
  },
  {
    id: "ai-model-selector",
    name: "AI Model Selector UI",
    layoutId: "ai-model-selector",
    ownerPack: "image-generation",
    reusableIn: ["image-generation", "video-generation", "automations", "creative-strategy"],
    description: "Studio selector card comparing Flux, Midjourney, Nano Banana, and Recraft by speed, fidelity, and cost.",
    status: "live",
  },
  {
    id: "aspect-ratio-guide",
    name: "Aspect Ratio & Safe Zones",
    layoutId: "aspect-ratio-guide",
    ownerPack: "image-generation",
    reusableIn: ["image-generation", "video-generation", "ai-marketing", "ai-web-design"],
    description: "Proportional frame guide comparing 1:1, 4:5, 9:16, and 16:9 exports with dashed safe-zone overlays.",
    status: "live",
  },
  {
    id: "contact-sheet-2x2",
    name: "2x2 Contact Sheet",
    layoutId: "grid",
    ownerPack: "image-generation",
    reusableIn: ["image-generation", "video-generation", "creative-strategy"],
    description: "Consistent multi-angle grid for product fidelity, lookbooks, and visual QA.",
    status: "live",
    previewUrl: "/academy/courses/template-preview?pack=image-generation&preview=1",
  },
  {
    id: "storyboard-timeline",
    name: "Shot-by-Shot Storyboard Timeline",
    layoutId: "storyboard-timeline",
    ownerPack: "video-generation",
    reusableIn: ["video-generation", "ai-marketing"],
    description: "4-frame visual storyboard pairing timed beats, camera moves, and spoken hooks.",
    status: "live",
    previewUrl: "/academy/courses/template-preview/slides?pack=video-generation&preview=1&source=native",
  },
  {
    id: "cut-pacing-guide",
    name: "Cut Pacing & Track Guide",
    layoutId: "cut-pacing-guide",
    ownerPack: "video-generation",
    reusableIn: ["video-generation", "ai-marketing"],
    description: "Multi-track rhythm timeline coordinating cuts, camera glides, SFX hits, and captions.",
    status: "live",
    previewUrl: "/academy/courses/template-preview/slides?pack=video-generation&preview=1&source=native",
  },
  {
    id: "video-node-graph",
    name: "Video Node Graph",
    layoutId: "video-node-graph",
    ownerPack: "video-generation",
    reusableIn: ["video-generation", "image-generation", "ai-marketing"],
    description: "Linear video generation flow with clip previews, play badges, and duration readouts.",
    status: "live",
  },
  {
    id: "video-branch-graph",
    name: "Video Branching Graph (1-2-4)",
    layoutId: "video-branch-graph",
    ownerPack: "video-generation",
    reusableIn: ["video-generation", "image-generation", "ai-marketing", "creative-strategy"],
    description: "Branching 1-2-4 video variation tree with clip thumbnails and duration tags.",
    status: "live",
  },
  {
    id: "positioning-quadrant",
    name: "Positioning Territory Quadrant",
    layoutId: "venn",
    ownerPack: "creative-strategy",
    reusableIn: ["creative-strategy", "ai-marketing", "ai-web-design"],
    description: "Overlap framework mapping brand tension, audience insight, and whitespace positioning.",
    status: "live",
  },
  {
    id: "messaging-pillars",
    name: "Messaging Pillars Stack",
    layoutId: "messaging-pillars",
    ownerPack: "creative-strategy",
    reusableIn: ["creative-strategy", "ai-marketing", "ai-web-design"],
    description: "Hierarchy stack connecting one Core Promise down to three strategic messaging pillars with glowing connectors.",
    status: "live",
  },

  // Universal Pure Infographic Widgets (reusable across ALL packs)
  {
    id: "motion-title-block",
    name: "Motion Title + Description",
    layoutId: "motion-title-block",
    ownerPack: "creative-strategy",
    reusableIn: ["creative-strategy", "ai-web-design", "ai-marketing", "automations", "video-generation", "image-generation"],
    description: "Editorial motion-graphics atom: masked headline rise, traced accent bar, and settled PDF-ready description.",
    status: "live",
  },
  {
    id: "metric-delta-card",
    name: "Metric + Trend Delta",
    layoutId: "metric-delta-card",
    ownerPack: "ai-marketing",
    reusableIn: ["ai-marketing", "ai-web-design", "automations", "video-generation", "image-generation", "creative-strategy"],
    description: "Hero KPI widget with delta badge, SVG sparkline curve, and two supporting metrics.",
    status: "live",
  },
  {
    id: "before-after-delta",
    name: "Before / After Delta",
    layoutId: "before-after-delta",
    ownerPack: "creative-strategy",
    reusableIn: ["creative-strategy", "ai-web-design", "ai-marketing", "automations", "video-generation", "image-generation"],
    description: "Paired transformation widget contrasting the old friction state with the upgraded outcome.",
    status: "live",
  },
  {
    id: "timeline-strip",
    name: "Compact Process Timeline",
    layoutId: "timeline-strip",
    ownerPack: "automations",
    reusableIn: ["automations", "creative-strategy", "ai-web-design", "ai-marketing", "video-generation", "image-generation"],
    description: "Numbered 4-step milestone rail that adapts horizontally in Full mode and vertically in Half.",
    status: "live",
  },
  {
    id: "score-meter",
    name: "Score & Readiness Meter",
    layoutId: "score-meter",
    ownerPack: "ai-web-design",
    reusableIn: ["ai-web-design", "ai-marketing", "automations", "creative-strategy", "video-generation", "image-generation"],
    description: "Radial score gauge paired with three color-coded breakdown bars for audits and QA.",
    status: "live",
  },
  {
    id: "media-right",
    name: "Split Content + Full-Bleed Image (Right)",
    layoutId: "media-right",
    ownerPack: "image-generation",
    reusableIn: ["image-generation", "video-generation", "creative-strategy", "ai-marketing", "ai-web-design", "automations"],
    description: "50/50 editorial layout pairing structured points on the left with an edge-to-edge image on the right.",
    status: "live",
  },
  {
    id: "media-left",
    name: "Full-Bleed Image (Left) + Split Content",
    layoutId: "media-left",
    ownerPack: "image-generation",
    reusableIn: ["image-generation", "video-generation", "creative-strategy", "ai-marketing", "ai-web-design", "automations"],
    description: "50/50 editorial layout pairing an edge-to-edge image on the left with structured points on the right.",
    status: "live",
  },
];

/**
 * Single source of truth helper: returns all live component layout IDs
 * available to a given Template Pack based on `reusableIn`.
 */
export function getComponentLayoutsForPack(packId: CourseArchetype): string[] {
  const fromCatalog = REUSABLE_COMPONENT_LIBRARY
    .filter((c) => c.status === "live" && c.reusableIn.includes(packId))
    .map((c) => c.layoutId);
  return Array.from(new Set(fromCatalog));
}

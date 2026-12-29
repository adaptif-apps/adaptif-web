import {
  defaultFunnelVisibility,
  type AcademyItem,
  type AcademySlide,
  type CourseArchetype,
} from "./academyDb";
import type { BlogPost } from "./blogDb";
import { TEMPLATE_PACK_SHOWCASES, type TemplatePackShowcase } from "../data/templatePackShowcase";

function getPack(packId: string | null | undefined): TemplatePackShowcase {
  return (
    TEMPLATE_PACK_SHOWCASES.find((p) => p.id === packId) ||
    TEMPLATE_PACK_SHOWCASES[0]
  );
}

export function buildSampleSlidesForPack(pack: TemplatePackShowcase): AcademySlide[] {
  return [
    {
      id: `${pack.id}-s1`,
      layout: "cover",
      surfaceMode: "dark",
      eyebrow: `ADAPTIF ACADEMY · ${pack.badge.toUpperCase()}`,
      title: pack.courseTitle,
      body: pack.courseSubtitle,
      bullets: [],
      callout: pack.courseMetric,
    },
    {
      id: `${pack.id}-s2`,
      layout: "bullets",
      surfaceMode: "light",
      eyebrow: pack.slideEyebrow,
      title: pack.slideTitle,
      body: `Core execution checklist for the ${pack.name} template pack.`,
      bullets: pack.slideBullets,
      callout: "Keep every input standardized before scaling volume.",
    },
    {
      id: `${pack.id}-s3`,
      layout: "prompt-recipe",
      surfaceMode: "dark",
      eyebrow: "MODULE 03 · PROMPT RECIPE",
      title: `Copy-Paste Template for ${pack.name}`,
      body: "Swap variables inside double braces and lock your negative constraints before running batch jobs.",
      bullets: [
        "Role: Senior specialist executing commercial deliverables.",
        "Input: {{brand_brief}} + {{reference_assets}} + {{target_channel}}.",
        "Output constraint: Exact format, dimensions, and QA threshold.",
      ],
      callout: "If output drifts from brand style, tighten reference constraints before tweaking tone.",
    },
    {
      id: `${pack.id}-s4`,
      layout: "comparison",
      surfaceMode: "split-dark-light",
      eyebrow: "SIGNATURE COMPARISON",
      title: pack.signatureBlock,
      body: `Side-by-side layout reserved for the signature asset of ${pack.name}.`,
      bullets: [
        "Without system: inconsistent quality and slow manual rework.",
        "With system: documented parameters and repeatable commercial output.",
      ],
      callout: "Use this layout once per module to anchor visual proof.",
    },
    {
      id: `${pack.id}-s5`,
      layout: "checklist",
      surfaceMode: "light",
      eyebrow: "QUALITY GATE",
      title: "Pre-Delivery QA Checklist",
      body: "Run these checks before shipping any client or campaign asset.",
      bullets: [
        "Matches brand typography, spacing, and contrast rules.",
        "Zero generic filler or unverified factual claims.",
        "Ready to deploy directly to target channel.",
      ],
      callout: "Reject and re-run only the failing component, never the whole batch.",
    },
    {
      id: `${pack.id}-s6`,
      layout: "cta",
      surfaceMode: "dark",
      eyebrow: "NEXT STEP",
      title: `Ship Your First ${pack.name} Sprint`,
      body: "Duplicate the workflow, run your first batch inside 48 hours, and review output against the QA sheet.",
      bullets: pack.slideBullets.slice(0, 3),
      callout: "Want Adaptif executing this with you? Explore Plans.",
    },
  ];
}

export function buildSampleCourseForPack(packId: string | null | undefined): AcademyItem {
  const pack = getPack(packId);
  const slides = buildSampleSlidesForPack(pack);
  const now = new Date().toISOString();

  const isImagePack = pack.id === "image-generation";
  const imagePackGallery = isImagePack
    ? [
        { label: "FRONT VIEW", image: "/images/academy-packs/image-gen-01.jpg" },
        { label: "CONTACT SHEET", image: "/images/academy-packs/image-gen-02.jpg" },
        { label: "MACRO 4K", image: "/images/academy-packs/image-gen-03.jpg" },
        { label: "EDITORIAL", image: "/images/academy-packs/image-gen-workflow.jpg" },
      ]
    : undefined;

  return {
    id: `preview-course-${pack.id}`,
    slug: `template-preview`,
    kind: "course",
    title: pack.courseTitle,
    subtitle: pack.courseSubtitle,
    description: pack.tagline,
    category: pack.name,
    coverImage: isImagePack ? "/images/academy-packs/image-gen-01.jpg" : "",
    status: "draft",
    publishAt: null,
    priceLabel: pack.coursePrice,
    stripeCheckoutUrl: "",
    shopifyVariantId: "",
    accessMode: "open",
    toolName: "",
    toolType: "internal",
    toolUrl: "",
    sortOrder: 0,
    createdAt: now,
    updatedAt: now,
    slides,
    landingData: {
      heroBadge: `Pro Course · ${pack.badge}`,
      readTime: `45 min deep-dive · ${slides.length} slides`,
      audience: `Creative teams, brands, and operators mastering ${pack.name}`,
      archetype: pack.id as CourseArchetype,
      themePreset: "obsidian-editorial",
      ...(imagePackGallery ? { heroGallery: imagePackGallery } : {}),
      takeaways: [
        `Complete ${pack.name} operating system`,
        pack.signatureBlock,
        "Copy-pasteable prompt & template library",
        "Pre-delivery QA scorecard and troubleshooting rules",
      ],
      faq: [
        {
          q: `Who is ${pack.courseTitle} built for?`,
          a: `Teams and operators looking to replace ad-hoc work with a repeatable ${pack.name} workflow.`,
        },
        {
          q: "What is included with instant access?",
          a: "Interactive web slide deck (EN / ES), downloadable PDF handbook, and ready-to-use templates.",
        },
        {
          q: "Do I need prior experience with the tools?",
          a: "Basic familiarity helps, though every step includes exact inputs, settings, and fallback fixes.",
        },
      ],
      funnelVisibility: defaultFunnelVisibility({
        valueStrip: true,
        beforeAfter: true,
        visualComparison: true,
        pillars: true,
        systemShowcase: true,
        explorer: true,
        curriculum: true,
        outcomes: true,
        deliverables: true,
        closingCta: true,
      }),
      funnel: {
        valueStrip: [
          pack.courseMetric,
          "Interactive EN / ES Slide Deck",
          "Downloadable PDF Handbook",
          pack.signatureBlock,
        ],
        beforeAfter: {
          eyebrow: "The Shift",
          title: `Why ad-hoc ${pack.name} stalls vs. this system`,
          subtitle: pack.tagline,
          beforeItems: [
            {
              title: "Inconsistent quality",
              body: "Results vary wildly from one prompt to the next.",
              ...(isImagePack ? { image: "/images/academy-packs/image-gen-before.jpg" } : {}),
            },
            {
              title: "Slow feedback loops",
              body: "Hours get lost fixing drafts instead of shipping.",
              ...(isImagePack ? { image: "/images/academy-packs/shift-before-02.jpg" } : {}),
            },
            {
              title: "Zero documentation",
              body: "Key knowledge stays trapped inside private chats.",
              ...(isImagePack ? { image: "/images/academy-packs/shift-before-03.jpg" } : {}),
            },
          ],
          afterItems: [
            {
              title: "Predictable output",
              body: "Locked inputs deliver consistent results always.",
              ...(isImagePack ? { image: "/images/academy-packs/image-gen-01.jpg" } : {}),
            },
            {
              title: "Faster execution",
              body: "Reusable modules cut production time every week.",
              ...(isImagePack ? { image: "/images/academy-packs/shift-after-02.jpg" } : {}),
            },
            {
              title: "Team-ready SOPs",
              body: "Clear checklists let any teammate ship on day one.",
              ...(isImagePack ? { image: "/images/academy-packs/shift-after-03.jpg" } : {}),
            },
          ],
        },
        visualComparison: {
          eyebrow: "Side-by-Side",
          title: pack.signatureBlock,
          body: `See how the ${pack.name} pack transforms raw briefs into commercial-grade deliverables.`,
          beforeLabel: "Without System",
          afterLabel: "With This Course",
          ...(isImagePack
            ? {
                beforeImage: "/images/academy-packs/image-gen-before.jpg",
                afterImage: "/images/academy-packs/image-gen-01.jpg",
              }
            : {}),
        },
        pillars: {
          eyebrow: "Core Architecture",
          title: `6 pillars of the ${pack.name} system`,
          subtitle: "Every module produces a concrete, reusable asset.",
          items: [
            {
              title: "Input Standardization",
              body: "Structure every brief and visual reference so results stay consistent.",
              ...(isImagePack ? { image: "/images/academy-packs/shift-after-02.jpg" } : {}),
            },
            {
              title: "Prompt Architecture",
              body: "Build modular formulas with clear variables instead of brittle drafts.",
              ...(isImagePack ? { image: "/images/academy-packs/image-gen-01.jpg" } : {}),
            },
            {
              title: pack.signatureBlock,
              body: "Run locked multi-angle contact sheets that match your brand direction.",
              ...(isImagePack ? { image: "/images/academy-packs/image-gen-02.jpg" } : {}),
            },
            {
              title: "Batch Production",
              body: "Scale campaign variations quickly while preserving sharp studio craft.",
              ...(isImagePack ? { image: "/images/academy-packs/image-gen-workflow.jpg" } : {}),
            },
            {
              title: "QA Scorecards",
              body: "Apply simple pass or fail checks before any visual ships to clients.",
              ...(isImagePack ? { image: "/images/academy-packs/pillar-qa.jpg" } : {}),
            },
            {
              title: "Troubleshooting Playbook",
              body: "Follow direct corrective steps whenever lighting or textures drift.",
              ...(isImagePack ? { image: "/images/academy-packs/pillar-fix.jpg" } : {}),
            },
          ],
        },
        systemShowcase: {
          eyebrow: "Complete Workflow",
          title: "How every piece connects end to end",
          subtitle: pack.slideRhythm,
          caption: `Template pack: ${pack.name}`,
          ...(isImagePack ? { image: "/images/academy-packs/image-gen-workflow.jpg" } : {}),
        },
        explorer: {
          eyebrow: "Inside the System",
          title: "Explore the included toolkit",
          subtitle: "Switch tabs to inspect frameworks, templates, and QA specs.",
          tabs: [
            {
              label: "Workflow",
              title: "Structured Execution Loop",
              body: "Move cleanly from brief to approved deliverable in repeatable stages.",
              specs: [
                { label: "Pack", value: pack.name },
                { label: "Signature", value: pack.signatureBlock },
                { label: "Output", value: pack.courseMetric },
                { label: "Format", value: "Slides + PDF" },
              ],
            },
            {
              label: "Templates",
              title: "Ready-to-Use Assets",
              body: "Duplicate prompt sheets, naming rules, and brief templates straight into your workspace.",
              specs: [
                { label: "Prompts", value: "Copy-paste formulas" },
                { label: "Checklists", value: "Pre-delivery QA" },
                { label: "Languages", value: "EN / ES" },
                { label: "Updates", value: "Included" },
              ],
            },
          ],
        },
        curriculum: {
          eyebrow: "Full Curriculum",
          title: "Step-by-step modules",
          subtitle: "Zero fluff. Every module ends with a tangible artifact.",
          modules: [
            { tag: "01", title: "System Architecture & Setup", body: "Standardize inputs, tools, and naming rules." },
            { tag: "02", title: pack.slideTitle, body: "Lock visual consistency across batches." },
            { tag: "03", title: "Prompt & Recipe Library", body: "Build reusable templates with variables." },
            { tag: "04", title: pack.signatureBlock, body: "Deploy the pack's core workflow in production." },
            { tag: "05", title: "QA & Troubleshooting", body: "Audit output quality and fix common failures." },
          ],
        },
        outcomes: {
          eyebrow: "Target Outcomes",
          title: "What you can ship immediately",
          subtitle: "Designed for real commercial output inside 48 hours.",
          bullets: [
            { title: "Repeatable Pipeline", body: "Launch projects using documented SOPs." },
            { title: "Brand Consistency", body: "Keep tone and visuals locked across assets." },
            { title: "Faster Turnarounds", body: "Cut manual rework with structured QA." },
            { title: "Scalable Playbook", body: "Onboard teammates or clients with ease." },
          ],
        },
        deliverables: {
          eyebrow: "Included Assets",
          title: "Everything inside your purchase",
          items: [
            {
              badge: "Slides",
              title: "Interactive Deck (EN / ES)",
              body: "Modern web viewer built with crisp dark and light slides.",
              ...(isImagePack ? { image: "/images/academy-packs/deliv-slides.jpg" } : {}),
            },
            {
              badge: "PDF",
              title: "Printable Handbook",
              body: "Clean vector PDF edition ready for quick offline reading.",
              ...(isImagePack ? { image: "/images/academy-packs/deliv-pdf.jpg" } : {}),
            },
            {
              badge: "Templates",
              title: pack.signatureBlock,
              body: "Editable starting boards designed for your creative team.",
              ...(isImagePack ? { image: "/images/academy-packs/deliv-templates.jpg" } : {}),
            },
            {
              badge: "Checklist",
              title: "QA Scorecard",
              body: "Fast pre-delivery quality gate for every finished asset.",
              ...(isImagePack ? { image: "/images/academy-packs/deliv-checklist.jpg" } : {}),
            },
          ],
        },
        closingCta: {
          eyebrow: "Ready to Build",
          title: `Launch your ${pack.name} system today`,
          body: `Get instant access to ${pack.courseTitle} and start shipping consistent results.`,
          checklist: ["Instant slide deck access", "Downloadable PDF handbook", "Ready-to-use templates"],
        },
      },
    },
  };
}

export function buildSampleGuideForPack(packId: string | null | undefined): AcademyItem {
  const pack = getPack(packId);
  const base = buildSampleCourseForPack(packId);
  return {
    ...base,
    id: `preview-guide-${pack.id}`,
    kind: "guide",
    title: pack.guideTitle,
    subtitle: `Free quickstart playbook for ${pack.name} teams.`,
    priceLabel: "Free",
    accessMode: "email_gate",
    landingData: {
      ...base.landingData,
      heroBadge: "Free Tactical Guide",
      readTime: "12 min read · 6 slides",
    },
  };
}

export function buildSampleBlogForPack(packId: string | null | undefined): BlogPost {
  const pack = getPack(packId);
  const now = new Date().toISOString();
  return {
    id: `preview-blog-${pack.id}`,
    slug: "template-preview",
    title: pack.blogTitle,
    subtitle: pack.blogExcerpt,
    eyebrow: pack.badge.toUpperCase(),
    excerpt: pack.blogExcerpt,
    category: pack.name,
    coverImage: "",
    readTime: pack.blogReadTime,
    authorName: "Adaptif Team",
    status: "draft",
    publishAt: null,
    createdAt: now,
    updatedAt: now,
    upsell: {
      mode: "auto",
      enabled: true,
      kind: "guide",
      placement: "end",
      eyebrow: "FREE GUIDE",
      title: pack.guideTitle,
      description: `Download the quickstart playbook for ${pack.name}, then jump into ${pack.courseTitle}.`,
      ctaLabel: pack.guideCta,
      ctaHref: `/academy/guides/template-preview?pack=${pack.id}&preview=1`,
    },
    sections: [
      {
        id: `${pack.id}-sec-1`,
        columnsCount: 1,
        columns: [
          {
            id: `${pack.id}-col-1`,
            type: "text",
            blocks: [
              { id: "b1", format: "eyebrow", text: "THE BOTTLENECK" },
              { id: "b2", format: "title", text: `Why most ${pack.name} workflows stall` },
              {
                id: "b3",
                format: "paragraph",
                text: `${pack.blogExcerpt} Most creative teams struggle because they rely on ad-hoc prompts instead of structured templates, locked references, and repeatable QA criteria.`,
              },
            ],
          },
        ],
      },
      {
        id: `${pack.id}-sec-2`,
        columnsCount: 2,
        columns: [
          {
            id: `${pack.id}-col-2a`,
            type: "text",
            blocks: [
              { id: "b4", format: "eyebrow", text: "CORE SYSTEM" },
              { id: "b5", format: "title_highlight", text: pack.signatureBlock },
              {
                id: "b6",
                format: "paragraph",
                text: `Using the ${pack.name} pack, teams move from unpredictable drafts to repeatable loops hitting ${pack.courseMetric}.`,
              },
            ],
          },
          {
            id: `${pack.id}-col-2b`,
            type: "text",
            blocks: [
              { id: "b7", format: "eyebrow", text: "KEY TAKEAWAYS" },
              ...pack.slideBullets.map((txt, idx) => ({
                id: `tk-${idx}`,
                format: "paragraph" as const,
                text: `• ${txt}`,
              })),
            ],
          },
        ],
      },
    ],
  };
}

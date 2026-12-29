import type { APIRoute } from "astro";
import crypto from "node:crypto";
import {
  COURSE_ARCHETYPES,
  createAcademyItem,
  defaultFunnelVisibility,
  getAcademyItemById,
  updateAcademyItem,
  type AcademySlide,
} from "../../../../lib/academyDb";
import {
  buildAcademySystemPrompt,
  normalizeGeneratedSlides,
  translateCourseToSpanish,
} from "../../../../lib/academyGenerator";
import { auditSlideQuality } from "../../../../lib/coursePipeline";
import { generateAndSaveCourseImages } from "../../../../lib/courseImageGenerator";
import { getTemplatePackShowcase } from "../../../../data/templatePackShowcase";
import { generateStructuredJson } from "../../../../lib/aiJsonClient";
import { createBlogPost, getBlogPostById, updateBlogPost, type BlogSection } from "../../../../lib/blogDb";
import { getCampaignById, updateCampaign } from "../../../../lib/campaignDb";
import { hasValidStudioSession } from "../../../../lib/studioAuth";
import type { UpsellConfig } from "../../../../lib/upsell";

export const prerender = false;

type StepName = "blueprint" | "course" | "guide" | "blog";

function normalizeSlides(rawSlides: any[]): AcademySlide[] {
  if (!Array.isArray(rawSlides)) return [];
  return rawSlides.slice(0, 14).map((s, idx) => ({
    id: String(s?.id || `slide_${idx + 1}_${crypto.randomBytes(2).toString("hex")}`),
    layout: String(s?.layout || (idx === 0 ? "cover" : idx === rawSlides.length - 1 ? "cta" : "split")) as any,
    eyebrow: String(s?.eyebrow || `MODULE ${String(idx + 1).padStart(2, "0")}`),
    title: String(s?.title || `Slide ${idx + 1}`),
    subtitle: String(s?.subtitle || ""),
    body: String(s?.body || ""),
    bullets: Array.isArray(s?.bullets) ? s.bullets.map((b: any) => String(b)).slice(0, 6) : [],
    ctaLabel: s?.ctaLabel ? String(s.ctaLabel) : undefined,
    ctaHref: s?.ctaHref ? String(s.ctaHref) : undefined,
    promptLabel: s?.promptLabel ? String(s.promptLabel) : undefined,
    promptCode: s?.promptCode ? String(s.promptCode) : undefined,
    statValue: s?.statValue ? String(s.statValue) : undefined,
    statLabel: s?.statLabel ? String(s.statLabel) : undefined,
    surfaceMode: idx % 3 === 1 ? "light" : "dark",
  }));
}

export const POST: APIRoute = async ({ params, request, cookies }) => {
  if (!hasValidStudioSession(cookies)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }

  const id = params.id || "";
  const campaign = await getCampaignById(id);
  if (!campaign) {
    return new Response(JSON.stringify({ error: "Campaign not found" }), { status: 404 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const step = String(body?.step || "") as StepName;
    const outputLanguage: "en" | "es" = body?.outputLanguage === "es" ? "es" : "en";
    const langRule =
      outputLanguage === "es"
        ? "Write ALL output in clear, natural Spanish (neutral Latin American / global Spanish), keeping technical terms where natural."
        : "Write ALL output in natural, persuasive American English (en-US).";
    const archListSummary = COURSE_ARCHETYPES.map((a) => `${a.id}: ${a.name} (${a.tagline})`).join("\n- ");
    const isAutoArch = campaign.archetype === "auto";
    const archMeta = COURSE_ARCHETYPES.find((a) => a.id === campaign.archetype) || COURSE_ARCHETYPES[3];

    if (step === "blueprint") {
      const sys = `You are the Adaptif Growth & Curriculum Architect.
Design a cohesive 4-piece marketing funnel blueprint (Blog -> Free Guide Download Landing -> Paid Course Landing + Slides -> ${
        campaign.funnelGoal === "plan" ? campaign.planName : "Paid Course Conversion"
      }).
Available Campaign Template Packs:
- ${archListSummary}

${isAutoArch ? "Choose the SINGLE best matching template pack id from the list above based on the campaign title and brief, and explain briefly why." : `Tailor everything to the "${archMeta.name}" (${archMeta.id}) template pack.`}

Return ONLY valid JSON:
{
  "recommendedArchetype": "one of: ${COURSE_ARCHETYPES.map((a) => a.id).join(" | ")}",
  "templateReason": "1 crisp sentence explaining why this template pack fits the campaign",
  "angle": "Core strategic angle in 1-2 sentences",
  "targetAudience": "Specific ICP / creator / team profile",
  "blogHook": "Top-of-funnel editorial hook for the Blog post",
  "guideHook": "Lead-magnet hook for the Free Guide download landing",
  "coursePromise": "Core transformation promise of the Paid Course landing",
  "ctaStrategy": "How each piece feeds the next",
  "blogTitle": "Suggested Blog post title (max 72 chars)",
  "guideTitle": "Suggested Free Guide title (max 68 chars)",
  "courseTitle": "Suggested Paid Course title (max 68 chars)"
}
Language: ${langRule} Never use em-dashes.`;
      const user = `Campaign Title: ${campaign.title}
Requested Template Pack: ${isAutoArch ? "AUTO (pick the best match)" : `${archMeta.name} (${archMeta.id})`}
Funnel Goal: ${campaign.funnelGoal === "plan" ? `Convert to ${campaign.planName}` : "Sell Paid Course"}
Brief: ${campaign.brief || campaign.title}`;

      const generated = await generateStructuredJson(sys, user);
      const validIds = COURSE_ARCHETYPES.map((a) => a.id);
      const pickedArchetype =
        isAutoArch && validIds.includes(generated?.recommendedArchetype)
          ? generated.recommendedArchetype
          : isAutoArch
            ? "creative-strategy"
            : campaign.archetype;

      const blueprint = {
        recommendedArchetype: pickedArchetype,
        templateReason: String(generated?.templateReason || ""),
        angle: String(generated?.angle || ""),
        targetAudience: String(generated?.targetAudience || ""),
        blogHook: String(generated?.blogHook || ""),
        guideHook: String(generated?.guideHook || ""),
        coursePromise: String(generated?.coursePromise || ""),
        ctaStrategy: String(generated?.ctaStrategy || ""),
        blogTitle: String(generated?.blogTitle || `${campaign.title}: Editorial Breakdown`),
        guideTitle: String(generated?.guideTitle || `${campaign.title} Quickstart Guide`),
        courseTitle: String(generated?.courseTitle || campaign.title),
      };

      const updated = await updateCampaign(campaign.id, {
        archetype: pickedArchetype,
        blueprint,
      });
      return new Response(JSON.stringify({ step, campaign: updated, blueprint }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (step === "course") {
      const bp = (campaign.blueprint || {}) as any;
      const archNote = `Archetype: ${archMeta.name} (${archMeta.badge}). Hero style: ${archMeta.heroStyle}. Specialized landing sections: ${archMeta.specializedSections.join(", ")}. Preferred slide focus: ${archMeta.slideFocus}.`;
      const sys = buildAcademySystemPrompt("course", outputLanguage, archNote);

      const user = `Campaign: ${campaign.title}
Brief: ${campaign.brief || campaign.title}
Course Promise: ${bp.coursePromise || campaign.brief || campaign.title}
Target Audience: ${bp.targetAudience || "Creative teams and AI builders"}
Suggested Course Title: ${bp.courseTitle || campaign.title}
Strategic Angle: ${bp.angle || campaign.brief || ""}`;

      const generated = await generateStructuredJson(sys, user);
      const slides = normalizeGeneratedSlides(generated?.slides || [], "course");
      const courseTitle = String(generated?.title || bp.courseTitle || campaign.title);
      const courseSubtitle = String(generated?.subtitle || "");
      const courseDesc = String(generated?.description || "");
      const courseCategory = String(generated?.category || archMeta.name);

      // Always generate Spanish slide deck alongside English so Slide Viewer EN/ES works immediately
      const esTranslation = await translateCourseToSpanish({
        title: courseTitle,
        subtitle: courseSubtitle,
        description: courseDesc,
        category: courseCategory,
        slides,
      });

      const upsell: UpsellConfig = {
        mode: campaign.funnelGoal === "plan" ? "custom" : "auto",
        enabled: true,
        kind: "plan",
        planName: campaign.planName || "Creative Plan",
        placement: "end",
        eyebrow: "SCALE WITH ADAPTIF",
        title: `Ready to apply this with ${campaign.planName || "Creative Plan"}?`,
        description: "Plug a dedicated AI-native creative team into your workflow with 48-hour turnarounds.",
        ctaLabel: `Explore ${campaign.planName || "Creative Plan"}`,
        ctaHref: "/pricing",
      };

      const rawFunnel =
        generated?.landingData?.funnel && typeof generated.landingData.funnel === "object"
          ? { ...generated.landingData.funnel }
          : undefined;

      const qualityReport = auditSlideQuality(slides);
      let archImages: Record<string, string> = {};
      if (campaign.archetype === "image-generation") {
        try {
          archImages = await generateAndSaveCourseImages(
            {
              courseTitle: String(generated?.title || campaign.title),
              category: String(generated?.category || archMeta.name),
              niche: campaign.brief || campaign.title,
              pack: campaign.archetype,
            },
            campaign.slug
          );
        } catch {
          archImages = {};
        }
      }
      const landingData: any = {
        heroBadge: String(generated?.landingData?.heroBadge || archMeta.badge.toUpperCase()),
        readTime: String(generated?.landingData?.readTime || `${slides.length} slides`),
        audience: String(generated?.landingData?.audience || bp.targetAudience || "Creative & AI Teams"),
        takeaways: Array.isArray(generated?.landingData?.takeaways)
          ? generated.landingData.takeaways.map(String).slice(0, 6)
          : [],
        faq: Array.isArray(generated?.landingData?.faq)
          ? generated.landingData.faq.map((f: any) => ({ q: String(f?.q ?? ""), a: String(f?.a ?? "") })).slice(0, 6)
          : [],
        funnelVisibility: defaultFunnelVisibility(undefined),
        funnel: rawFunnel,
        archetype: campaign.archetype,
        themePreset: campaign.themePreset,
        accentColor: getTemplatePackShowcase(campaign.archetype).accent,
        ...(Object.keys(archImages).length > 0 ? { archImages } : {}),
        qualityReport,
        freshness: {
          verifiedAt: new Date().toISOString(),
          pack: campaign.archetype,
        },
        upsell,
        ...(esTranslation ? esTranslation : {}),
      };

      let course = campaign.courseId ? await getAcademyItemById(campaign.courseId) : null;
      if (course) {
        course = await updateAcademyItem(course.id, {
          title: String(generated?.title || course.title),
          subtitle: String(generated?.subtitle || ""),
          description: String(generated?.description || ""),
          category: String(generated?.category || archMeta.name),
          landingData: {
            ...(course.landingData || {}),
            ...landingData,
            funnelVisibility: defaultFunnelVisibility(course.landingData?.funnelVisibility),
            funnel: rawFunnel || course.landingData?.funnel,
          },
          slides: slides.length > 0 ? slides : course.slides,
        });
      } else {
        course = await createAcademyItem({
          kind: "course",
          title: String(generated?.title || bp.courseTitle || campaign.title),
          subtitle: String(generated?.subtitle || ""),
          description: String(generated?.description || ""),
          category: String(generated?.category || archMeta.name),
          status: "draft",
          priceLabel: "$49",
          accessMode: "stripe_webhook",
          landingData,
          slides,
        });
      }

      const updated = await updateCampaign(campaign.id, { courseId: course?.id || null });
      return new Response(JSON.stringify({ step, campaign: updated, course }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (step === "guide") {
      const bp = (campaign.blueprint || {}) as any;
      const linkedCourse = campaign.courseId ? await getAcademyItemById(campaign.courseId) : null;

      const sys = `You are the Adaptif Lead Magnet & Handbook Writer.
Create a concise, high-value FREE Guide (lead magnet) that gives immediate wins and naturally leads readers to enroll in the Paid Course.
Return ONLY valid JSON:
{
  "title": "Guide title (max 68 chars)",
  "subtitle": "1-2 sentence hook",
  "description": "2 sentence summary",
  "category": "${archMeta.name}",
  "heroBadge": "FREE PLAYBOOK",
  "readTime": "8 min read",
  "audience": "Who benefits most",
  "takeaways": ["Win 1", "Win 2", "Win 3"],
  "slides": [
    {
      "layout": "cover",
      "eyebrow": "FREE GUIDE",
      "title": "Guide Title",
      "subtitle": "Subtitle",
      "body": "Intro text",
      "bullets": []
    }
  ]
}
Generate 6 to 7 crisp slides (starting with "cover" and ending with "cta" pointing to the course). Language: ${langRule} Never use em-dashes.`;

      const user = `Campaign: ${campaign.title}
Guide Hook: ${bp.guideHook || campaign.brief || campaign.title}
Target Course to Promote: ${linkedCourse?.title || bp.courseTitle || campaign.title}
Suggested Guide Title: ${bp.guideTitle || `${campaign.title} Quickstart Guide`}`;

      const generated = await generateStructuredJson(sys, user);
      const slides = normalizeSlides(generated?.slides || []);
      const upsell: UpsellConfig = linkedCourse
        ? {
            mode: "custom",
            enabled: true,
            kind: "course",
            targetSlug: linkedCourse.slug,
            placement: "both",
            eyebrow: "NEXT STEP: FULL COURSE",
            title: linkedCourse.title,
            description: linkedCourse.subtitle || "Master the complete workflow, templates, and slide deck.",
            ctaLabel: "Explore Full Course",
            ctaHref: `/academy/courses/${linkedCourse.slug}`,
          }
        : {
            mode: "auto",
            enabled: true,
            kind: "course",
            placement: "both",
          };

      const landingData = {
        heroBadge: String(generated?.heroBadge || "FREE PLAYBOOK"),
        readTime: String(generated?.readTime || "8 min read"),
        audience: String(generated?.audience || bp.targetAudience || "Creative Teams"),
        takeaways: Array.isArray(generated?.takeaways) ? generated.takeaways.map(String).slice(0, 5) : [],
        faq: [],
        archetype: campaign.archetype,
        themePreset: campaign.themePreset,
        upsell,
      };

      let guide = campaign.guideId ? await getAcademyItemById(campaign.guideId) : null;
      if (guide) {
        guide = await updateAcademyItem(guide.id, {
          title: String(generated?.title || guide.title),
          subtitle: String(generated?.subtitle || ""),
          description: String(generated?.description || ""),
          category: String(generated?.category || archMeta.name),
          landingData: { ...(guide.landingData || {}), ...landingData },
          slides,
        });
      } else {
        guide = await createAcademyItem({
          kind: "guide",
          title: String(generated?.title || bp.guideTitle || `${campaign.title} Guide`),
          subtitle: String(generated?.subtitle || ""),
          description: String(generated?.description || ""),
          category: String(generated?.category || archMeta.name),
          status: "draft",
          priceLabel: "Free",
          accessMode: "open",
          landingData,
          slides,
        });
      }

      const updated = await updateCampaign(campaign.id, { guideId: guide?.id || null });
      return new Response(JSON.stringify({ step, campaign: updated, guide }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (step === "blog") {
      const bp = (campaign.blueprint || {}) as any;
      const linkedGuide = campaign.guideId ? await getAcademyItemById(campaign.guideId) : null;
      const linkedCourse = campaign.courseId ? await getAcademyItemById(campaign.courseId) : null;

      const sys = `You are the Adaptif Editorial & Growth Strategist.
Write an authoritative top-of-funnel blog post that educates the reader and feeds them into the Free Guide / Course funnel.
Return ONLY valid JSON:
{
  "eyebrow": "SHORT UPPERCASE KICKER",
  "title": "Compelling blog headline (max 75 chars)",
  "subtitle": "Crisp 1-2 sentence lead summary",
  "excerpt": "2 sentence card summary",
  "category": "AI Workflows",
  "readTime": "5 min read",
  "sections": [
    {
      "columnsCount": 1,
      "columns": [
        {
          "type": "text",
          "blocks": [
            { "format": "eyebrow", "text": "SECTION KICKER" },
            { "format": "title", "text": "Main heading part" },
            { "format": "title_highlight", "text": "highlighted ending." },
            { "format": "paragraph", "text": "Insightful paragraph." }
          ]
        }
      ]
    }
  ]
}
Generate 4 to 5 sections mixing 1-column and 2-column layouts. Valid block formats: "eyebrow", "title", "title_highlight", "subtitle", "paragraph", "quote". Language: ${langRule} Never use em-dashes.`;

      const user = `Campaign: ${campaign.title}
Blog Hook: ${bp.blogHook || campaign.brief || campaign.title}
Suggested Blog Title: ${bp.blogTitle || campaign.title}
Funnel Next Step: ${linkedGuide ? `Free Guide "${linkedGuide.title}"` : linkedCourse ? `Course "${linkedCourse.title}"` : "Adaptif Academy"}`;

      const generated = await generateStructuredJson(sys, user);
      const sections: BlogSection[] = Array.isArray(generated?.sections) ? generated.sections : [];

      const upsell: UpsellConfig = linkedGuide
        ? {
            mode: "custom",
            enabled: true,
            kind: "guide",
            targetSlug: linkedGuide.slug,
            placement: "both",
            eyebrow: "FREE COMPANION GUIDE",
            title: linkedGuide.title,
            description: linkedGuide.subtitle || "Download the step-by-step playbook to put this into practice.",
            ctaLabel: "Get the Free Guide",
            ctaHref: `/academy/guides/${linkedGuide.slug}`,
          }
        : linkedCourse
          ? {
              mode: "custom",
              enabled: true,
              kind: "course",
              targetSlug: linkedCourse.slug,
              placement: "both",
              eyebrow: "FULL COURSE",
              title: linkedCourse.title,
              description: linkedCourse.subtitle || "Go deeper with the full course and interactive slide deck.",
              ctaLabel: "Explore the Course",
              ctaHref: `/academy/courses/${linkedCourse.slug}`,
            }
          : {
              mode: "auto",
              enabled: true,
              kind: "guide",
              placement: "both",
            };

      let post = campaign.blogPostId ? await getBlogPostById(campaign.blogPostId) : null;
      if (post) {
        post = await updateBlogPost(post.id, {
          title: String(generated?.title || post.title),
          subtitle: String(generated?.subtitle || ""),
          eyebrow: String(generated?.eyebrow || "INSIGHTS"),
          excerpt: String(generated?.excerpt || ""),
          category: String(generated?.category || "AI Workflows"),
          readTime: String(generated?.readTime || "5 min read"),
          sections,
          upsell,
        });
      } else {
        post = await createBlogPost({
          title: String(generated?.title || bp.blogTitle || campaign.title),
          subtitle: String(generated?.subtitle || ""),
          eyebrow: String(generated?.eyebrow || "INSIGHTS"),
          excerpt: String(generated?.excerpt || ""),
          category: String(generated?.category || "AI Workflows"),
          readTime: String(generated?.readTime || "5 min read"),
          status: "draft",
          sections,
          upsell,
        });
      }

      const updated = await updateCampaign(campaign.id, { blogPostId: post?.id || null });
      return new Response(JSON.stringify({ step, campaign: updated, post }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Invalid step" }), { status: 400 });
  } catch (err: any) {
    console.error("[campaign generate-step] Error:", err);
    return new Response(JSON.stringify({ error: err?.message || "Generation failed" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

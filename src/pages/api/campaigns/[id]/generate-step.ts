import type { APIRoute } from "astro";
import {
  COURSE_ARCHETYPES,
  createAcademyItem,
  defaultFunnelVisibility,
  getAcademyItemById,
  updateAcademyItem,
} from "../../../../lib/academyDb";
import {
  buildAcademySystemPrompt,
  normalizeGeneratedSlides,
  translateCourseToSpanish,
} from "../../../../lib/academyGenerator";
import {
  attachCourseImagesToSlides,
  auditSlideQuality,
  draftModuleSlides,
  enforceDeckRhythm,
  extractKnowledgeDossier,
  planCourseOutline,
} from "../../../../lib/coursePipeline";
import { generateAndSaveCourseImages } from "../../../../lib/courseImageGenerator";
import { getTemplatePackShowcase } from "../../../../data/templatePackShowcase";
import { generateStructuredJson } from "../../../../lib/aiJsonClient";
import { createBlogPost, getBlogPostById, updateBlogPost, type BlogSection } from "../../../../lib/blogDb";
import { getCampaignById, updateCampaign } from "../../../../lib/campaignDb";
import { hasValidStudioSession } from "../../../../lib/studioAuth";
import type { UpsellConfig } from "../../../../lib/upsell";

export const prerender = false;

type StepName =
  | "blueprint"
  | "slides"
  | "course-landing"
  | "course"
  | "guide-slides"
  | "guide-landing"
  | "guide"
  | "blog"
  | "improve-slides"
  | "launch-kit";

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
    const savedBp = (campaign.blueprint || {}) as any;
    const outputLanguage: "en" | "es" =
      body?.outputLanguage === "es" || (!body?.outputLanguage && savedBp.outputLanguage === "es")
        ? "es"
        : "en";
    const editorialTone = String(body?.editorialTone || savedBp.editorialTone || "direct-operator").trim();
    const artDirection = String(body?.artDirection || savedBp.artDirection || "").trim();
    const toneInstruction = `Editorial tone: ${editorialTone.replace(/-/g, " ")}.${artDirection ? ` Visual/brand direction: ${artDirection}.` : ""}`;
    const langRule =
      outputLanguage === "es"
        ? "Write ALL output in clear, natural Spanish (neutral Latin American / global Spanish), keeping technical terms where natural."
        : "Write ALL output in natural, persuasive American English (en-US).";
    const archListSummary = COURSE_ARCHETYPES.map((a) => `${a.id}: ${a.name} (${a.tagline})`).join("\n- ");
    const isAutoArch = campaign.archetype === "auto";
    const archMeta = COURSE_ARCHETYPES.find((a) => a.id === campaign.archetype) || COURSE_ARCHETYPES[3];
    const effectiveArchetype = isAutoArch ? archMeta.id : campaign.archetype;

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
        outputLanguage,
        editorialTone,
        ...(artDirection ? { artDirection } : {}),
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

    if (step === "slides" || step === "guide-slides") {
      const targetKind = step === "slides" ? "course" : "guide";
      const bp = (campaign.blueprint || {}) as any;
      const packShowcase = getTemplatePackShowcase(effectiveArchetype);
      const targetTitle =
        targetKind === "course"
          ? String(bp.courseTitle || campaign.title)
          : String(bp.guideTitle || `${campaign.title}: Free Guide`);
      const targetPromise =
        targetKind === "course"
          ? String(bp.coursePromise || campaign.brief || campaign.title)
          : String(bp.guideHook || campaign.brief || campaign.title);

      const dossier = await extractKnowledgeDossier(
        `${campaign.title}\n${campaign.brief || ""}\n${bp.angle || ""}\n${targetPromise}`,
        targetKind
      );
      const outline = await planCourseOutline(dossier, targetTitle, targetKind);
      const packLayouts = Array.isArray(packShowcase.recommendedLayouts)
        ? packShowcase.recommendedLayouts
        : [];
      const targetMods = outline.modules.slice(0, targetKind === "course" ? 4 : 3);
      const moduleResults = await Promise.all(
        targetMods.map((mod) => {
          const siblingTitles = targetMods
            .filter((m) => m.moduleNumber !== mod.moduleNumber)
            .map((m) => `Module ${m.moduleNumber}: ${m.title}`);
          return draftModuleSlides(dossier, outline, mod, outputLanguage, siblingTitles, packLayouts).catch(() => []);
        })
      );
      const drafted = moduleResults.flat();
      const rawSlides = [
        {
          layout: "cover",
          eyebrow: targetKind === "course" ? archMeta.badge.toUpperCase() : "FREE GUIDE",
          title: targetTitle,
          body: targetPromise,
          bullets: [],
        },
        ...drafted,
        {
          layout: "cta",
          eyebrow: "NEXT STEP",
          title: targetKind === "course" ? "Ready to ship this system?" : "Apply this playbook today",
          body: targetPromise,
          bullets: [],
        },
      ];
      let slides = enforceDeckRhythm(
        normalizeGeneratedSlides(rawSlides, targetKind),
        targetKind === "course" ? 16 : 12
      );
      const qualityReport = auditSlideQuality(slides);

      const existingId = targetKind === "course" ? campaign.courseId : campaign.guideId;
      let item = existingId ? await getAcademyItemById(existingId) : null;
      const landingData: any = {
        ...(item?.landingData || {}),
        heroBadge: targetKind === "course" ? archMeta.badge.toUpperCase() : "FREE GUIDE",
        readTime: `${slides.length} slides`,
        audience: String(bp.targetAudience || "Creative & AI Teams"),
        funnelVisibility: defaultFunnelVisibility(item?.landingData?.funnelVisibility),
        archetype: effectiveArchetype,
        themePreset: campaign.themePreset,
        accentColor: packShowcase.accent,
        qualityReport,
        slidesReady: true,
        landingReady: Boolean(item?.landingData?.landingReady),
        freshness: {
          verifiedAt: new Date().toISOString(),
          pack: effectiveArchetype,
        },
      };

      if (item) {
        item = await updateAcademyItem(item.id, {
          title: targetTitle,
          subtitle: targetPromise,
          category: archMeta.name,
          landingData,
          slides,
        });
      } else {
        item = await createAcademyItem({
          kind: targetKind,
          title: targetTitle,
          subtitle: targetPromise,
          description: targetPromise,
          category: archMeta.name,
          status: "draft",
          priceLabel: targetKind === "course" ? "$49" : "Free",
          accessMode: targetKind === "course" ? "stripe_webhook" : "free_lead",
          landingData,
          slides,
        });
      }

      const patch = targetKind === "course" ? { courseId: item?.id || null } : { guideId: item?.id || null };
      const updated = await updateCampaign(campaign.id, patch);
      return new Response(
        JSON.stringify({
          step,
          campaign: updated,
          ...(targetKind === "course" ? { course: item } : { guide: item }),
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    if (step === "course-landing" || step === "guide-landing") {
      const targetKind = step === "course-landing" ? "course" : "guide";
      const existingId = targetKind === "course" ? campaign.courseId : campaign.guideId;
      let item = existingId ? await getAcademyItemById(existingId) : null;
      if (!item) {
        return new Response(
          JSON.stringify({ error: `Generate ${targetKind === "course" ? "Course Slides" : "Guide Slides"} first.` }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }

      const bp = (campaign.blueprint || {}) as any;
      const packShowcase = getTemplatePackShowcase(effectiveArchetype);
      const slideOutline = (item.slides || [])
        .map((s, i) => `${i + 1}. ${s.title}${s.body ? ` - ${s.body.slice(0, 90)}` : ""}`)
        .join("\n");
      const sys = `You write high-converting landing page copy for an Adaptif ${targetKind === "course" ? "paid course" : "free downloadable guide"}. ${toneInstruction}
Return ONLY valid JSON:
{
  "subtitle": "Crisp 1-sentence value proposition",
  "description": "2-sentence overview",
  "heroBadge": "SHORT BADGE",
  "takeaways": ["4-6 specific outcomes"],
  "faq": [{ "q": "Question", "a": "Direct answer" }]
}`;
      const user = `Title: ${item.title}\nAudience: ${bp.targetAudience || "Creative teams"}\nPromise: ${bp.coursePromise || bp.guideHook || campaign.brief || ""}\n\nSLIDES:\n${slideOutline}`;
      const landingGen = await generateStructuredJson(sys, user);

      const updatedItem = await updateAcademyItem(item.id, {
        subtitle: String(landingGen?.subtitle || item.subtitle || ""),
        description: String(landingGen?.description || item.description || ""),
        landingData: {
          ...(item.landingData || {}),
          heroBadge: String(landingGen?.heroBadge || (targetKind === "course" ? archMeta.badge.toUpperCase() : "FREE GUIDE")),
          takeaways: Array.isArray(landingGen?.takeaways)
            ? landingGen.takeaways.map(String).slice(0, 6)
            : item.landingData?.takeaways || [],
          faq: Array.isArray(landingGen?.faq)
            ? landingGen.faq.map((f: any) => ({ q: String(f?.q ?? ""), a: String(f?.a ?? "") })).slice(0, 6)
            : item.landingData?.faq || [],
          archetype: effectiveArchetype,
          accentColor: packShowcase.accent,
          landingReady: true,
        },
      });

      return new Response(
        JSON.stringify({
          step,
          campaign,
          ...(targetKind === "course" ? { course: updatedItem } : { guide: updatedItem }),
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    if (step === "course") {
      const bp = (campaign.blueprint || {}) as any;
      const packShowcase = getTemplatePackShowcase(effectiveArchetype);
      const archNote = `Archetype: ${archMeta.name} (${archMeta.badge}). Hero style: ${archMeta.heroStyle}. Specialized landing sections: ${archMeta.specializedSections.join(", ")}. Preferred slide focus: ${archMeta.slideFocus}. ${toneInstruction}`;
      const sys = buildAcademySystemPrompt("course", outputLanguage, archNote);

      const user = `Campaign: ${campaign.title}
Brief: ${campaign.brief || campaign.title}
Course Promise: ${bp.coursePromise || campaign.brief || campaign.title}
Target Audience: ${bp.targetAudience || "Creative teams and AI builders"}
Suggested Course Title: ${bp.courseTitle || campaign.title}
Strategic Angle: ${bp.angle || campaign.brief || ""}`;

      // Stage 1: Landing & baseline deck via shared prompt
      const generated = await generateStructuredJson(sys, user);
      let slides = normalizeGeneratedSlides(generated?.slides || [], "course");

      // Stage 2: Upgrade deck depth using staged coursePipeline (dossier -> outline -> module drafts) when available
      if (campaign.brief && campaign.brief.trim().length >= 30) {
        try {
          const dossier = await extractKnowledgeDossier(
            `${campaign.title}\n${campaign.brief}\n${bp.angle || ""}\n${bp.coursePromise || ""}`,
            "course"
          );
          const outline = await planCourseOutline(dossier, String(generated?.title || bp.courseTitle || campaign.title), "course");
          if (outline.modules.length >= 3) {
            const targetMods = outline.modules.slice(0, 4);
            const packLayouts = Array.isArray(packShowcase.recommendedLayouts)
              ? packShowcase.recommendedLayouts
              : [];
            const moduleResults = await Promise.all(
              targetMods.map((mod) => {
                const siblingTitles = targetMods
                  .filter((m) => m.moduleNumber !== mod.moduleNumber)
                  .map((m) => `Module ${m.moduleNumber}: ${m.title}`);
                return draftModuleSlides(dossier, outline, mod, outputLanguage, siblingTitles, packLayouts).catch(() => []);
              })
            );
            const drafted = moduleResults.flat();
            if (drafted.length >= 10) {
              const firstCover = slides[0];
              const lastCta = slides[slides.length - 1];
              const combined = [
                ...(firstCover ? [firstCover] : []),
                ...drafted,
                ...(lastCta ? [lastCta] : []),
              ];
              slides = enforceDeckRhythm(normalizeGeneratedSlides(combined, "course"), 16);
            }
          }
        } catch (pipeErr) {
          console.warn("[campaign generate-step] Staged pipeline fallback to baseline deck:", pipeErr);
        }
      }
      const courseTitle = String(generated?.title || bp.courseTitle || campaign.title);
      const courseSubtitle = String(generated?.subtitle || "");
      const courseDesc = String(generated?.description || "");
      const courseCategory = String(generated?.category || archMeta.name);

      // Generate Spanish slide deck alongside English so Slide Viewer EN/ES works immediately; avoid redundant ES->ES translation
      const esTranslation =
        outputLanguage === "es"
          ? {
              titleEs: courseTitle,
              subtitleEs: courseSubtitle,
              descriptionEs: courseDesc,
              categoryEs: courseCategory,
              slidesEs: slides,
            }
          : await translateCourseToSpanish({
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
      try {
        archImages = await generateAndSaveCourseImages(
          {
            courseTitle: String(generated?.title || campaign.title),
            category: String(generated?.category || archMeta.name),
            niche: campaign.brief || campaign.title,
            pack: effectiveArchetype,
            paletteHint:
              artDirection ||
              `dark obsidian charcoal backdrop accented with ${packShowcase.accent} rim light`,
          },
          campaign.slug
        );
      } catch {
        archImages = {};
      }
      if (Object.keys(archImages).length > 0) {
        slides = attachCourseImagesToSlides(slides, archImages);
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
        archetype: effectiveArchetype,
        themePreset: campaign.themePreset,
        accentColor: packShowcase.accent,
        ...(Object.keys(archImages).length > 0 ? { archImages } : {}),
        qualityReport,
        freshness: {
          verifiedAt: new Date().toISOString(),
          pack: effectiveArchetype,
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
      const slides = normalizeGeneratedSlides(generated?.slides || [], "guide");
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
        archetype: effectiveArchetype,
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

    if (step === "improve-slides") {
      const course = campaign.courseId ? await getAcademyItemById(campaign.courseId) : null;
      if (!course || !Array.isArray(course.slides) || course.slides.length === 0) {
        return new Response(JSON.stringify({ error: "No course slides found to improve." }), { status: 404 });
      }

      const beforeReport = auditSlideQuality(course.slides);
      if (beforeReport.flaggedSlides.length === 0) {
        return new Response(
          JSON.stringify({ step, campaign, course, qualityReport: beforeReport, improvedCount: 0 }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      const targetIndices = beforeReport.flaggedSlides.map((f) => f.slideIndex);
      const slidesToFix = beforeReport.flaggedSlides.map((f) => ({
        slideIndex: f.slideIndex,
        issues: f.issues,
        slide: course.slides[f.slideIndex],
      }));

      const sys = `You are a senior curriculum editor fixing quality-flagged slides for a paid course ($45-$100).
For EACH slide in the input list:
- Rewrite ONLY the human-readable copy (title, body, bullets, callout) to eliminate ALL AI clichés, repeated opening phrases, and thin vague copy.
- Add concrete parameters, tool names, exact steps, {{variable}} prompt fragments, or a troubleshooting rule ("If X happens, change Y to Z").
- Keep id, layout, surfaceMode, eyebrow, image, and structure intact.
- ${toneInstruction}
- ${langRule}
- Never use em-dashes.

Return ONLY valid JSON:
{
  "fixed": [
    { "slideIndex": 0, "slide": { ...updated slide object... } }
  ]
}`;

      const generated = await generateStructuredJson(sys, JSON.stringify({ slidesToFix }));
      const fixedArr = Array.isArray(generated?.fixed) ? generated.fixed : [];
      const nextSlides = [...course.slides];
      let improvedCount = 0;

      for (const item of fixedArr) {
        const idx = Number(item?.slideIndex);
        if (!Number.isInteger(idx) || !targetIndices.includes(idx) || !item?.slide) continue;
        const orig = nextSlides[idx];
        nextSlides[idx] = {
          ...orig,
          title: String(item.slide.title || orig.title),
          body: String(item.slide.body || orig.body),
          bullets: Array.isArray(item.slide.bullets) ? item.slide.bullets.map(String) : orig.bullets,
          callout: item.slide.callout !== undefined ? String(item.slide.callout) : orig.callout,
        };
        improvedCount++;
      }

      const afterReport = auditSlideQuality(nextSlides);
      const updatedCourse = await updateAcademyItem(course.id, {
        slides: nextSlides,
        landingData: {
          ...(course.landingData || {}),
          qualityReport: afterReport,
        },
      });

      return new Response(
        JSON.stringify({
          step,
          campaign,
          course: updatedCourse,
          qualityReport: afterReport,
          improvedCount,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    if (step === "launch-kit") {
      const bp = (campaign.blueprint || {}) as any;
      const linkedCourse = campaign.courseId ? await getAcademyItemById(campaign.courseId) : null;
      const linkedGuide = campaign.guideId ? await getAcademyItemById(campaign.guideId) : null;
      const linkedBlog = campaign.blogPostId ? await getBlogPostById(campaign.blogPostId) : null;

      const sys = `You are a senior direct-response launch copywriter for Adaptif.
Create a concise, high-converting Launch Kit promoting this campaign funnel.
${toneInstruction}
Language: ${langRule}
Never use em-dashes or generic AI clichés ("unlock", "game-changer", "revolutionize", "elevate", "seamless").

Return ONLY valid JSON:
{
  "emails": [
    { "subject": "Email 1 subject (curiosity/problem)", "preview": "Preheader max 90 chars", "body": "3-4 crisp paragraphs ending with a clear CTA" },
    { "subject": "Email 2 subject (proof/framework)", "preview": "Preheader max 90 chars", "body": "3-4 crisp paragraphs ending with a clear CTA" },
    { "subject": "Email 3 subject (final call/offer)", "preview": "Preheader max 90 chars", "body": "3-4 crisp paragraphs ending with a clear CTA" }
  ],
  "socialHooks": [
    { "platform": "LinkedIn | TikTok | Meta | X", "hook": "Scroll-stopping opening hook (max 20 words)", "angle": "Short angle label" }
  ],
  "adCopies": [
    { "headline": "Punchy headline (max 45 chars)", "primaryText": "2 short conversion sentences", "cta": "Get Access" }
  ]
}
Provide EXACTLY 3 emails, 5 socialHooks, and 3 adCopies.`;

      const user = `Campaign: ${campaign.title}
Brief: ${campaign.brief || campaign.title}
Strategic Angle: ${bp.angle || ""}
Target Audience: ${bp.targetAudience || "Creative & AI Teams"}
Course Offer: ${linkedCourse ? `${linkedCourse.title} (${linkedCourse.priceLabel || "$49"})` : bp.courseTitle || campaign.title}
Free Guide: ${linkedGuide ? linkedGuide.title : bp.guideTitle || "Free Companion Guide"}
Blog Post: ${linkedBlog ? linkedBlog.title : bp.blogTitle || ""}`;

      const generated = await generateStructuredJson(sys, user);
      const launchKit = {
        emails: (Array.isArray(generated?.emails) ? generated.emails : []).slice(0, 3).map((e: any) => ({
          subject: String(e?.subject || "").trim(),
          preview: String(e?.preview || "").trim(),
          body: String(e?.body || "").trim(),
        })),
        socialHooks: (Array.isArray(generated?.socialHooks) ? generated.socialHooks : []).slice(0, 5).map((h: any) => ({
          platform: String(h?.platform || "Social").trim(),
          hook: String(h?.hook || "").trim(),
          angle: String(h?.angle || "").trim(),
        })),
        adCopies: (Array.isArray(generated?.adCopies) ? generated.adCopies : []).slice(0, 3).map((a: any) => ({
          headline: String(a?.headline || "").trim(),
          primaryText: String(a?.primaryText || "").trim(),
          cta: String(a?.cta || "Learn More").trim(),
        })),
        generatedAt: new Date().toISOString(),
      };

      const updated = await updateCampaign(campaign.id, {
        blueprint: {
          ...(campaign.blueprint || {}),
          launchKit,
        },
      });
      return new Response(JSON.stringify({ step, campaign: updated, launchKit }), {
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

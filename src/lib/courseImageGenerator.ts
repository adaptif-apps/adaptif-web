import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { put } from "@vercel/blob";
import { getAcademyAiCredentials, type CourseArchetype } from "./academyDb";

const IMAGE_MODELS = [
  "gemini-3.1-flash-image-preview",
  "gemini-2.5-flash-image",
  "gemini-3.1-flash-image",
];

export type CourseImageSlot =
  | "tokenGrammar"
  | "contactSheet"
  | "postPipeline"
  | "beforeFlat"
  | "afterEditorial"
  | "workflowWide"
  | "pillarQa"
  | "pillarFix"
  | "delivPdf"
  | "delivTemplates"
  | "delivChecklist";

export interface CourseImageContext {
  courseTitle: string;
  category: string;
  niche?: string;
  pack?: CourseArchetype | string;
  paletteHint?: string;
}

export interface ArchSectionImages {
  tokenGrammar: string;
  contactSheet: string;
  postPipeline: string;
}

export async function generateCourseImage(
  prompt: string,
  aspectRatio: "16:9" | "4:3" | "21:9" = "16:9"
): Promise<{ buffer: Buffer; ext: string } | null> {
  const { apiKey, provider } = await getAcademyAiCredentials();
  if (!apiKey || provider !== "gemini") return null;

  for (const model of IMAGE_MODELS) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseModalities: ["IMAGE"],
            imageConfig: { aspectRatio },
          },
        }),
        signal: AbortSignal.timeout(35000),
      });
      if (!res.ok) continue;
      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const imgPart = parts.find((p: any) => p?.inlineData?.data);
      if (!imgPart) continue;
      const mime = String(imgPart.inlineData.mimeType || "image/png");
      const ext = mime.includes("jpeg") || mime.includes("jpg") ? "jpg" : "png";
      return { buffer: Buffer.from(imgPart.inlineData.data, "base64"), ext };
    } catch {
      continue;
    }
  }
  return null;
}

const PACK_VISUAL_DIRECTIONS: Record<string, string> = {
  "image-generation": "editorial product photography, sculpted studio rim lighting, clean cyclorama depth, 85mm lens",
  "video-generation": "cinematic film still, anamorphic lens flare restraint, motion storyboard lighting, subtle violet-slate atmosphere",
  automations: "precision dark industrial engineering desk, modular matte-black hardware nodes, emerald status light accent",
  "creative-strategy": "luxury architecture studio table, warm amber key light, physical moodboard material swatches, calm executive mood",
  "ai-marketing": "high-contrast commercial campaign studio, dramatic dark backdrop with subtle rose-coral rim light, crisp focal subject",
  "ai-web-design": "minimalist dark design studio aesthetic, anodized aluminum surfaces, cool ice-blue specular edge lighting",
};

/**
 * Modular Nano Banana prompt builder adapted to any course topic, niche, and template pack.
 * Every slot enforces clean studio direction with zero baked-in text, logos, or watermarks.
 */
export function buildModularCourseImagePrompts(
  ctx: CourseImageContext
): Record<CourseImageSlot, string> {
  const subject = ctx.niche || ctx.courseTitle;
  const packKey = String(ctx.pack || "image-generation");
  const packArtDir = PACK_VISUAL_DIRECTIONS[packKey] || PACK_VISUAL_DIRECTIONS["image-generation"];
  const palette = ctx.paletteHint || `dark obsidian charcoal backdrop aligned with ${packArtDir}`;
  const rules = `Course context: "${ctx.courseTitle}" (${ctx.category}, pack: ${packKey}). ZERO text, ZERO labels, ZERO watermarks, ZERO logos.`;

  return {
    tokenGrammar: `Single editorial hero product photograph of ${subject}, shot on 85mm f/1.8 lens with sculpted rim lighting and shallow depth of field. Aesthetic: ${palette}. ${rules}`,
    contactSheet: `Clean seamless 2x2 studio contact sheet grid showing the EXACT SAME ${subject} from four consistent angles (front, three-quarter, macro detail, editorial profile), uniform studio lighting, thin dark grid dividers. Aesthetic: ${palette}. ${rules}`,
    postPipeline: `Ultra-sharp 4K macro commercial advertising photograph highlighting tactile real surface texture and micro-contrast on the right half, with generous clean dark negative space on the left half for copy. Aesthetic: ${palette}. ${rules}`,
    beforeFlat: `Unflattering flat amateur smartphone snapshot of ${subject} under harsh overhead fluorescent office lighting, muted dull contrast, slight clutter, wrinkled unstyled presentation, intentionally mediocre "before" reference. ${rules}`,
    afterEditorial: `Award-winning luxury commercial studio photograph of the exact same ${subject}, dramatic sculpted lighting, crisp color grading, magazine-ready composition, unmistakable high-budget "after" result. Aesthetic: ${palette}. ${rules}`,
    workflowWide: `Wide cinematic dark-studio editorial showcase photograph of ${subject} styled with subtle floating lighting cues and generous balanced negative space across the frame for UI callouts. Aesthetic: ${palette}. ${rules}`,
    pillarQa: `Precision macro quality inspection studio photograph of ${subject} under a dark metal magnifying loupe revealing sharp micro textures and craftsmanship. Aesthetic: ${palette}. ${rules}`,
    pillarFix: `Minimalist dark creative director studio desk with camera lens, neutral grey calibration sphere, and swatches representing systematic troubleshooting for ${subject}. Aesthetic: ${palette}. ${rules}`,
    delivPdf: `Thick matte-black hardcover design handbook lying slightly open on dark slate beside a matte-black pen, showing crisp visual spreads inspired by ${subject}. Aesthetic: ${palette}. ${rules}`,
    delivTemplates: `Symmetrical fanned stack of matte-black reference cards and minimalist material swatch boards for ${subject} on dark charcoal stone. Aesthetic: ${palette}. ${rules}`,
    delivChecklist: `Angled overhead shot of a sleek dark aluminum clipboard holding a minimalist dark checklist sheet beside a stylus and sample swatch for ${subject}. Aesthetic: ${palette}. ${rules}`,
  };
}

export function buildArchImagePrompts(courseTitle: string, category: string) {
  const all = buildModularCourseImagePrompts({ courseTitle, category });
  return {
    tokenGrammar: all.tokenGrammar,
    contactSheet: all.contactSheet,
    postPipeline: all.postPipeline,
  };
}

export async function generateAndSaveCourseImages(
  ctx: CourseImageContext,
  slugPrefix: string,
  slots: CourseImageSlot[] = [
    "tokenGrammar",
    "contactSheet",
    "postPipeline",
    "beforeFlat",
    "afterEditorial",
    "workflowWide",
  ]
): Promise<Partial<Record<CourseImageSlot, string>>> {
  const prompts = buildModularCourseImagePrompts(ctx);
  const blobToken = process.env.BLOB_READ_WRITE_TOKEN || import.meta.env.BLOB_READ_WRITE_TOKEN || "";
  const outDir = path.resolve(process.cwd(), "public/images/academy-generated");
  if (!blobToken) {
    await fs.mkdir(outDir, { recursive: true });
  }
  const hash = crypto.createHash("sha1").update(`${slugPrefix}-${Date.now()}`).digest("hex").slice(0, 6);

  const results = await Promise.all(
    slots.map(async (slot) => {
      const img = await generateCourseImage(prompts[slot], "16:9");
      if (!img) return [slot, ""] as const;
      const fileName = `${slugPrefix}-${slot}-${hash}.${img.ext}`;
      if (blobToken) {
        try {
          const uploaded = await put(`academy-generated/${fileName}`, img.buffer, {
            access: "public",
            contentType: img.ext === "jpg" ? "image/jpeg" : "image/png",
            token: blobToken,
            addRandomSuffix: false,
          });
          return [slot, uploaded.url] as const;
        } catch (err) {
          console.warn("[courseImageGenerator] Vercel Blob upload failed, falling back to local:", err);
        }
      }
      await fs.mkdir(outDir, { recursive: true });
      await fs.writeFile(path.join(outDir, fileName), img.buffer);
      return [slot, `/images/academy-generated/${fileName}`] as const;
    })
  );

  const out: Partial<Record<CourseImageSlot, string>> = {};
  for (const [k, url] of results) {
    if (url) out[k] = url;
  }
  return out;
}

export async function generateAndSaveArchImages(
  courseTitle: string,
  category: string,
  slugPrefix: string
): Promise<Partial<ArchSectionImages>> {
  return generateAndSaveCourseImages({ courseTitle, category }, slugPrefix, [
    "tokenGrammar",
    "contactSheet",
    "postPipeline",
  ]);
}

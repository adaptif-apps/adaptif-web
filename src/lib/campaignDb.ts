import { neon } from "@neondatabase/serverless";
import crypto from "node:crypto";
import type { CourseArchetype, CourseThemePreset } from "./academyDb";

export type CampaignFunnelGoal = "course" | "plan";
export type CampaignStatus = "draft" | "active" | "archived";

export interface CampaignLaunchKit {
  emails: Array<{ subject: string; preview: string; body: string }>;
  socialHooks: Array<{ platform: string; hook: string; angle: string }>;
  adCopies: Array<{ headline: string; primaryText: string; cta: string }>;
  generatedAt: string;
}

export interface CampaignBlueprint {
  angle?: string;
  targetAudience?: string;
  blogHook?: string;
  guideHook?: string;
  coursePromise?: string;
  ctaStrategy?: string;
  blogTitle?: string;
  guideTitle?: string;
  courseTitle?: string;
  recommendedArchetype?: CourseArchetype;
  templateReason?: string;
  outputLanguage?: "en" | "es";
  editorialTone?: string;
  artDirection?: string;
  launchKit?: CampaignLaunchKit;
}

export interface Campaign {
  id: string;
  slug: string;
  title: string;
  brief: string;
  archetype: CourseArchetype | "auto";
  themePreset: CourseThemePreset;
  funnelGoal: CampaignFunnelGoal;
  planName: string;
  status: CampaignStatus;
  blogPostId: string | null;
  guideId: string | null;
  courseId: string | null;
  blueprint: CampaignBlueprint;
  createdAt: string;
  updatedAt: string;
}

function getSql() {
  const url = process.env.DATABASE_URL || import.meta.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not configured.");
  }
  return neon(url);
}

export function slugifyCampaign(input: string): string {
  return (
    input
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 72) || "campaign"
  );
}

function mapRow(row: any): Campaign {
  return {
    id: String(row.id),
    slug: String(row.slug),
    title: String(row.title ?? ""),
    brief: String(row.brief ?? ""),
    archetype: (row.archetype || "auto") as CourseArchetype | "auto",
    themePreset: (row.theme_preset || "obsidian-editorial") as CourseThemePreset,
    funnelGoal: row.funnel_goal === "plan" ? "plan" : "course",
    planName: String(row.plan_name ?? "Creative Plan"),
    status: (row.status === "active" || row.status === "archived" ? row.status : "draft") as CampaignStatus,
    blogPostId: row.blog_post_id ? String(row.blog_post_id) : null,
    guideId: row.guide_id ? String(row.guide_id) : null,
    courseId: row.course_id ? String(row.course_id) : null,
    blueprint: (row.blueprint && typeof row.blueprint === "object" ? row.blueprint : {}) as CampaignBlueprint,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : "",
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : "",
  };
}

let tableEnsured = false;

export async function ensureCampaignsTable() {
  if (tableEnsured) return;
  const sql = getSql();
  await sql`
    CREATE TABLE IF NOT EXISTS campaigns (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      brief TEXT NOT NULL DEFAULT '',
      archetype TEXT NOT NULL DEFAULT 'creative-strategy',
      theme_preset TEXT NOT NULL DEFAULT 'obsidian-editorial',
      funnel_goal TEXT NOT NULL DEFAULT 'course',
      plan_name TEXT NOT NULL DEFAULT 'Creative Plan',
      status TEXT NOT NULL DEFAULT 'draft',
      blog_post_id TEXT NULL,
      guide_id TEXT NULL,
      course_id TEXT NULL,
      blueprint JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  tableEnsured = true;
}

export async function listCampaigns(): Promise<Campaign[]> {
  try {
    await ensureCampaignsTable();
    const sql = getSql();
    const rows = await sql`SELECT * FROM campaigns ORDER BY updated_at DESC, created_at DESC`;
    return rows.map(mapRow);
  } catch (err) {
    console.error("[campaignDb] Failed to list campaigns:", err);
    return [];
  }
}

export async function getCampaignById(id: string): Promise<Campaign | null> {
  try {
    await ensureCampaignsTable();
    const sql = getSql();
    const rows = await sql`SELECT * FROM campaigns WHERE id = ${id} LIMIT 1`;
    return rows[0] ? mapRow(rows[0]) : null;
  } catch (err) {
    console.error("[campaignDb] Failed to get campaign:", err);
    return null;
  }
}

export async function createCampaign(input: {
  title: string;
  brief?: string;
  archetype?: CourseArchetype | "auto";
  themePreset?: CourseThemePreset;
  funnelGoal?: CampaignFunnelGoal;
  planName?: string;
  status?: CampaignStatus;
  blogPostId?: string | null;
  guideId?: string | null;
  courseId?: string | null;
  blueprint?: CampaignBlueprint;
}): Promise<Campaign> {
  await ensureCampaignsTable();
  const sql = getSql();
  const id = `cmp_${crypto.randomBytes(6).toString("hex")}`;
  const baseSlug = slugifyCampaign(input.title || "campaign");
  const slug = `${baseSlug}-${crypto.randomBytes(2).toString("hex")}`;
  const archetype = input.archetype || "creative-strategy";
  const themePreset = input.themePreset || "obsidian-editorial";
  const funnelGoal = input.funnelGoal === "plan" ? "plan" : "course";
  const planName = input.planName || "Creative Plan";
  const status = input.status || "draft";
  const blueprint = input.blueprint || {};

  const rows = await sql`
    INSERT INTO campaigns (
      id, slug, title, brief, archetype, theme_preset, funnel_goal, plan_name,
      status, blog_post_id, guide_id, course_id, blueprint
    ) VALUES (
      ${id}, ${slug}, ${input.title.trim() || "Untitled Campaign"}, ${input.brief?.trim() || ""},
      ${archetype}, ${themePreset}, ${funnelGoal}, ${planName},
      ${status}, ${input.blogPostId ?? null}, ${input.guideId ?? null}, ${input.courseId ?? null},
      ${JSON.stringify(blueprint)}::jsonb
    )
    RETURNING *
  `;
  return mapRow(rows[0]);
}

export async function updateCampaign(
  id: string,
  patch: Partial<{
    title: string;
    brief: string;
    archetype: CourseArchetype | "auto";
    themePreset: CourseThemePreset;
    funnelGoal: CampaignFunnelGoal;
    planName: string;
    status: CampaignStatus;
    blogPostId: string | null;
    guideId: string | null;
    courseId: string | null;
    blueprint: CampaignBlueprint;
  }>
): Promise<Campaign | null> {
  await ensureCampaignsTable();
  const existing = await getCampaignById(id);
  if (!existing) return null;

  const sql = getSql();
  const rows = await sql`
    UPDATE campaigns SET
      title = ${patch.title !== undefined ? patch.title : existing.title},
      brief = ${patch.brief !== undefined ? patch.brief : existing.brief},
      archetype = ${patch.archetype !== undefined ? patch.archetype : existing.archetype},
      theme_preset = ${patch.themePreset !== undefined ? patch.themePreset : existing.themePreset},
      funnel_goal = ${patch.funnelGoal !== undefined ? patch.funnelGoal : existing.funnelGoal},
      plan_name = ${patch.planName !== undefined ? patch.planName : existing.planName},
      status = ${patch.status !== undefined ? patch.status : existing.status},
      blog_post_id = ${patch.blogPostId !== undefined ? patch.blogPostId : existing.blogPostId},
      guide_id = ${patch.guideId !== undefined ? patch.guideId : existing.guideId},
      course_id = ${patch.courseId !== undefined ? patch.courseId : existing.courseId},
      blueprint = ${JSON.stringify(patch.blueprint !== undefined ? patch.blueprint : existing.blueprint)}::jsonb,
      updated_at = NOW()
    WHERE id = ${id}
    RETURNING *
  `;
  return rows[0] ? mapRow(rows[0]) : null;
}

export async function deleteCampaign(id: string): Promise<boolean> {
  await ensureCampaignsTable();
  const sql = getSql();
  const rows = await sql`DELETE FROM campaigns WHERE id = ${id} RETURNING id`;
  return rows.length > 0;
}

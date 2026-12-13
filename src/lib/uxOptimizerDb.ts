import { neon } from "@neondatabase/serverless";
import { getPageContent, normalizeCmsPath, savePageContent, type CmsFieldValue } from "./cmsContentDb";

export interface TelemetryEventInput {
  path: string;
  eventType: "pageview" | "click" | "dead_click" | "rage_click" | "section_view" | "conversion";
  cmsKey?: string;
  sectionId?: string;
  sectionTitle?: string;
  elementText?: string;
  elementTag?: string;
  viewport?: "desktop" | "mobile";
  xPct?: number;
  yPct?: number;
  durationMs?: number;
}

export type RecommendationStatus = "pending" | "applied" | "archived";
export type RecommendationImpact = "high" | "medium" | "low";
export type RecommendationCategory = "copy" | "cta" | "navigation" | "layout";

export interface UxRecommendation {
  id: number;
  batchDate: string;
  path: string;
  sectionId: string;
  sectionTitle: string;
  cmsKey: string;
  title: string;
  reason: string;
  impact: RecommendationImpact;
  category: RecommendationCategory;
  beforeValue: CmsFieldValue;
  afterValue: CmsFieldValue;
  metricSnapshot: Record<string, number | string>;
  status: RecommendationStatus;
  appliedAt: string | null;
  archivedAt: string | null;
  createdAt: string;
}

export interface TelemetrySummary {
  totalPageviews: number;
  totalClicks: number;
  totalDeadClicks: number;
  totalRageClicks: number;
  totalConversions: number;
  topDeadSpots: {
    path: string;
    sectionTitle: string;
    elementText: string;
    cmsKey: string;
    count: number;
  }[];
  topPages: {
    path: string;
    views: number;
    clicks: number;
    conversions: number;
  }[];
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

let tablesReady = false;

async function ensureUxTables() {
  if (tablesReady) return;
  const sql = getSql();
  await sql`
    CREATE TABLE IF NOT EXISTS ux_telemetry_events (
      id SERIAL PRIMARY KEY,
      path TEXT NOT NULL,
      event_type TEXT NOT NULL,
      cms_key TEXT DEFAULT '',
      section_id TEXT DEFAULT '',
      section_title TEXT DEFAULT '',
      element_text TEXT DEFAULT '',
      element_tag TEXT DEFAULT '',
      viewport TEXT DEFAULT 'desktop',
      x_pct REAL DEFAULT 0,
      y_pct REAL DEFAULT 0,
      duration_ms INTEGER DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_ux_telemetry_created_at
    ON ux_telemetry_events (created_at DESC)
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS ux_recommendations (
      id SERIAL PRIMARY KEY,
      batch_date DATE NOT NULL DEFAULT CURRENT_DATE,
      path TEXT NOT NULL,
      section_id TEXT DEFAULT '',
      section_title TEXT DEFAULT '',
      cms_key TEXT DEFAULT '',
      title TEXT NOT NULL,
      reason TEXT NOT NULL,
      impact TEXT NOT NULL DEFAULT 'medium',
      category TEXT NOT NULL DEFAULT 'copy',
      before_value JSONB NOT NULL DEFAULT '{}'::jsonb,
      after_value JSONB NOT NULL DEFAULT '{}'::jsonb,
      metric_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
      status TEXT NOT NULL DEFAULT 'pending',
      applied_at TIMESTAMPTZ,
      archived_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  tablesReady = true;
}

export async function recordTelemetryBatch(events: TelemetryEventInput[]): Promise<number> {
  if (!Array.isArray(events) || events.length === 0) return 0;
  await ensureUxTables();
  const sql = getSql();
  const allowed = new Set(["pageview", "click", "dead_click", "rage_click", "section_view", "conversion"]);
  const cleaned = events
    .slice(0, 30)
    .filter((e) => e && allowed.has(e.eventType))
    .map((e) => ({
      path: normalizeCmsPath(e.path || "/"),
      eventType: e.eventType,
      cmsKey: String(e.cmsKey || "").slice(0, 120),
      sectionId: String(e.sectionId || "").slice(0, 120),
      sectionTitle: String(e.sectionTitle || "").slice(0, 160),
      elementText: String(e.elementText || "").slice(0, 160),
      elementTag: String(e.elementTag || "").slice(0, 32),
      viewport: e.viewport === "mobile" ? "mobile" : "desktop",
      xPct: Number.isFinite(e.xPct) ? Math.max(0, Math.min(100, Number(e.xPct))) : 0,
      yPct: Number.isFinite(e.yPct) ? Math.max(0, Math.min(100, Number(e.yPct))) : 0,
      durationMs: Number.isFinite(e.durationMs) ? Math.max(0, Math.min(600000, Math.round(Number(e.durationMs)))) : 0,
    }));

  if (cleaned.length === 0) return 0;

  for (const item of cleaned) {
    await sql`
      INSERT INTO ux_telemetry_events (
        path, event_type, cms_key, section_id, section_title,
        element_text, element_tag, viewport, x_pct, y_pct, duration_ms
      )
      VALUES (
        ${item.path}, ${item.eventType}, ${item.cmsKey}, ${item.sectionId}, ${item.sectionTitle},
        ${item.elementText}, ${item.elementTag}, ${item.viewport}, ${item.xPct}, ${item.yPct}, ${item.durationMs}
      )
    `;
  }
  return cleaned.length;
}

export async function getTelemetrySummary(days = 7): Promise<TelemetrySummary> {
  await ensureUxTables();
  const sql = getSql();
  const safeDays = Math.max(1, Math.min(90, Math.round(days)));

  const [totalsRows, deadSpotRows, topPageRows] = await Promise.all([
    sql`
      SELECT
        COUNT(*) FILTER (WHERE event_type = 'pageview')::int AS pageviews,
        COUNT(*) FILTER (WHERE event_type = 'click')::int AS clicks,
        COUNT(*) FILTER (WHERE event_type = 'dead_click')::int AS dead_clicks,
        COUNT(*) FILTER (WHERE event_type = 'rage_click')::int AS rage_clicks,
        COUNT(*) FILTER (WHERE event_type = 'conversion')::int AS conversions
      FROM ux_telemetry_events
      WHERE created_at >= NOW() - (${safeDays} || ' days')::interval
    `,
    sql`
      SELECT path, section_title, element_text, cms_key, COUNT(*)::int AS cnt
      FROM ux_telemetry_events
      WHERE created_at >= NOW() - (${safeDays} || ' days')::interval
        AND event_type IN ('dead_click', 'rage_click')
      GROUP BY path, section_title, element_text, cms_key
      ORDER BY cnt DESC
      LIMIT 6
    `,
    sql`
      SELECT
        path,
        COUNT(*) FILTER (WHERE event_type = 'pageview')::int AS views,
        COUNT(*) FILTER (WHERE event_type = 'click')::int AS clicks,
        COUNT(*) FILTER (WHERE event_type = 'conversion')::int AS conversions
      FROM ux_telemetry_events
      WHERE created_at >= NOW() - (${safeDays} || ' days')::interval
      GROUP BY path
      ORDER BY views DESC, clicks DESC
      LIMIT 8
    `,
  ]);

  const t = totalsRows[0] || {};
  return {
    totalPageviews: Number(t.pageviews || 0),
    totalClicks: Number(t.clicks || 0),
    totalDeadClicks: Number(t.dead_clicks || 0),
    totalRageClicks: Number(t.rage_clicks || 0),
    totalConversions: Number(t.conversions || 0),
    topDeadSpots: deadSpotRows.map((r: any) => ({
      path: String(r.path || "/"),
      sectionTitle: String(r.section_title || "Page Section"),
      elementText: String(r.element_text || "Interactive-looking element"),
      cmsKey: String(r.cms_key || ""),
      count: Number(r.cnt || 0),
    })),
    topPages: topPageRows.map((r: any) => ({
      path: String(r.path || "/"),
      views: Number(r.views || 0),
      clicks: Number(r.clicks || 0),
      conversions: Number(r.conversions || 0),
    })),
  };
}

function mapRecommendationRow(row: any): UxRecommendation {
  return {
    id: Number(row.id),
    batchDate: row.batch_date ? String(row.batch_date).slice(0, 10) : new Date().toISOString().slice(0, 10),
    path: String(row.path || "/"),
    sectionId: String(row.section_id || ""),
    sectionTitle: String(row.section_title || ""),
    cmsKey: String(row.cms_key || ""),
    title: String(row.title || ""),
    reason: String(row.reason || ""),
    impact: (row.impact as RecommendationImpact) || "medium",
    category: (row.category as RecommendationCategory) || "copy",
    beforeValue: (row.before_value as CmsFieldValue) || {},
    afterValue: (row.after_value as CmsFieldValue) || {},
    metricSnapshot: (row.metric_snapshot as Record<string, number | string>) || {},
    status: (row.status as RecommendationStatus) || "pending",
    appliedAt: row.applied_at ? new Date(row.applied_at).toISOString() : null,
    archivedAt: row.archived_at ? new Date(row.archived_at).toISOString() : null,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
  };
}

interface CandidateSeed {
  path: string;
  sectionId: string;
  sectionTitle: string;
  cmsKey: string;
  title: string;
  reason: string;
  impact: RecommendationImpact;
  category: RecommendationCategory;
  beforeValue: CmsFieldValue;
  afterValue: CmsFieldValue;
  metricSnapshot: Record<string, number | string>;
}

const CURATED_UX_PLAYBOOK: CandidateSeed[] = [
  {
    path: "/",
    sectionId: "hero",
    sectionTitle: "Homepage Hero",
    cmsKey: "hero:a:0",
    title: "Clarify primary Hero CTA for faster action",
    reason: "Replacing generic action wording with outcome-oriented CTA copy increases click-through rate on first-time visitors.",
    impact: "high",
    category: "cta",
    beforeValue: { text: "Book a Call" },
    afterValue: { text: "Book Free Strategy Call" },
    metricSnapshot: { benchmarkLift: "+18% CTR", placement: "Above the fold" },
  },
  {
    path: "/",
    sectionId: "services",
    sectionTitle: "Services Carousel",
    cmsKey: "services:p:0",
    title: "Highlight 48-hour turnaround in Services intro",
    reason: "Visitors comparing agency retainers look for turnaround speed before scrolling to Pricing.",
    impact: "medium",
    category: "copy",
    beforeValue: { text: "All 21+ services included in your subscription. Unlimited requests & revisions." },
    afterValue: { text: "All 21+ services included in one flat subscription. 48-hour turnarounds, unlimited revisions." },
    metricSnapshot: { benchmarkLift: "+12% scroll depth", placement: "Mid-page" },
  },
  {
    path: "/pricing",
    sectionId: "pricing-plans",
    sectionTitle: "Pricing Plans",
    cmsKey: "pricing:a:0",
    title: "Reduce friction on Pricing plan CTA",
    reason: "Adding 'No long-term lock-in' or direct trial framing lowers hesitation on high-intent pricing visits.",
    impact: "high",
    category: "cta",
    beforeValue: { text: "Get Started" },
    afterValue: { text: "Start Month-to-Month" },
    metricSnapshot: { benchmarkLift: "+15% checkout starts", placement: "Pricing tier" },
  },
  {
    path: "/why-us",
    sectionId: "why-hero",
    sectionTitle: "Why Us Hero",
    cmsKey: "why:p:0",
    title: "Tighten Why Us value proposition subheadline",
    reason: "Shorter, punchier subheadlines on mobile keep the primary CTA visible without extra scrolling.",
    impact: "medium",
    category: "copy",
    beforeValue: { text: "The only creative service where enterprise teams get the top 1% of global talent, powered by AI, plugged directly into their workflows." },
    afterValue: { text: "Top 1% global creative talent, accelerated by AI and plugged straight into your team's workflow." },
    metricSnapshot: { benchmarkLift: "+9% mobile engagement", placement: "Hero" },
  },
  {
    path: "/our-work",
    sectionId: "work-grid",
    sectionTitle: "Our Work Showcase",
    cmsKey: "work:h1:0",
    title: "Frame Portfolio heading around business outcomes",
    reason: "Outcome-driven portfolio headings encourage deeper case-study exploration.",
    impact: "medium",
    category: "copy",
    beforeValue: { text: "Our Work" },
    afterValue: { text: "Work Built to Convert" },
    metricSnapshot: { benchmarkLift: "+11% project clicks", placement: "Portfolio header" },
  },
  {
    path: "/404",
    sectionId: "not-found-heading",
    sectionTitle: "404 Recovery Stage",
    cmsKey: "404:a:0",
    title: "Guide 404 visitors back to Services or Home",
    reason: "Clear recovery copy on 404 pages retains lost traffic and routes visitors to active funnels.",
    impact: "low",
    category: "navigation",
    beforeValue: { text: "Return to Homepage" },
    afterValue: { text: "Back to Adaptif Home" },
    metricSnapshot: { benchmarkLift: "+14% recovery rate", placement: "404 CTA" },
  },
];

export async function ensureDailyRecommendations(forceNewBatch = false): Promise<UxRecommendation[]> {
  await ensureUxTables();
  const sql = getSql();
  const today = new Date().toISOString().slice(0, 10);

  if (!forceNewBatch) {
    const existingToday = await sql`
      SELECT * FROM ux_recommendations
      WHERE batch_date = ${today}::date
      ORDER BY id DESC
    `;
    if (existingToday.length >= 3) {
      return listRecommendations();
    }
  }

  // Find already suggested/applied/archived keys to avoid repeating
  const recentRows = await sql`
    SELECT path, cms_key, title FROM ux_recommendations
    WHERE created_at >= NOW() - INTERVAL '30 days'
  `;
  const usedSignatures = new Set(
    recentRows.map((r: any) => `${r.path}::${r.cms_key || r.title}`)
  );

  const summary = await getTelemetrySummary(7);
  const candidates: CandidateSeed[] = [];

  // 1. Telemetry-driven candidates from real dead clicks / rage clicks
  for (const spot of summary.topDeadSpots) {
    if (spot.count < 2) continue;
    const sig = `${spot.path}::${spot.cmsKey || spot.elementText}`;
    if (usedSignatures.has(sig)) continue;
    candidates.push({
      path: spot.path,
      sectionId: spot.sectionTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      sectionTitle: spot.sectionTitle,
      cmsKey: spot.cmsKey,
      title: `Fix ${spot.count} dead/rage clicks on "${spot.elementText.slice(0, 36)}"`,
      reason: `Visitors clicked "${spot.elementText}" ${spot.count} times in the last 7 days without a response. Turning it into a clear link or clarifying its copy removes friction.`,
      impact: spot.count >= 5 ? "high" : "medium",
      category: "navigation",
      beforeValue: { text: spot.elementText },
      afterValue: { text: spot.elementText, href: "/services" },
      metricSnapshot: { deadClicks: spot.count, path: spot.path },
    });
  }

  // 2. Fill remaining slots up to 3 with unused playbook items
  for (const seed of CURATED_UX_PLAYBOOK) {
    if (candidates.length >= 3) break;
    const sig = `${seed.path}::${seed.cmsKey || seed.title}`;
    if (usedSignatures.has(sig)) continue;
    candidates.push(seed);
  }

  // 3. If all playbook items were used in the last 30 days, allow fresh cycle
  if (candidates.length < 3) {
    for (const seed of CURATED_UX_PLAYBOOK) {
      if (candidates.length >= 3) break;
      if (!candidates.some((c) => c.title === seed.title)) {
        candidates.push(seed);
      }
    }
  }

  const toInsert = candidates.slice(0, 3);
  for (const rec of toInsert) {
    await sql`
      INSERT INTO ux_recommendations (
        batch_date, path, section_id, section_title, cms_key,
        title, reason, impact, category, before_value, after_value, metric_snapshot, status
      )
      VALUES (
        ${today}::date, ${rec.path}, ${rec.sectionId}, ${rec.sectionTitle}, ${rec.cmsKey},
        ${rec.title}, ${rec.reason}, ${rec.impact}, ${rec.category},
        ${JSON.stringify(rec.beforeValue)}::jsonb,
        ${JSON.stringify(rec.afterValue)}::jsonb,
        ${JSON.stringify(rec.metricSnapshot)}::jsonb,
        'pending'
      )
    `;
  }

  return listRecommendations();
}

export async function listRecommendations(status?: RecommendationStatus): Promise<UxRecommendation[]> {
  await ensureUxTables();
  const sql = getSql();
  const rows = status
    ? await sql`
        SELECT * FROM ux_recommendations
        WHERE status = ${status}
        ORDER BY batch_date DESC, id DESC
        LIMIT 60
      `
    : await sql`
        SELECT * FROM ux_recommendations
        ORDER BY batch_date DESC, id DESC
        LIMIT 60
      `;
  return rows.map(mapRecommendationRow);
}

export async function applyRecommendation(id: number): Promise<UxRecommendation | null> {
  await ensureUxTables();
  const sql = getSql();
  const rows = await sql`SELECT * FROM ux_recommendations WHERE id = ${id} LIMIT 1`;
  if (rows.length === 0) return null;
  const rec = mapRecommendationRow(rows[0]);

  if (rec.cmsKey && rec.afterValue && Object.keys(rec.afterValue).length > 0) {
    const currentOverrides = await getPageContent(rec.path);
    const prevOverride = currentOverrides[rec.cmsKey];
    const snapshotBefore = prevOverride && Object.keys(prevOverride).length > 0
      ? prevOverride
      : rec.beforeValue;

    const updatedOverrides = {
      ...currentOverrides,
      [rec.cmsKey]: rec.afterValue,
    };
    await savePageContent(rec.path, updatedOverrides);

    const updated = await sql`
      UPDATE ux_recommendations
      SET status = 'applied',
          before_value = ${JSON.stringify(snapshotBefore)}::jsonb,
          applied_at = NOW(),
          archived_at = NULL
      WHERE id = ${id}
      RETURNING *
    `;
    return mapRecommendationRow(updated[0]);
  }

  const updated = await sql`
    UPDATE ux_recommendations
    SET status = 'applied', applied_at = NOW(), archived_at = NULL
    WHERE id = ${id}
    RETURNING *
  `;
  return mapRecommendationRow(updated[0]);
}

export async function revertRecommendation(id: number): Promise<UxRecommendation | null> {
  await ensureUxTables();
  const sql = getSql();
  const rows = await sql`SELECT * FROM ux_recommendations WHERE id = ${id} LIMIT 1`;
  if (rows.length === 0) return null;
  const rec = mapRecommendationRow(rows[0]);

  if (rec.cmsKey) {
    const currentOverrides = await getPageContent(rec.path);
    if (rec.beforeValue && Object.keys(rec.beforeValue).length > 0) {
      currentOverrides[rec.cmsKey] = rec.beforeValue;
    } else {
      delete currentOverrides[rec.cmsKey];
    }
    await savePageContent(rec.path, currentOverrides);
  }

  const updated = await sql`
    UPDATE ux_recommendations
    SET status = 'pending', applied_at = NULL
    WHERE id = ${id}
    RETURNING *
  `;
  return mapRecommendationRow(updated[0]);
}

export async function archiveRecommendation(id: number): Promise<UxRecommendation | null> {
  await ensureUxTables();
  const sql = getSql();
  const updated = await sql`
    UPDATE ux_recommendations
    SET status = 'archived', archived_at = NOW()
    WHERE id = ${id}
    RETURNING *
  `;
  if (updated.length === 0) return null;
  return mapRecommendationRow(updated[0]);
}

export async function restoreRecommendation(id: number): Promise<UxRecommendation | null> {
  await ensureUxTables();
  const sql = getSql();
  const updated = await sql`
    UPDATE ux_recommendations
    SET status = 'pending', archived_at = NULL
    WHERE id = ${id}
    RETURNING *
  `;
  if (updated.length === 0) return null;
  return mapRecommendationRow(updated[0]);
}

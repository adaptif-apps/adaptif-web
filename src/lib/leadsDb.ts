import { neon } from "@neondatabase/serverless";
import {
  SAMPLE_LEADS,
  type CompanyItem,
  type LeadEmailStatus,
  type LeadItem,
  type LeadOutreachStatus,
  type LeadSource,
} from "../data/leadsSample";
import {
  DEFAULT_REMOTIVE_CATEGORIES,
  DEFAULT_TARGET_ROLE_KEYWORDS,
} from "./scraper/engineDefaults";

export interface KlaviyoSyncSettings {
  autoSyncEnabled: boolean;
  listId: string;
  triggerStatuses: LeadOutreachStatus[];
  verifiedOnly: boolean;
  minFitScore: number;
}

export interface WhatsAppOutreachConfig {
  senderPhone: string;
  defaultCountryCode: string;
  businessName: string;
  openMode: "wa_web" | "wa_app";
}

export interface PipelineTagItem {
  value: string;
  label: string;
}

export const DEFAULT_PIPELINE_STATUSES: PipelineTagItem[] = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "called", label: "Called" },
  { value: "replied", label: "Replied" },
  { value: "interested", label: "Interested" },
  { value: "bounced", label: "Bounced" },
];

export interface ScrapeEngineConfig {
  blockedNoiseDomains: string[];
  humanDelayMinMs: number;
  humanDelayMaxMs: number;
  safeDelayMinMs: number;
  safeDelayMaxMs: number;
  enableRemotive: boolean;
  enableArbeitnow: boolean;
  remotiveCategory: string;
  remotiveCategories: string[];
  targetRoleKeywords: string[];
  enableSerperDorks: boolean;
  enableHnFallback: boolean;
  crawlPaths: string[];
  crawlTimeoutMs: number;
  enableDnsMxCheck: boolean;
  fitWeightCompany: number;
  fitWeightSignal: number;
  fitWeightReachability: number;
}

export const DEFAULT_BLOCKED_NOISE_DOMAINS: string[] = [
  "wikipedia.org",
  "youtube.com",
  "facebook.com",
  "instagram.com",
  "twitter.com",
  "x.com",
  "medium.com",
  "reddit.com",
  "quora.com",
  "clutch.co",
  "g2.com",
  "capterra.com",
  "glassdoor.com",
  "indeed.com",
  "yelp.com",
  "forbes.com",
  "techcrunch.com",
  "github.com",
  "ycombinator.com",
  "remotive.com",
  "arbeitnow.com",
];

export const DEFAULT_ENGINE_CONFIG: ScrapeEngineConfig = {
  blockedNoiseDomains: DEFAULT_BLOCKED_NOISE_DOMAINS,
  humanDelayMinMs: 800,
  humanDelayMaxMs: 1600,
  safeDelayMinMs: 1800,
  safeDelayMaxMs: 3200,
  enableRemotive: true,
  enableArbeitnow: true,
  remotiveCategory: "design",
  remotiveCategories: [...DEFAULT_REMOTIVE_CATEGORIES],
  targetRoleKeywords: [...DEFAULT_TARGET_ROLE_KEYWORDS],
  enableSerperDorks: true,
  enableHnFallback: true,
  crawlPaths: ["/about", "/team", "/contact"],
  crawlTimeoutMs: 3500,
  enableDnsMxCheck: true,
  fitWeightCompany: 35,
  fitWeightSignal: 40,
  fitWeightReachability: 25,
};

export interface ScrapeSettings {
  frequency: "daily" | "12h" | "manual";
  runHour: number;
  leadsPerRun: number;
  pace: "human" | "safe";
  minFitScore: number;
  includeKeywords: string[];
  excludeKeywords: string[];
  sizes: string[];
  industries: string[];
  roles: string[];
  signals: string[];
  sources: string[];
  pipelineStatuses: PipelineTagItem[];
  klaviyoSync: KlaviyoSyncSettings;
  whatsappConfig: WhatsAppOutreachConfig;
  engineConfig: ScrapeEngineConfig;
}

export const DEFAULT_WHATSAPP_CONFIG: WhatsAppOutreachConfig = {
  senderPhone: "",
  defaultCountryCode: "+1",
  businessName: "Adaptif Studio",
  openMode: "wa_web",
};

export const DEFAULT_KLAVIYO_SYNC_SETTINGS: KlaviyoSyncSettings = {
  autoSyncEnabled: false,
  listId: "",
  triggerStatuses: ["interested"],
  verifiedOnly: true,
  minFitScore: 70,
};

export const DEFAULT_SCRAPE_SETTINGS: ScrapeSettings = {
  frequency: "daily",
  runHour: 8,
  leadsPerRun: 50,
  pace: "human",
  minFitScore: 70,
  includeKeywords: ["design", "brand", "saas"],
  excludeKeywords: ["intern", "agency", "crypto"],
  sizes: ["Small (1–20)", "Medium (21–100)"],
  industries: ["B2B SaaS", "Fintech", "Ecommerce / DTC", "AI & DevTools"],
  roles: ["Founder / CEO", "VP / Head of Marketing", "Head of Growth"],
  signals: ["Hiring Designers / Marketers", "Outdated Landing UX", "Scaling Paid Ads"],
  sources: ["Job Board Signal", "Public Search Index", "Website Crawl + MX"],
  pipelineStatuses: DEFAULT_PIPELINE_STATUSES,
  klaviyoSync: DEFAULT_KLAVIYO_SYNC_SETTINGS,
  whatsappConfig: DEFAULT_WHATSAPP_CONFIG,
  engineConfig: DEFAULT_ENGINE_CONFIG,
};

const SETTINGS_KEY = "adaptif_leads_scrape_settings";

let schemaPromise: Promise<void> | null = null;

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

export async function ensureLeadsSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const sql = getSql();
      await sql`
        CREATE TABLE IF NOT EXISTS adaptif_leads (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT '',
          company TEXT NOT NULL,
          domain TEXT NOT NULL DEFAULT '',
          fit_score INTEGER NOT NULL DEFAULT 50,
          fit_company INTEGER NOT NULL DEFAULT 50,
          fit_signal INTEGER NOT NULL DEFAULT 50,
          fit_reachability INTEGER NOT NULL DEFAULT 50,
          reasons JSONB NOT NULL DEFAULT '[]'::jsonb,
          email TEXT NOT NULL DEFAULT '',
          email_status TEXT NOT NULL DEFAULT 'pending',
          phone TEXT NOT NULL DEFAULT '',
          linkedin_url TEXT NOT NULL DEFAULT '',
          location TEXT NOT NULL DEFAULT '',
          department TEXT NOT NULL DEFAULT '',
          employees INTEGER NOT NULL DEFAULT 10,
          keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
          source TEXT NOT NULL DEFAULT 'CSV Import',
          web_signal_note TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS idx_adaptif_leads_fit_score
        ON adaptif_leads (fit_score DESC, created_at DESC)
      `;
      await sql`
        ALTER TABLE adaptif_leads
        ADD COLUMN IF NOT EXISTS klaviyo_synced_at TIMESTAMPTZ
      `;
      await sql`
        ALTER TABLE adaptif_leads
        ADD COLUMN IF NOT EXISTS clickup_task_id TEXT
      `;
      await sql`
        ALTER TABLE adaptif_leads
        ADD COLUMN IF NOT EXISTS clickup_task_url TEXT
      `;
      await sql`
        ALTER TABLE adaptif_leads
        ADD COLUMN IF NOT EXISTS clickup_list_id TEXT
      `;
      await sql`
        ALTER TABLE adaptif_leads
        ADD COLUMN IF NOT EXISTS clickup_list_name TEXT
      `;
      await sql`
        ALTER TABLE adaptif_leads
        ADD COLUMN IF NOT EXISTS clickup_synced_at TIMESTAMPTZ
      `;
      await sql`
        ALTER TABLE adaptif_leads
        ADD COLUMN IF NOT EXISTS contact_links JSONB NOT NULL DEFAULT '{}'::jsonb
      `;
      await sql`
        ALTER TABLE adaptif_leads
        ADD COLUMN IF NOT EXISTS opened_at TIMESTAMPTZ
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS adaptif_lead_lists (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS adaptif_lead_list_members (
          list_id TEXT NOT NULL,
          lead_id TEXT NOT NULL,
          added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          PRIMARY KEY (list_id, lead_id)
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS adaptif_scrape_runs (
          id TEXT PRIMARY KEY,
          technique TEXT NOT NULL,
          query TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL DEFAULT 'queued',
          leads_found INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS site_settings (
          key TEXT PRIMARY KEY,
          value JSONB NOT NULL DEFAULT '{}'::jsonb,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        ALTER TABLE adaptif_leads
        ADD COLUMN IF NOT EXISTS outreach_status TEXT NOT NULL DEFAULT 'new'
      `;
      await sql`
        ALTER TABLE adaptif_leads
        ADD COLUMN IF NOT EXISTS last_contacted_at TIMESTAMPTZ
      `;
      await sql`
        ALTER TABLE adaptif_leads
        ADD COLUMN IF NOT EXISTS last_scanned_at TIMESTAMPTZ
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS adaptif_outreach_logs (
          id TEXT PRIMARY KEY,
          lead_id TEXT NOT NULL,
          channel TEXT NOT NULL DEFAULT 'email',
          template_id TEXT NOT NULL DEFAULT '',
          subject TEXT NOT NULL DEFAULT '',
          body TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL DEFAULT 'sent',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        ALTER TABLE adaptif_outreach_logs
        ADD COLUMN IF NOT EXISTS author_name TEXT NOT NULL DEFAULT ''
      `;
    })().catch((err) => {
      schemaPromise = null;
      throw err;
    });
  }
  return schemaPromise;
}

function mapRowToLead(row: Record<string, any>): LeadItem {
  const reasons = Array.isArray(row.reasons) ? row.reasons.map(String) : [];
  const keywords = Array.isArray(row.keywords) ? row.keywords.map(String) : [];
  const emailStatus: LeadEmailStatus =
    row.email_status === "verified" || row.email_status === "inferred"
      ? row.email_status
      : "pending";
  const source: LeadSource =
    row.source === "Job Board Signal" || row.source === "Web Scrape"
      ? row.source
      : "CSV Import";
  const rawOutreach = String(row.outreach_status || "new").trim();
  const outreachStatus: LeadOutreachStatus = rawOutreach || "new";

  return {
    id: String(row.id),
    name: String(row.name || ""),
    role: String(row.role || ""),
    company: String(row.company || ""),
    domain: String(row.domain || ""),
    fitScore: Number(row.fit_score ?? 50),
    fitBreakdown: {
      companyFit: Number(row.fit_company ?? 50),
      painSignal: Number(row.fit_signal ?? 50),
      reachability: Number(row.fit_reachability ?? 50),
    },
    reasons,
    email: String(row.email || ""),
    emailStatus,
    outreachStatus,
    lastContactedAt: row.last_contacted_at ? new Date(row.last_contacted_at).toISOString() : null,
    lastScannedAt: row.last_scanned_at ? new Date(row.last_scanned_at).toISOString() : null,
    klaviyoSyncedAt: row.klaviyo_synced_at ? new Date(row.klaviyo_synced_at).toISOString() : null,
    clickupTaskId: row.clickup_task_id ? String(row.clickup_task_id) : null,
    clickupTaskUrl: row.clickup_task_url ? String(row.clickup_task_url) : null,
    clickupListId: row.clickup_list_id ? String(row.clickup_list_id) : null,
    clickupListName: row.clickup_list_name ? String(row.clickup_list_name) : null,
    clickupSyncedAt: row.clickup_synced_at ? new Date(row.clickup_synced_at).toISOString() : null,
    phone: row.phone ? String(row.phone) : undefined,
    linkedinUrl: String(row.linkedin_url || ""),
    contactLinks:
      row.contact_links && typeof row.contact_links === "object"
        ? (row.contact_links as LeadItem["contactLinks"])
        : {},
    location: String(row.location || ""),
    department: String(row.department || ""),
    employees: Number(row.employees ?? 10),
    keywords,
    source,
    webSignalNote: String(row.web_signal_note || ""),
    openedAt: row.opened_at ? new Date(row.opened_at).toISOString() : null,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : undefined,
  };
}

export async function seedSampleLeadsIfEmpty(): Promise<void> {
  await ensureLeadsSchema();
  const sql = getSql();
  const countRows = await sql`SELECT COUNT(*)::int AS total FROM adaptif_leads`;
  const total = Number(countRows[0]?.total ?? 0);
  if (total > 0) return;

  for (const lead of SAMPLE_LEADS) {
    await sql`
      INSERT INTO adaptif_leads (
        id, name, role, company, domain,
        fit_score, fit_company, fit_signal, fit_reachability,
        reasons, email, email_status, phone, linkedin_url,
        location, department, employees, keywords, source, web_signal_note
      )
      VALUES (
        ${lead.id}, ${lead.name}, ${lead.role}, ${lead.company}, ${lead.domain},
        ${lead.fitScore}, ${lead.fitBreakdown.companyFit}, ${lead.fitBreakdown.painSignal}, ${lead.fitBreakdown.reachability},
        ${JSON.stringify(lead.reasons)}::jsonb, ${lead.email}, ${lead.emailStatus}, ${lead.phone || ""}, ${lead.linkedinUrl},
        ${lead.location}, ${lead.department}, ${lead.employees}, ${JSON.stringify(lead.keywords)}::jsonb, ${lead.source}, ${lead.webSignalNote}
      )
      ON CONFLICT (id) DO NOTHING
    `;
  }
}

export async function listLeads(): Promise<LeadItem[]> {
  await seedSampleLeadsIfEmpty();
  const sql = getSql();
  const rows = await sql`
    SELECT *
    FROM adaptif_leads
    ORDER BY fit_score DESC, created_at DESC
  `;
  return rows.map(mapRowToLead);
}

function parseSignalsFromNote(note: string): {
  adPixels: string[];
  techStack: string[];
  uxGaps: string[];
} {
  const adsMatch = note.match(/Active ads:\s*([^.]+)\./i);
  const stackMatch = note.match(/Stack:\s*([^.]+)\./i);
  const gapsMatch = note.match(/UX gaps:\s*([^.]+)\./i);
  const splitList = (m: RegExpMatchArray | null) =>
    m
      ? m[1]
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
  return {
    adPixels: splitList(adsMatch),
    techStack: splitList(stackMatch),
    uxGaps: splitList(gapsMatch),
  };
}

export function deriveCompaniesFromLeads(leads: LeadItem[]): CompanyItem[] {
  const byCompany = new Map<string, { item: CompanyItem; count: number }>();

  for (const lead of leads) {
    const key = (lead.domain || lead.company).trim().toLowerCase();
    if (!key) continue;
    const parsed = parseSignalsFromNote(lead.webSignalNote || "");
    const existing = byCompany.get(key);
    if (existing) {
      existing.count += 1;
      existing.item.decisionMakersCount = existing.count;
      if (lead.fitScore > existing.item.fitScore) {
        existing.item.fitScore = lead.fitScore;
        existing.item.primaryLeadId = lead.id;
      }
      existing.item.reasons = Array.from(new Set([...existing.item.reasons, ...(lead.reasons || [])])).slice(0, 3);
      existing.item.adPixels = Array.from(new Set([...(existing.item.adPixels || []), ...parsed.adPixels]));
      existing.item.techStack = Array.from(new Set([...(existing.item.techStack || []), ...parsed.techStack]));
      existing.item.uxGaps = Array.from(new Set([...(existing.item.uxGaps || []), ...parsed.uxGaps]));
      continue;
    }

    byCompany.set(key, {
      count: 1,
      item: {
        id: `co-${lead.id}`,
        primaryLeadId: lead.id,
        name: lead.company,
        domain: lead.domain,
        industry: lead.keywords.join(" · ") || "B2B",
        fitScore: lead.fitScore,
        reasons: (lead.reasons || []).slice(0, 3),
        adPixels: parsed.adPixels,
        techStack: parsed.techStack,
        uxGaps: parsed.uxGaps,
        location: lead.location,
        employees: lead.employees,
        decisionMakersCount: 1,
        source: lead.source,
      },
    });
  }

  return Array.from(byCompany.values()).map((entry) => entry.item);
}

export interface CsvLeadInput {
  name: string;
  role?: string;
  company: string;
  domain?: string;
  email?: string;
  phone?: string;
  location?: string;
  employees?: number;
  keywords?: string[];
  signalNote?: string;
}

export interface PainSignalMetadata {
  adPixels?: string[];
  techStack?: string[];
  uxGaps?: string[];
  hasPersonalEmail?: boolean;
}

export function computeAdaptifFit(
  input: CsvLeadInput,
  settings?: ScrapeSettings,
  painSignals?: PainSignalMetadata
): {
  fitScore: number;
  companyFit: number;
  painSignal: number;
  reachability: number;
  reasons: string[];
} {
  const roleLower = (input.role || "").toLowerCase();
  const hayLower = `${input.company} ${input.role || ""} ${(input.keywords || []).join(" ")} ${input.signalNote || ""}`.toLowerCase();
  const employees = Number.isFinite(input.employees) && (input.employees || 0) > 0 ? Number(input.employees) : 25;

  let companyFit = 68;
  if (employees >= 10 && employees <= 150) companyFit += 16;
  else if (employees > 150 && employees <= 500) companyFit += 10;
  if (/founder|ceo|vp|head|director|cmo|growth|marketing|brand/.test(roleLower)) {
    companyFit += 8;
  }
  if (settings?.industries?.some((ind) => hayLower.includes(ind.toLowerCase().split(" ")[0]))) {
    companyFit += 6;
  }
  companyFit = Math.min(98, companyFit);

  let painSignal = input.signalNote ? 78 : 68;
  const reasons: string[] = ["CSV Import"];
  if (input.signalNote) {
    reasons.unshift("Custom Signal");
  } else if (employees <= 60) {
    reasons.unshift("Lean Team");
    painSignal += 6;
  }
  if (painSignals?.adPixels && painSignals.adPixels.length > 0) {
    painSignal += painSignals.adPixels.length >= 2 ? 12 : 8;
    reasons.unshift(`${painSignals.adPixels[0]} Active`);
  }
  if (painSignals?.uxGaps && painSignals.uxGaps.length > 0) {
    painSignal += Math.min(10, painSignals.uxGaps.length * 4);
    reasons.unshift("Conversion UX Gap");
  }
  if (settings?.includeKeywords?.some((kw) => kw && hayLower.includes(kw.toLowerCase()))) {
    painSignal += 6;
  }
  painSignal = Math.min(96, painSignal);

  let reachability = 50;
  if (input.email && input.email.includes("@")) reachability += 28;
  if (painSignals?.hasPersonalEmail) reachability += 8;
  if (input.phone) reachability += 14;
  if (input.domain) reachability += 6;
  reachability = Math.min(98, reachability);

  const fitScore = Math.round(companyFit * 0.35 + painSignal * 0.4 + reachability * 0.25);
  return { fitScore, companyFit, painSignal, reachability, reasons: reasons.slice(0, 2) };
}

export async function importLeadsBatch(items: CsvLeadInput[]): Promise<{ inserted: number; skipped: number; insertedIds: string[] }> {
  await ensureLeadsSchema();
  const sql = getSql();
  let inserted = 0;
  let skipped = 0;
  const insertedIds: string[] = [];

  for (const raw of items) {
    const name = (raw.name || "").trim();
    const company = (raw.company || "").trim();
    if (!name || !company) {
      skipped += 1;
      continue;
    }

    const email = (raw.email || "").trim().toLowerCase();
    const domain = (raw.domain || (email.includes("@") ? email.split("@")[1] : "")).trim().toLowerCase();
    const phone = (raw.phone || "").trim();
    const role = (raw.role || "").trim();
    const location = (raw.location || "").trim();
    const employees = Number.isFinite(raw.employees) && (raw.employees || 0) > 0 ? Math.round(Number(raw.employees)) : 20;

    if (email) {
      const dup = await sql`SELECT id FROM adaptif_leads WHERE LOWER(email) = ${email} LIMIT 1`;
      if (dup.length > 0) {
        skipped += 1;
        continue;
      }
    }

    const fit = computeAdaptifFit({ ...raw, domain, email, phone, employees });
    const id = `lead-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const linkedinUrl = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(`${name} ${company}`)}`;
    const emailStatus: LeadEmailStatus = email ? "inferred" : "pending";
    const signalNote =
      (raw.signalNote || "").trim() ||
      `Imported via CSV for ${company}${domain ? ` (${domain})` : ""}. Ready for web signal enrichment.`;

    await sql`
      INSERT INTO adaptif_leads (
        id, name, role, company, domain,
        fit_score, fit_company, fit_signal, fit_reachability,
        reasons, email, email_status, phone, linkedin_url,
        location, department, employees, keywords, source, web_signal_note
      )
      VALUES (
        ${id}, ${name}, ${role}, ${company}, ${domain},
        ${fit.fitScore}, ${fit.companyFit}, ${fit.painSignal}, ${fit.reachability},
        ${JSON.stringify(fit.reasons)}::jsonb, ${email}, ${emailStatus}, ${phone}, ${linkedinUrl},
        ${location}, ${""}, ${employees}, ${JSON.stringify(raw.keywords || [])}::jsonb, ${"CSV Import"}, ${signalNote}
      )
    `;
    inserted += 1;
    insertedIds.push(id);
  }

  return { inserted, skipped, insertedIds };
}


function normalizeKeywords(raw: unknown, fallback: string[]): string[] {
  if (!Array.isArray(raw)) return fallback;
  return Array.from(
    new Set(
      raw
        .map((v) => String(v || "").trim())
        .filter((v) => v.length > 0)
    )
  ).slice(0, 20);
}

function mergePipelineStatuses(raw: unknown): PipelineTagItem[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_PIPELINE_STATUSES;
  const seen = new Set<string>();
  const out: PipelineTagItem[] = [];
  for (const item of raw) {
    const label = String(item?.label || item?.value || "").trim().slice(0, 32);
    const rawVal = String(item?.value || label)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32);
    if (!label || !rawVal || seen.has(rawVal)) continue;
    seen.add(rawVal);
    out.push({ value: rawVal, label });
  }
  return out.length > 0 ? out : DEFAULT_PIPELINE_STATUSES;
}

function mergeKlaviyoSyncSettings(raw: unknown): KlaviyoSyncSettings {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, any>) : {};
  const rawStatuses = Array.isArray(obj.triggerStatuses)
    ? obj.triggerStatuses.map((s) => String(s || "").trim()).filter(Boolean)
    : DEFAULT_KLAVIYO_SYNC_SETTINGS.triggerStatuses;
  const rawMinFit = Number(obj.minFitScore);
  const minFitScore = [0, 65, 70, 75, 80, 85, 90].includes(rawMinFit) ? rawMinFit : 70;

  return {
    autoSyncEnabled: Boolean(obj.autoSyncEnabled ?? false),
    listId: typeof obj.listId === "string" ? obj.listId.trim() : "",
    triggerStatuses: rawStatuses.length > 0 ? rawStatuses : ["interested"],
    verifiedOnly: obj.verifiedOnly === undefined ? true : Boolean(obj.verifiedOnly),
    minFitScore,
  };
}

function mergeWhatsAppConfig(raw: unknown): WhatsAppOutreachConfig {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, any>) : {};
  const senderPhone = typeof obj.senderPhone === "string" ? obj.senderPhone.trim().slice(0, 40) : "";
  const rawCc = typeof obj.defaultCountryCode === "string" ? obj.defaultCountryCode.trim() : "+1";
  const defaultCountryCode = rawCc ? (rawCc.startsWith("+") ? rawCc : `+${rawCc}`).slice(0, 8) : "+1";
  const businessName =
    typeof obj.businessName === "string" && obj.businessName.trim()
      ? obj.businessName.trim().slice(0, 80)
      : DEFAULT_WHATSAPP_CONFIG.businessName;
  const openMode = obj.openMode === "wa_app" ? "wa_app" : "wa_web";
  return { senderPhone, defaultCountryCode, businessName, openMode };
}

function clampNum(raw: unknown, min: number, max: number, fallback: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function mergeEngineConfig(raw: unknown): ScrapeEngineConfig {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, any>) : {};
  const domains = Array.isArray(obj.blockedNoiseDomains)
    ? Array.from(
        new Set(
          obj.blockedNoiseDomains
            .map((d) => String(d || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0])
            .filter((d) => d.includes("."))
        )
      ).slice(0, 100)
    : DEFAULT_ENGINE_CONFIG.blockedNoiseDomains;
  const paths = Array.isArray(obj.crawlPaths)
    ? Array.from(
        new Set(
          obj.crawlPaths
            .map((p) => String(p || "").trim())
            .filter(Boolean)
            .map((p) => (p.startsWith("/") ? p : `/${p}`))
        )
      ).slice(0, 10)
    : DEFAULT_ENGINE_CONFIG.crawlPaths;
  const hMin = clampNum(obj.humanDelayMinMs, 200, 10000, DEFAULT_ENGINE_CONFIG.humanDelayMinMs);
  const hMax = Math.max(hMin, clampNum(obj.humanDelayMaxMs, 200, 15000, DEFAULT_ENGINE_CONFIG.humanDelayMaxMs));
  const sMin = clampNum(obj.safeDelayMinMs, 500, 15000, DEFAULT_ENGINE_CONFIG.safeDelayMinMs);
  const sMax = Math.max(sMin, clampNum(obj.safeDelayMaxMs, 500, 20000, DEFAULT_ENGINE_CONFIG.safeDelayMaxMs));

  return {
    blockedNoiseDomains: domains.length > 0 ? domains : DEFAULT_ENGINE_CONFIG.blockedNoiseDomains,
    humanDelayMinMs: hMin,
    humanDelayMaxMs: hMax,
    safeDelayMinMs: sMin,
    safeDelayMaxMs: sMax,
    enableRemotive: obj.enableRemotive === undefined ? true : Boolean(obj.enableRemotive),
    enableArbeitnow: obj.enableArbeitnow === undefined ? true : Boolean(obj.enableArbeitnow),
    remotiveCategory:
      typeof obj.remotiveCategory === "string" && obj.remotiveCategory.trim()
        ? obj.remotiveCategory.trim().slice(0, 40)
        : DEFAULT_ENGINE_CONFIG.remotiveCategory,
    enableSerperDorks: obj.enableSerperDorks === undefined ? true : Boolean(obj.enableSerperDorks),
    enableHnFallback: obj.enableHnFallback === undefined ? true : Boolean(obj.enableHnFallback),
    crawlPaths: paths.length > 0 ? paths : DEFAULT_ENGINE_CONFIG.crawlPaths,
    crawlTimeoutMs: clampNum(obj.crawlTimeoutMs, 1000, 12000, DEFAULT_ENGINE_CONFIG.crawlTimeoutMs),
    enableDnsMxCheck: obj.enableDnsMxCheck === undefined ? true : Boolean(obj.enableDnsMxCheck),
    fitWeightCompany: clampNum(obj.fitWeightCompany, 0, 100, DEFAULT_ENGINE_CONFIG.fitWeightCompany),
    fitWeightSignal: clampNum(obj.fitWeightSignal, 0, 100, DEFAULT_ENGINE_CONFIG.fitWeightSignal),
    fitWeightReachability: clampNum(obj.fitWeightReachability, 0, 100, DEFAULT_ENGINE_CONFIG.fitWeightReachability),
  };
}

function mergeScrapeSettings(raw: Record<string, any>): ScrapeSettings {
  const rawHour = Number(raw.runHour);
  const runHour = Number.isFinite(rawHour) && rawHour >= 0 && rawHour <= 23 ? Math.round(rawHour) : 8;
  const rawMinFit = Number(raw.minFitScore);
  const minFitScore = [65, 70, 75, 80, 85].includes(rawMinFit) ? rawMinFit : 70;

  return {
    frequency: raw.frequency === "12h" || raw.frequency === "manual" ? raw.frequency : "daily",
    runHour,
    leadsPerRun: [25, 50, 100].includes(Number(raw.leadsPerRun)) ? Number(raw.leadsPerRun) : 50,
    pace: raw.pace === "safe" ? "safe" : "human",
    minFitScore,
    includeKeywords: normalizeKeywords(raw.includeKeywords, DEFAULT_SCRAPE_SETTINGS.includeKeywords),
    excludeKeywords: normalizeKeywords(raw.excludeKeywords, DEFAULT_SCRAPE_SETTINGS.excludeKeywords),
    sizes: Array.isArray(raw.sizes) ? raw.sizes.map(String) : DEFAULT_SCRAPE_SETTINGS.sizes,
    industries: Array.isArray(raw.industries) ? raw.industries.map(String) : DEFAULT_SCRAPE_SETTINGS.industries,
    roles: Array.isArray(raw.roles) ? raw.roles.map(String) : DEFAULT_SCRAPE_SETTINGS.roles,
    signals: Array.isArray(raw.signals) ? raw.signals.map(String) : DEFAULT_SCRAPE_SETTINGS.signals,
    sources: Array.isArray(raw.sources) ? raw.sources.map(String) : DEFAULT_SCRAPE_SETTINGS.sources,
    pipelineStatuses: mergePipelineStatuses(raw.pipelineStatuses),
    klaviyoSync: mergeKlaviyoSyncSettings(raw.klaviyoSync),
    whatsappConfig: mergeWhatsAppConfig(raw.whatsappConfig),
    engineConfig: mergeEngineConfig(raw.engineConfig),
  };
}

export async function getScrapeSettings(): Promise<ScrapeSettings> {
  await ensureLeadsSchema();
  const sql = getSql();
  const rows = await sql`SELECT value FROM site_settings WHERE key = ${SETTINGS_KEY} LIMIT 1`;
  const raw = rows[0]?.value;
  if (!raw || typeof raw !== "object") {
    return DEFAULT_SCRAPE_SETTINGS;
  }
  return mergeScrapeSettings(raw as Record<string, any>);
}

export async function saveScrapeSettings(input: Partial<ScrapeSettings>): Promise<ScrapeSettings> {
  await ensureLeadsSchema();
  const sql = getSql();
  const existing = await getScrapeSettings();
  const merged = mergeScrapeSettings({
    ...existing,
    ...((input || {}) as Record<string, any>),
    engineConfig:
      input && "engineConfig" in input && input.engineConfig
        ? input.engineConfig
        : existing.engineConfig,
  });

  await sql`
    INSERT INTO site_settings (key, value, updated_at)
    VALUES (${SETTINGS_KEY}, ${JSON.stringify(merged)}::jsonb, NOW())
    ON CONFLICT (key) DO UPDATE SET
      value = EXCLUDED.value,
      updated_at = NOW()
  `;
  return merged;
}

export interface ScrapeRunSummary {
  id: string;
  technique: string;
  query: string;
  status: string;
  leadsFound: number;
  createdAt: string;
}

export async function listRecentScrapeRuns(limit = 5): Promise<ScrapeRunSummary[]> {
  await ensureLeadsSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT id, technique, query, status, leads_found, created_at
    FROM adaptif_scrape_runs
    ORDER BY created_at DESC
    LIMIT ${limit}
  `;
  return rows.map((r: Record<string, any>) => ({
    id: String(r.id),
    technique: String(r.technique || "jobs"),
    query: String(r.query || ""),
    status: String(r.status || "completed"),
    leadsFound: Number(r.leads_found ?? 0),
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
  }));
}

export async function createScrapeRun(technique: string, query: string): Promise<{ id: string }> {
  await ensureLeadsSchema();
  const sql = getSql();
  const id = `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  await sql`
    INSERT INTO adaptif_scrape_runs (id, technique, query, status, leads_found)
    VALUES (${id}, ${technique}, ${query}, ${"running"}, ${0})
  `;
  return { id };
}

export async function completeScrapeRun(id: string, leadsFound: number, status = "completed"): Promise<void> {
  await ensureLeadsSchema();
  const sql = getSql();
  await sql`
    UPDATE adaptif_scrape_runs
    SET status = ${status}, leads_found = ${leadsFound}
    WHERE id = ${id}
  `;
}

export async function markLeadsOpened(
  target: string[] | "all"
): Promise<{ updated: number; openedAt: string }> {
  await ensureLeadsSchema();
  const sql = getSql();
  const openedAt = new Date().toISOString();
  if (target === "all") {
    const rows = await sql`
      UPDATE adaptif_leads
      SET opened_at = NOW()
      WHERE opened_at IS NULL
      RETURNING id
    `;
    return { updated: rows.length, openedAt };
  }
  const cleanIds = Array.from(
    new Set(target.map((id) => String(id || "").trim()).filter(Boolean))
  );
  if (!cleanIds.length) return { updated: 0, openedAt };
  const rows = await sql`
    UPDATE adaptif_leads
    SET opened_at = NOW()
    WHERE id = ANY(${cleanIds}::text[]) AND opened_at IS NULL
    RETURNING id
  `;
  return { updated: rows.length, openedAt };
}

export interface ScrapedLeadRecord {
  name: string;
  role: string;
  company: string;
  domain: string;
  fitScore: number;
  fitCompany: number;
  fitSignal: number;
  fitReachability: number;
  reasons: string[];
  email: string;
  emailStatus: LeadEmailStatus;
  phone: string;
  linkedinUrl: string;
  location: string;
  department: string;
  employees: number;
  keywords: string[];
  source: LeadSource;
  webSignalNote: string;
}

export async function saveScrapedLeads(
  items: ScrapedLeadRecord[]
): Promise<{ inserted: number; skipped: number; insertedIds: string[] }> {
  await ensureLeadsSchema();
  const sql = getSql();
  let inserted = 0;
  let skipped = 0;
  const insertedIds: string[] = [];

  for (const item of items) {
    const cleanDomain = item.domain.trim().toLowerCase();
    const cleanEmail = item.email.trim().toLowerCase();
    const dup = cleanEmail
      ? await sql`SELECT id FROM adaptif_leads WHERE LOWER(email) = ${cleanEmail} LIMIT 1`
      : await sql`SELECT id FROM adaptif_leads WHERE LOWER(domain) = ${cleanDomain} AND LOWER(name) = ${item.name.toLowerCase()} LIMIT 1`;

    if (dup.length > 0) {
      skipped += 1;
      continue;
    }

    const id = `lead-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    await sql`
      INSERT INTO adaptif_leads (
        id, name, role, company, domain,
        fit_score, fit_company, fit_signal, fit_reachability,
        reasons, email, email_status, phone, linkedin_url,
        location, department, employees, keywords, source, web_signal_note
      )
      VALUES (
        ${id}, ${item.name}, ${item.role}, ${item.company}, ${cleanDomain},
        ${item.fitScore}, ${item.fitCompany}, ${item.fitSignal}, ${item.fitReachability},
        ${JSON.stringify(item.reasons)}::jsonb, ${cleanEmail}, ${item.emailStatus}, ${item.phone}, ${item.linkedinUrl},
        ${item.location}, ${item.department}, ${item.employees}, ${JSON.stringify(item.keywords)}::jsonb, ${item.source}, ${item.webSignalNote}
      )
    `;
    inserted += 1;
    insertedIds.push(id);
  }

  return { inserted, skipped, insertedIds };
}

export interface OutreachTemplate {
  id: string;
  name: string;
  channel: "email" | "whatsapp";
  subject: string;
  body: string;
}

export const DEFAULT_OUTREACH_TEMPLATES: OutreachTemplate[] = [
  {
    id: "tpl-signal-design",
    name: "Signal-First Design & Conversion",
    channel: "email",
    subject: "Quick idea for {{company}} ({{signal}})",
    body: `Hi {{first_name}},

{{signal_hook}}

At Adaptif, we embed directly with teams like {{company}} as a senior design & conversion partner, shipping high-impact landing pages, product visuals, and brand systems in days without full-time hiring overhead.

Worth sending over 2 quick visual ideas we spotted on {{domain}}?`,
  },
  {
    id: "tpl-exec-direct",
    name: "Direct Founder / Exec Note",
    channel: "email",
    subject: "{{company}}: quick question on {{signal}}",
    body: `Hi {{first_name}},

Saw {{company}} is navigating {{signal}} right now. {{signal_hook}}

We help {{role}}s turn brand and landing UX into measurable pipeline fast, without agency bloat. Open to a 10-minute look at what we'd prioritize first?`,
  },
  {
    id: "tpl-wa-signal",
    name: "WhatsApp Signal Ping",
    channel: "whatsapp",
    subject: "",
    body: `Hi {{first_name}}, I checked out {{company}} ({{domain}}). {{signal_hook}} At Adaptif we help teams ship senior design & UX fast without full-time overhead. Open to a quick 10-min chat?`,
  },
];

const TEMPLATES_KEY = "adaptif_leads_outreach_templates";

export async function getOutreachTemplates(): Promise<OutreachTemplate[]> {
  await ensureLeadsSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT value FROM site_settings WHERE key = ${TEMPLATES_KEY} LIMIT 1
  `;
  const val = rows[0]?.value;
  if (Array.isArray(val) && val.length > 0) {
    return val.map((item: any, idx: number) => ({
      id: String(item?.id || `tpl-${idx}`),
      name: String(item?.name || "Custom Template"),
      channel: item?.channel === "whatsapp" ? "whatsapp" : "email",
      subject: String(item?.subject || ""),
      body: String(item?.body || ""),
    }));
  }
  return DEFAULT_OUTREACH_TEMPLATES;
}

export async function saveOutreachTemplates(templates: OutreachTemplate[]): Promise<OutreachTemplate[]> {
  await ensureLeadsSchema();
  const sql = getSql();
  const clean: OutreachTemplate[] = templates.slice(0, 12).map((t, idx) => ({
    id: String(t.id || `tpl-${Date.now().toString(36)}-${idx}`),
    name: String(t.name || "Untitled Template").trim() || "Untitled Template",
    channel: t.channel === "whatsapp" ? "whatsapp" : "email",
    subject: String(t.subject || "").trim(),
    body: String(t.body || "").trim(),
  }));

  await sql`
    INSERT INTO site_settings (key, value, updated_at)
    VALUES (${TEMPLATES_KEY}, ${JSON.stringify(clean)}::jsonb, NOW())
    ON CONFLICT (key)
    DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
  `;
  return clean;
}

export interface OutreachSignature {
  name: string;
  website: string;
  role: string;
  instagramUrl: string;
  facebookUrl: string;
  xUrl: string;
  behanceUrl: string;
}

export const DEFAULT_OUTREACH_SIGNATURE: OutreachSignature = {
  name: "Valentina Lugo",
  website: "adaptif-lab.com",
  role: "CEO",
  instagramUrl: "https://www.instagram.com/adaptif.lab/",
  facebookUrl: "https://www.facebook.com/adaptif.lab/",
  xUrl: "https://x.com/adaptif_lab",
  behanceUrl: "https://www.behance.net/adaptif-lab",
};

const SIGNATURE_KEY = "adaptif_leads_outreach_signature";

export async function getOutreachSignature(): Promise<OutreachSignature> {
  await ensureLeadsSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT value FROM site_settings WHERE key = ${SIGNATURE_KEY} LIMIT 1
  `;
  const val = rows[0]?.value as Partial<OutreachSignature> | undefined;
  if (val && typeof val === "object") {
    return {
      name: String(val.name || DEFAULT_OUTREACH_SIGNATURE.name).trim() || DEFAULT_OUTREACH_SIGNATURE.name,
      website: String(val.website || DEFAULT_OUTREACH_SIGNATURE.website).trim() || DEFAULT_OUTREACH_SIGNATURE.website,
      role: String(val.role || DEFAULT_OUTREACH_SIGNATURE.role).trim() || DEFAULT_OUTREACH_SIGNATURE.role,
      instagramUrl: String(val.instagramUrl ?? DEFAULT_OUTREACH_SIGNATURE.instagramUrl).trim(),
      facebookUrl: String(val.facebookUrl ?? DEFAULT_OUTREACH_SIGNATURE.facebookUrl).trim(),
      xUrl: String(val.xUrl ?? DEFAULT_OUTREACH_SIGNATURE.xUrl).trim(),
      behanceUrl: String(val.behanceUrl ?? DEFAULT_OUTREACH_SIGNATURE.behanceUrl).trim(),
    };
  }
  return { ...DEFAULT_OUTREACH_SIGNATURE };
}

export async function saveOutreachSignature(sig: Partial<OutreachSignature>): Promise<OutreachSignature> {
  await ensureLeadsSchema();
  const sql = getSql();
  const current = await getOutreachSignature();
  const clean: OutreachSignature = {
    name: String(sig.name ?? current.name).trim() || DEFAULT_OUTREACH_SIGNATURE.name,
    website: String(sig.website ?? current.website).trim() || DEFAULT_OUTREACH_SIGNATURE.website,
    role: String(sig.role ?? current.role).trim() || DEFAULT_OUTREACH_SIGNATURE.role,
    instagramUrl: String(sig.instagramUrl ?? current.instagramUrl).trim(),
    facebookUrl: String(sig.facebookUrl ?? current.facebookUrl).trim(),
    xUrl: String(sig.xUrl ?? current.xUrl).trim(),
    behanceUrl: String(sig.behanceUrl ?? current.behanceUrl).trim(),
  };

  await sql`
    INSERT INTO site_settings (key, value, updated_at)
    VALUES (${SIGNATURE_KEY}, ${JSON.stringify(clean)}::jsonb, NOW())
    ON CONFLICT (key)
    DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
  `;
  return clean;
}

export interface OutreachMailbox {
  id: string;
  displayName: string;
  email: string;
  provider: "gmail" | "resend";
  appPassword?: string;
  resendApiKey?: string;
  createdAt: string;
}

export interface OutreachMailboxPublic {
  id: string;
  displayName: string;
  email: string;
  provider: "gmail" | "resend";
  createdAt: string;
}

const MAILBOXES_KEY = "adaptif_leads_outreach_mailboxes";

function toPublicMailbox(m: OutreachMailbox): OutreachMailboxPublic {
  return {
    id: m.id,
    displayName: m.displayName,
    email: m.email,
    provider: m.provider,
    createdAt: m.createdAt,
  };
}

export async function getOutreachMailboxesWithSecrets(): Promise<OutreachMailbox[]> {
  await ensureLeadsSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT value FROM site_settings WHERE key = ${MAILBOXES_KEY} LIMIT 1
  `;
  const val = rows[0]?.value;
  if (Array.isArray(val) && val.length > 0) {
    return val.map((m: any, idx: number) => ({
      id: String(m?.id || `mb-${idx}`),
      displayName: String(m?.displayName || "Valentina Lugo").trim() || "Valentina Lugo",
      email: String(m?.email || "").trim(),
      provider: m?.provider === "resend" ? "resend" : "gmail",
      appPassword: m?.appPassword ? String(m.appPassword) : undefined,
      resendApiKey: m?.resendApiKey ? String(m.resendApiKey) : undefined,
      createdAt: String(m?.createdAt || new Date().toISOString()),
    }));
  }

  // Auto-seed from env if configured so existing setups work immediately
  const envGmailUser = String(process.env.GMAIL_USER || import.meta.env.GMAIL_USER || "").trim();
  const envGmailPass = String(process.env.GMAIL_APP_PASSWORD || import.meta.env.GMAIL_APP_PASSWORD || "").trim();
  const envResendKey = String(process.env.RESEND_API_KEY || import.meta.env.RESEND_API_KEY || "").trim();
  const seeded: OutreachMailbox[] = [];
  if (envGmailUser && envGmailPass) {
    seeded.push({
      id: "mb-env-gmail",
      displayName: "Valentina Lugo",
      email: envGmailUser,
      provider: "gmail",
      appPassword: envGmailPass,
      createdAt: new Date().toISOString(),
    });
  }
  if (envResendKey) {
    seeded.push({
      id: "mb-env-resend",
      displayName: "Valentina Lugo",
      email: "hello@adaptif-lab.com",
      provider: "resend",
      resendApiKey: envResendKey,
      createdAt: new Date().toISOString(),
    });
  }
  return seeded;
}

export async function getOutreachMailboxes(): Promise<OutreachMailboxPublic[]> {
  const list = await getOutreachMailboxesWithSecrets();
  return list.map(toPublicMailbox);
}

export async function saveOutreachMailbox(input: {
  displayName: string;
  email: string;
  provider: "gmail" | "resend";
  appPassword?: string;
  resendApiKey?: string;
}): Promise<OutreachMailboxPublic[]> {
  await ensureLeadsSchema();
  const sql = getSql();
  const existing = await getOutreachMailboxesWithSecrets();
  const email = String(input.email || "").trim().toLowerCase();
  const displayName = String(input.displayName || "").trim() || "Valentina Lugo";
  const provider = input.provider === "resend" ? "resend" : "gmail";

  const withoutDup = existing.filter((m) => m.email.toLowerCase() !== email);
  const nextItem: OutreachMailbox = {
    id: `mb-${Date.now().toString(36)}`,
    displayName,
    email,
    provider,
    appPassword: provider === "gmail" ? String(input.appPassword || "").replace(/\s+/g, "") : undefined,
    resendApiKey: provider === "resend" ? String(input.resendApiKey || "").trim() : undefined,
    createdAt: new Date().toISOString(),
  };

  const updated = [nextItem, ...withoutDup].slice(0, 20);
  await sql`
    INSERT INTO site_settings (key, value, updated_at)
    VALUES (${MAILBOXES_KEY}, ${JSON.stringify(updated)}::jsonb, NOW())
    ON CONFLICT (key)
    DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
  `;
  return updated.map(toPublicMailbox);
}

export async function updateOutreachMailboxName(id: string, displayName: string): Promise<OutreachMailboxPublic[]> {
  await ensureLeadsSchema();
  const sql = getSql();
  const existing = await getOutreachMailboxesWithSecrets();
  const cleanName = String(displayName || "").trim();
  if (!cleanName) return existing.map(toPublicMailbox);

  const updated = existing.map((m) => (m.id === id ? { ...m, displayName: cleanName } : m));
  await sql`
    INSERT INTO site_settings (key, value, updated_at)
    VALUES (${MAILBOXES_KEY}, ${JSON.stringify(updated)}::jsonb, NOW())
    ON CONFLICT (key)
    DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
  `;
  return updated.map(toPublicMailbox);
}

export async function deleteOutreachMailbox(id: string): Promise<OutreachMailboxPublic[]> {
  await ensureLeadsSchema();
  const sql = getSql();
  const existing = await getOutreachMailboxesWithSecrets();
  const updated = existing.filter((m) => m.id !== id);
  await sql`
    INSERT INTO site_settings (key, value, updated_at)
    VALUES (${MAILBOXES_KEY}, ${JSON.stringify(updated)}::jsonb, NOW())
    ON CONFLICT (key)
    DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
  `;
  return updated.map(toPublicMailbox);
}

export interface OutreachStats {
  sent: number;
  delivered: number;
  opened: number;
  replied: number;
  interested: number;
  bounced: number;
}

export async function getOutreachStats(options?: {
  year?: number;
  month?: number;
}): Promise<OutreachStats> {
  await ensureLeadsSchema();
  const sql = getSql();
  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth() + 1;
  const year =
    options?.year && Number.isInteger(options.year) && options.year >= 2020 && options.year <= 2100
      ? options.year
      : currentYear;
  const month =
    options?.month && Number.isInteger(options.month) && options.month >= 1 && options.month <= 12
      ? options.month
      : currentMonth;
  const isCurrentMonth = year === currentYear && month === currentMonth;
  const startIso = new Date(Date.UTC(year, month - 1, 1)).toISOString();
  const endIso = new Date(Date.UTC(year, month, 1)).toISOString();

  const logRows = await sql`
    SELECT
      COUNT(*) FILTER (WHERE channel = 'email')::int AS email_sent,
      COUNT(*) FILTER (WHERE channel = 'email' AND status != 'bounced')::int AS email_delivered
    FROM adaptif_outreach_logs
    WHERE created_at >= ${startIso}::timestamptz AND created_at < ${endIso}::timestamptz
  `;
  const leadRows = isCurrentMonth
    ? await sql`
        SELECT
          COUNT(*) FILTER (WHERE outreach_status IN ('contacted', 'called', 'replied', 'interested'))::int AS contacted_total,
          COUNT(*) FILTER (WHERE outreach_status IN ('replied', 'interested'))::int AS replied_total,
          COUNT(*) FILTER (WHERE outreach_status = 'interested')::int AS interested_total,
          COUNT(*) FILTER (WHERE outreach_status = 'bounced')::int AS bounced_total
        FROM adaptif_leads
      `
    : await sql`
        SELECT
          COUNT(*) FILTER (WHERE outreach_status IN ('contacted', 'called', 'replied', 'interested'))::int AS contacted_total,
          COUNT(*) FILTER (WHERE outreach_status IN ('replied', 'interested'))::int AS replied_total,
          COUNT(*) FILTER (WHERE outreach_status = 'interested')::int AS interested_total,
          COUNT(*) FILTER (WHERE outreach_status = 'bounced')::int AS bounced_total
        FROM adaptif_leads
        WHERE updated_at >= ${startIso}::timestamptz AND updated_at < ${endIso}::timestamptz
      `;

  const sent = Math.max(
    Number(logRows[0]?.email_sent ?? 0),
    Number(leadRows[0]?.contacted_total ?? 0) + Number(leadRows[0]?.bounced_total ?? 0)
  );
  const bounced = Number(leadRows[0]?.bounced_total ?? 0);
  const delivered = Math.max(0, sent - bounced);
  const replied = Number(leadRows[0]?.replied_total ?? 0);
  const interested = Number(leadRows[0]?.interested_total ?? 0);
  const opened = Math.max(replied, Math.min(delivered, Number(logRows[0]?.email_delivered ?? 0)));

  return { sent, delivered, opened, replied, interested, bounced };
}

export async function recordOutreachEvent(params: {
  leadId: string;
  channel: "email" | "whatsapp" | "sms";
  templateId?: string;
  subject?: string;
  body: string;
  status?: LeadOutreachStatus;
  authorName?: string;
}): Promise<{ outreachStatus: LeadOutreachStatus; stats: OutreachStats }> {
  await ensureLeadsSchema();
  const sql = getSql();
  const nextStatus: LeadOutreachStatus = params.status || "contacted";
  const authorName = String(params.authorName || "").trim();
  const logId = `out-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  await sql`
    INSERT INTO adaptif_outreach_logs (id, lead_id, channel, template_id, subject, body, status, author_name)
    VALUES (
      ${logId},
      ${params.leadId},
      ${params.channel},
      ${params.templateId || ""},
      ${params.subject || ""},
      ${params.body || ""},
      ${nextStatus === "bounced" ? "bounced" : "sent"},
      ${authorName}
    )
  `;

  await sql`
    UPDATE adaptif_leads
    SET outreach_status = ${nextStatus}, last_contacted_at = NOW(), updated_at = NOW()
    WHERE id = ${params.leadId}
  `;

  const stats = await getOutreachStats();
  return { outreachStatus: nextStatus, stats };
}

export async function recordLeadNoteEvent(params: {
  leadId: string;
  noteType?: "note" | "call";
  body: string;
  authorName?: string;
}): Promise<LeadOutreachLog> {
  await ensureLeadsSchema();
  const sql = getSql();
  const channel = params.noteType === "call" ? "call" : "note";
  const subject = channel === "call" ? "Call Log" : "Internal Note";
  const authorName = String(params.authorName || "").trim();
  const logId = `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  const rows = await sql`
    INSERT INTO adaptif_outreach_logs (id, lead_id, channel, template_id, subject, body, status, author_name)
    VALUES (
      ${logId},
      ${params.leadId},
      ${channel},
      '',
      ${subject},
      ${params.body.trim()},
      'logged',
      ${authorName}
    )
    RETURNING id, lead_id, channel, subject, body, status, author_name, created_at
  `;

  const row = rows[0];
  return {
    id: String(row.id),
    leadId: String(row.lead_id),
    channel: String(row.channel),
    subject: String(row.subject || ""),
    body: String(row.body || ""),
    status: String(row.status || "logged"),
    authorName: String(row.author_name || ""),
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export async function updateLeadNoteEvent(params: {
  leadId: string;
  logId: string;
  body: string;
}): Promise<LeadOutreachLog | null> {
  await ensureLeadsSchema();
  const sql = getSql();
  const rows = await sql`
    UPDATE adaptif_outreach_logs
    SET body = ${params.body.trim()}
    WHERE id = ${params.logId}
      AND lead_id = ${params.leadId}
      AND channel IN ('note', 'call')
    RETURNING id, lead_id, channel, subject, body, status, created_at
  `;
  const row = rows[0];
  if (!row) return null;
  return {
    id: String(row.id),
    leadId: String(row.lead_id),
    channel: String(row.channel),
    subject: String(row.subject || ""),
    body: String(row.body || ""),
    status: String(row.status || "logged"),
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export async function deleteLeadNoteEvent(params: {
  leadId: string;
  logId: string;
}): Promise<boolean> {
  await ensureLeadsSchema();
  const sql = getSql();
  const rows = await sql`
    DELETE FROM adaptif_outreach_logs
    WHERE id = ${params.logId}
      AND lead_id = ${params.leadId}
      AND channel IN ('note', 'call')
    RETURNING id
  `;
  return rows.length > 0;
}

export interface LeadOutreachLog {
  id: string;
  leadId: string;
  channel: string;
  subject: string;
  body: string;
  status: string;
  authorName?: string;
  createdAt: string;
}

export async function listLeadOutreachLogs(leadId: string, limit = 25): Promise<LeadOutreachLog[]> {
  await ensureLeadsSchema();
  const sql = getSql();
  const safeLimit = Math.max(1, Math.min(50, limit));
  const rows = await sql`
    SELECT id, lead_id, channel, subject, body, status, author_name, created_at
    FROM adaptif_outreach_logs
    WHERE lead_id = ${leadId}
    ORDER BY created_at DESC
    LIMIT ${safeLimit}
  `;
  return rows.map((r) => ({
    id: String(r.id),
    leadId: String(r.lead_id),
    channel: String(r.channel || "email"),
    subject: String(r.subject || ""),
    body: String(r.body || ""),
    status: String(r.status || ""),
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
  }));
}

export async function updateLeadOutreachStatus(
  leadId: string,
  status: LeadOutreachStatus
): Promise<{ outreachStatus: LeadOutreachStatus; stats: OutreachStats }> {
  await ensureLeadsSchema();
  const sql = getSql();
  await sql`
    UPDATE adaptif_leads
    SET outreach_status = ${status}, updated_at = NOW()
    WHERE id = ${leadId}
  `;
  const logId = `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  await sql`
    INSERT INTO adaptif_outreach_logs (id, lead_id, channel, template_id, subject, body, status)
    VALUES (${logId}, ${leadId}, ${"status"}, ${""}, ${"Pipeline status updated"}, ${status}, ${status})
  `;
  const stats = await getOutreachStats();
  return { outreachStatus: status, stats };
}

export async function markLeadKlaviyoSynced(leadId: string): Promise<string> {
  await ensureLeadsSchema();
  const sql = getSql();
  const rows = await sql`
    UPDATE adaptif_leads
    SET klaviyo_synced_at = NOW(), updated_at = NOW()
    WHERE id = ${leadId}
    RETURNING klaviyo_synced_at
  `;
  return rows[0]?.klaviyo_synced_at
    ? new Date(rows[0].klaviyo_synced_at).toISOString()
    : new Date().toISOString();
}

export async function markLeadClickUpSynced(
  leadId: string,
  meta: { taskId: string; taskUrl: string; listId: string; listName: string }
): Promise<string> {
  await ensureLeadsSchema();
  const sql = getSql();
  const rows = await sql`
    UPDATE adaptif_leads
    SET
      clickup_task_id = ${meta.taskId},
      clickup_task_url = ${meta.taskUrl},
      clickup_list_id = ${meta.listId},
      clickup_list_name = ${meta.listName},
      clickup_synced_at = NOW(),
      updated_at = NOW()
    WHERE id = ${leadId}
    RETURNING clickup_synced_at
  `;
  return rows[0]?.clickup_synced_at
    ? new Date(rows[0].clickup_synced_at).toISOString()
    : new Date().toISOString();
}

export async function getClickUpLinkedLeads(): Promise<LeadItem[]> {
  await ensureLeadsSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT * FROM adaptif_leads
    WHERE clickup_task_id IS NOT NULL AND clickup_task_id <> ''
  `;
  return rows.map(mapRowToLead);
}

export async function getLeadByClickUpTaskId(taskId: string): Promise<LeadItem | null> {
  await ensureLeadsSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT * FROM adaptif_leads
    WHERE clickup_task_id = ${taskId}
    LIMIT 1
  `;
  return rows[0] ? mapRowToLead(rows[0]) : null;
}

export async function replaceAllLeadsFromClickUp(
  leads: Array<{
    id: string;
    name: string;
    role: string;
    company: string;
    domain: string;
    fitScore: number;
    fitCompany: number;
    fitSignal: number;
    fitReachability: number;
    reasons: string[];
    email: string;
    emailStatus: LeadEmailStatus;
    outreachStatus: string;
    phone?: string;
    linkedinUrl: string;
    contactLinks?: LeadItem["contactLinks"];
    location: string;
    department: string;
    employees: number;
    keywords: string[];
    webSignalNote: string;
    clickupTaskId: string;
    clickupTaskUrl: string;
    clickupListId: string;
    clickupListName: string;
  }>
): Promise<LeadItem[]> {
  await ensureLeadsSchema();
  const sql = getSql();
  await sql`DELETE FROM adaptif_outreach_logs`;
  await sql`DELETE FROM adaptif_leads`;

  const inserted: LeadItem[] = [];
  for (const item of leads) {
    const rows = await sql`
      INSERT INTO adaptif_leads (
        id, name, role, company, domain, fit_score, fit_company, fit_signal, fit_reachability,
        reasons, email, email_status, outreach_status, phone, linkedin_url, contact_links,
        location, department, employees, keywords, source, web_signal_note,
        clickup_task_id, clickup_task_url, clickup_list_id, clickup_list_name, clickup_synced_at,
        created_at, updated_at
      )
      VALUES (
        ${item.id}, ${item.name}, ${item.role}, ${item.company}, ${item.domain},
        ${item.fitScore}, ${item.fitCompany}, ${item.fitSignal}, ${item.fitReachability},
        ${JSON.stringify(item.reasons)}::jsonb, ${item.email}, ${item.emailStatus},
        ${item.outreachStatus}, ${item.phone || ""}, ${item.linkedinUrl},
        ${JSON.stringify(item.contactLinks || {})}::jsonb,
        ${item.location}, ${item.department}, ${item.employees},
        ${JSON.stringify(item.keywords)}::jsonb, ${"ClickUp Import"}, ${item.webSignalNote},
        ${item.clickupTaskId}, ${item.clickupTaskUrl}, ${item.clickupListId}, ${item.clickupListName}, NOW(),
        NOW(), NOW()
      )
      RETURNING *
    `;
    if (rows[0]) inserted.push(mapRowToLead(rows[0]));
  }
  return inserted;
}

export async function updateLeadContactLinks(
  leadId: string,
  contactLinks: LeadItem["contactLinks"]
): Promise<void> {
  await ensureLeadsSchema();
  const sql = getSql();
  await sql`
    UPDATE adaptif_leads
    SET contact_links = ${JSON.stringify(contactLinks || {})}::jsonb, updated_at = NOW()
    WHERE id = ${leadId}
  `;
}

export async function deleteLeadsByIds(leadIds: string[]): Promise<number> {
  if (!leadIds.length) return 0;
  await ensureLeadsSchema();
  const sql = getSql();
  let deleted = 0;
  for (const id of leadIds) {
    await sql`DELETE FROM adaptif_lead_list_members WHERE lead_id = ${id}`;
    await sql`DELETE FROM adaptif_outreach_logs WHERE lead_id = ${id}`;
    const rows = await sql`DELETE FROM adaptif_leads WHERE id = ${id} RETURNING id`;
    if (rows.length > 0) deleted += 1;
  }
  return deleted;
}

export async function updateLeadConfirmedInfo(
  leadId: string,
  patch: {
    name?: string;
    role?: string;
    company?: string;
    domain?: string;
    email?: string;
    emailStatus?: LeadEmailStatus;
    phone?: string;
    location?: string;
    department?: string;
    employees?: number;
    linkedinUrl?: string;
    webSignalNote?: string;
    contactLinks?: LeadItem["contactLinks"];
  }
): Promise<LeadItem | null> {
  await ensureLeadsSchema();
  const existing = await getLeadById(leadId);
  if (!existing) return null;

  const nextName = typeof patch.name === "string" && patch.name.trim() ? patch.name.trim() : existing.name;
  const nextRole = typeof patch.role === "string" ? patch.role.trim() : existing.role;
  const nextCompany = typeof patch.company === "string" && patch.company.trim() ? patch.company.trim() : existing.company;
  const nextDomain = typeof patch.domain === "string"
    ? patch.domain.trim().replace(/^https?:\/\/(www\.)?/i, "").split("/")[0].toLowerCase()
    : existing.domain;
  const nextEmail = typeof patch.email === "string" ? patch.email.trim().toLowerCase() : existing.email;
  const nextEmailStatus: LeadEmailStatus =
    patch.emailStatus === "verified" || patch.emailStatus === "inferred" || patch.emailStatus === "pending"
      ? patch.emailStatus
      : existing.emailStatus;
  const nextPhone = typeof patch.phone === "string" ? patch.phone.trim() : (existing.phone || "");
  const nextLocation = typeof patch.location === "string" ? patch.location.trim() : existing.location;
  const nextDepartment = typeof patch.department === "string" ? patch.department.trim() : existing.department;
  const nextEmployees = Number.isFinite(Number(patch.employees)) && Number(patch.employees) > 0
    ? Math.round(Number(patch.employees))
    : existing.employees;
  const nextLinkedin = typeof patch.linkedinUrl === "string" ? patch.linkedinUrl.trim() : existing.linkedinUrl;
  const nextNotes = typeof patch.webSignalNote === "string" ? patch.webSignalNote.trim() : existing.webSignalNote;
  const nextLinks = patch.contactLinks && typeof patch.contactLinks === "object"
    ? { ...(existing.contactLinks || {}), ...patch.contactLinks }
    : (existing.contactLinks || {});

  const sql = getSql();
  const rows = await sql`
    UPDATE adaptif_leads
    SET
      name = ${nextName},
      role = ${nextRole},
      company = ${nextCompany},
      domain = ${nextDomain},
      email = ${nextEmail},
      email_status = ${nextEmailStatus},
      phone = ${nextPhone},
      location = ${nextLocation},
      department = ${nextDepartment},
      employees = ${nextEmployees},
      linkedin_url = ${nextLinkedin},
      web_signal_note = ${nextNotes},
      contact_links = ${JSON.stringify(nextLinks)}::jsonb,
      updated_at = NOW()
    WHERE id = ${leadId}
    RETURNING *
  `;
  return rows[0] ? mapRowToLead(rows[0]) : null;
}

export interface LeadListItem {
  id: string;
  name: string;
  description: string;
  leadIds: string[];
  createdAt: string;
}

export async function listLeadLists(): Promise<LeadListItem[]> {
  await ensureLeadsSchema();
  const sql = getSql();
  const [listRows, memberRows] = await Promise.all([
    sql`SELECT id, name, description, created_at FROM adaptif_lead_lists ORDER BY created_at DESC`,
    sql`SELECT list_id, lead_id FROM adaptif_lead_list_members`,
  ]);
  const membersByList = new Map<string, string[]>();
  for (const m of memberRows) {
    const lid = String(m.list_id);
    const arr = membersByList.get(lid) || [];
    arr.push(String(m.lead_id));
    membersByList.set(lid, arr);
  }
  return listRows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    description: String(r.description || ""),
    leadIds: membersByList.get(String(r.id)) || [],
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
  }));
}

export async function createLeadList(
  name: string,
  description = "",
  leadIds: string[] = []
): Promise<LeadListItem> {
  await ensureLeadsSchema();
  const sql = getSql();
  const id = `list-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const cleanName = name.trim().slice(0, 80);
  const cleanDesc = description.trim().slice(0, 240);
  await sql`
    INSERT INTO adaptif_lead_lists (id, name, description)
    VALUES (${id}, ${cleanName}, ${cleanDesc})
  `;
  const uniqueIds = Array.from(new Set(leadIds.map((v) => String(v || "").trim()).filter(Boolean)));
  for (const leadId of uniqueIds) {
    await sql`
      INSERT INTO adaptif_lead_list_members (list_id, lead_id)
      VALUES (${id}, ${leadId})
      ON CONFLICT (list_id, lead_id) DO NOTHING
    `;
  }
  return {
    id,
    name: cleanName,
    description: cleanDesc,
    leadIds: uniqueIds,
    createdAt: new Date().toISOString(),
  };
}

export async function addLeadsToList(listId: string, leadIds: string[]): Promise<LeadListItem | null> {
  await ensureLeadsSchema();
  const sql = getSql();
  const existing = await sql`SELECT id, name, description, created_at FROM adaptif_lead_lists WHERE id = ${listId} LIMIT 1`;
  if (!existing.length) return null;
  const uniqueIds = Array.from(new Set(leadIds.map((v) => String(v || "").trim()).filter(Boolean)));
  for (const leadId of uniqueIds) {
    await sql`
      INSERT INTO adaptif_lead_list_members (list_id, lead_id)
      VALUES (${listId}, ${leadId})
      ON CONFLICT (list_id, lead_id) DO NOTHING
    `;
  }
  await sql`UPDATE adaptif_lead_lists SET updated_at = NOW() WHERE id = ${listId}`;
  const all = await listLeadLists();
  return all.find((l) => l.id === listId) || null;
}

export async function removeLeadFromList(listId: string, leadId: string): Promise<void> {
  await ensureLeadsSchema();
  const sql = getSql();
  await sql`DELETE FROM adaptif_lead_list_members WHERE list_id = ${listId} AND lead_id = ${leadId}`;
}

export async function renameLeadList(listId: string, name: string): Promise<void> {
  await ensureLeadsSchema();
  const sql = getSql();
  const clean = name.trim().slice(0, 80);
  if (!clean) return;
  await sql`UPDATE adaptif_lead_lists SET name = ${clean} WHERE id = ${listId}`;
}

export async function deleteLeadList(listId: string): Promise<void> {
  await ensureLeadsSchema();
  const sql = getSql();
  await sql`DELETE FROM adaptif_lead_list_members WHERE list_id = ${listId}`;
  await sql`DELETE FROM adaptif_lead_lists WHERE id = ${listId}`;
}

export async function getLeadById(leadId: string): Promise<LeadItem | null> {
  await ensureLeadsSchema();
  const sql = getSql();
  const rows = await sql`SELECT * FROM adaptif_leads WHERE id = ${leadId} LIMIT 1`;
  return rows[0] ? mapRowToLead(rows[0]) : null;
}

export async function updateLeadEnrichment(
  leadId: string,
  patch: {
    name: string;
    role: string;
    domain: string;
    fitScore: number;
    fitCompany: number;
    fitSignal: number;
    fitReachability: number;
    reasons: string[];
    email: string;
    emailStatus: LeadEmailStatus;
    linkedinUrl: string;
    keywords: string[];
    webSignalNote: string;
  }
): Promise<LeadItem | null> {
  await ensureLeadsSchema();
  const sql = getSql();
  const rows = await sql`
    UPDATE adaptif_leads
    SET
      name = ${patch.name},
      role = ${patch.role},
      domain = ${patch.domain},
      fit_score = ${patch.fitScore},
      fit_company = ${patch.fitCompany},
      fit_signal = ${patch.fitSignal},
      fit_reachability = ${patch.fitReachability},
      reasons = ${JSON.stringify(patch.reasons)}::jsonb,
      email = ${patch.email},
      email_status = ${patch.emailStatus},
      linkedin_url = ${patch.linkedinUrl},
      keywords = ${JSON.stringify(patch.keywords)}::jsonb,
      web_signal_note = ${patch.webSignalNote},
      last_scanned_at = NOW(),
      updated_at = NOW()
    WHERE id = ${leadId}
    RETURNING *
  `;
  return rows[0] ? mapRowToLead(rows[0]) : null;
}

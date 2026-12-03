import { neon } from "@neondatabase/serverless";
import {
  SAMPLE_LEADS,
  type CompanyItem,
  type LeadEmailStatus,
  type LeadItem,
  type LeadOutreachStatus,
  type LeadSource,
} from "../data/leadsSample";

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
}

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
  const rawOutreach = String(row.outreach_status || "new");
  const outreachStatus: LeadOutreachStatus =
    rawOutreach === "contacted" ||
    rawOutreach === "replied" ||
    rawOutreach === "interested" ||
    rawOutreach === "bounced"
      ? rawOutreach
      : "new";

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
    phone: row.phone ? String(row.phone) : undefined,
    linkedinUrl: String(row.linkedin_url || ""),
    location: String(row.location || ""),
    department: String(row.department || ""),
    employees: Number(row.employees ?? 10),
    keywords,
    source,
    webSignalNote: String(row.web_signal_note || ""),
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

export function deriveCompaniesFromLeads(leads: LeadItem[]): CompanyItem[] {
  const byCompany = new Map<string, { item: CompanyItem; count: number }>();

  for (const lead of leads) {
    const key = (lead.domain || lead.company).trim().toLowerCase();
    if (!key) continue;
    const existing = byCompany.get(key);
    if (existing) {
      existing.count += 1;
      existing.item.decisionMakersCount = existing.count;
      if (lead.fitScore > existing.item.fitScore) {
        existing.item.fitScore = lead.fitScore;
      }
      continue;
    }

    byCompany.set(key, {
      count: 1,
      item: {
        id: `co-${lead.id}`,
        name: lead.company,
        domain: lead.domain,
        industry: lead.keywords.join(" · ") || "B2B",
        fitScore: lead.fitScore,
        reasons: lead.reasons,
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

export function computeAdaptifFit(
  input: CsvLeadInput,
  settings?: ScrapeSettings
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

  let painSignal = input.signalNote ? 80 : 68;
  const reasons: string[] = ["CSV Import"];
  if (input.signalNote) {
    reasons.unshift("Custom Signal");
  } else if (employees <= 60) {
    reasons.unshift("Lean Team");
    painSignal += 6;
  }
  if (settings?.includeKeywords?.some((kw) => kw && hayLower.includes(kw.toLowerCase()))) {
    painSignal += 6;
  }
  painSignal = Math.min(96, painSignal);

  let reachability = 50;
  if (input.email && input.email.includes("@")) reachability += 28;
  if (input.phone) reachability += 14;
  if (input.domain) reachability += 6;
  reachability = Math.min(98, reachability);

  const fitScore = Math.round(companyFit * 0.35 + painSignal * 0.4 + reachability * 0.25);
  return { fitScore, companyFit, painSignal, reachability, reasons: reasons.slice(0, 2) };
}

export async function importLeadsBatch(items: CsvLeadInput[]): Promise<{ inserted: number; skipped: number }> {
  await ensureLeadsSchema();
  const sql = getSql();
  let inserted = 0;
  let skipped = 0;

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
  }

  return { inserted, skipped };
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
  const merged = mergeScrapeSettings((input || {}) as Record<string, any>);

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
): Promise<{ inserted: number; skipped: number }> {
  await ensureLeadsSchema();
  const sql = getSql();
  let inserted = 0;
  let skipped = 0;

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
  }

  return { inserted, skipped };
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

At Adaptif, we embed directly with teams like {{company}} as a senior design & conversion partner—shipping high-impact landing pages, product visuals, and brand systems in days without full-time hiring overhead.

Worth sending over 2 quick visual ideas we spotted on {{domain}}?

Best,
Nestor
Adaptif Studio`,
  },
  {
    id: "tpl-exec-direct",
    name: "Direct Founder / Exec Note",
    channel: "email",
    subject: "{{company}} — quick question on {{signal}}",
    body: `Hi {{first_name}},

Saw {{company}} is navigating {{signal}} right now. {{signal_hook}}

We help {{role}}s turn brand and landing UX into measurable pipeline fast, without agency bloat. Open to a 10-minute look at what we'd prioritize first?

Best,
Nestor`,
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

export interface OutreachStats {
  sent: number;
  delivered: number;
  opened: number;
  replied: number;
  interested: number;
  bounced: number;
}

export async function getOutreachStats(): Promise<OutreachStats> {
  await ensureLeadsSchema();
  const sql = getSql();
  const logRows = await sql`
    SELECT
      COUNT(*) FILTER (WHERE channel = 'email')::int AS email_sent,
      COUNT(*) FILTER (WHERE channel = 'email' AND status != 'bounced')::int AS email_delivered
    FROM adaptif_outreach_logs
    WHERE created_at >= date_trunc('month', NOW())
  `;
  const leadRows = await sql`
    SELECT
      COUNT(*) FILTER (WHERE outreach_status IN ('contacted', 'replied', 'interested'))::int AS contacted_total,
      COUNT(*) FILTER (WHERE outreach_status IN ('replied', 'interested'))::int AS replied_total,
      COUNT(*) FILTER (WHERE outreach_status = 'interested')::int AS interested_total,
      COUNT(*) FILTER (WHERE outreach_status = 'bounced')::int AS bounced_total
    FROM adaptif_leads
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
  channel: "email" | "whatsapp";
  templateId?: string;
  subject?: string;
  body: string;
  status?: LeadOutreachStatus;
}): Promise<{ outreachStatus: LeadOutreachStatus; stats: OutreachStats }> {
  await ensureLeadsSchema();
  const sql = getSql();
  const nextStatus: LeadOutreachStatus = params.status || "contacted";
  const logId = `out-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  await sql`
    INSERT INTO adaptif_outreach_logs (id, lead_id, channel, template_id, subject, body, status)
    VALUES (
      ${logId},
      ${params.leadId},
      ${params.channel},
      ${params.templateId || ""},
      ${params.subject || ""},
      ${params.body || ""},
      ${nextStatus === "bounced" ? "bounced" : "sent"}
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
  const stats = await getOutreachStats();
  return { outreachStatus: status, stats };
}

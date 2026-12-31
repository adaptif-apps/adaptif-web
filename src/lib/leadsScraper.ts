import type { LeadEmailStatus, LeadItem } from "../data/leadsSample";
import {
  computeAdaptifFit,
  getScrapeSettings,
  listLeads,
  saveScrapedLeads,
  type ScrapeSettings,
} from "./leadsDb";
import {
  checkDomainMx,
  crawlCompanyWebsite,
  extractDomain,
  isBlockedNoiseDomain,
  isGenericEmail,
} from "./scraper/emailAndSignals";
import {
  discoverFromDomainList,
  discoverFromJobBoards,
  discoverFromPublicLaunches,
  type RawCandidate,
} from "./scraper/discovery";
import { SCRAPER_LIMITS } from "./scraper/engineDefaults";

export type ScrapeTechnique = "jobs" | "dorks" | "domains";

export type ScrapeProgressEvent =
  | {
      type: "stage";
      stage: "discovering" | "enriching" | "saving";
      message: string;
      total?: number;
      completed?: number;
    }
  | {
      type: "progress";
      stage: "enriching";
      completed: number;
      total: number;
      company: string;
      domain: string;
      kept: boolean;
      message: string;
    };

export interface ScrapeExecutionResult {
  inserted: number;
  skipped: number;
  insertedIds: string[];
  candidatesChecked: number;
  sourceUsed: string;
  durationMs: number;
}

const MIN_SCRAPED_FIT_SCORE = 70;
const MAX_BATCH_PER_RUN = SCRAPER_LIMITS.maxBatchPerRun;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getHumanDelayMs(
  pace: ScrapeSettings["pace"],
  engineConfig?: ScrapeSettings["engineConfig"]
): number {
  const min =
    pace === "safe"
      ? engineConfig?.safeDelayMinMs ?? SCRAPER_LIMITS.safeDelayMinMs
      : engineConfig?.humanDelayMinMs ?? SCRAPER_LIMITS.humanDelayMinMs;
  const max =
    pace === "safe"
      ? engineConfig?.safeDelayMaxMs ?? SCRAPER_LIMITS.safeDelayMaxMs
      : engineConfig?.humanDelayMaxMs ?? SCRAPER_LIMITS.humanDelayMaxMs;
  return Math.floor(min + Math.random() * Math.max(0, max - min));
}

async function runWithConcurrency<T>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<void>
): Promise<void> {
  if (!items.length) return;
  let nextIdx = 0;
  const limit = Math.max(1, Math.min(concurrency, items.length));
  const runners = Array.from({ length: limit }, async () => {
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
}

function stripAutoSignalNotes(note: string): string {
  return String(note || "")
    .replace(/Active ads:\s*[^.]+\./gi, "")
    .replace(/Stack:\s*[^.]+\./gi, "")
    .replace(/UX gaps:\s*[^.]+\./gi, "")
    .replace(/Decision maker found:\s*[^.]+\./gi, "")
    .replace(/Site title:\s*"[^"]*"\./gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

async function enrichLeadWithCrawl(
  base: {
    name: string;
    role: string;
    company: string;
    domain: string;
    email?: string;
    emailStatus?: LeadEmailStatus;
    linkedinUrl?: string;
    employees?: number;
    reasons: string[];
    keywords: string[];
    signalNote: string;
  },
  settings: ScrapeSettings
) {
  const [crawl, hasMx] = await Promise.all([
    crawlCompanyWebsite(base.domain, settings.engineConfig),
    settings.engineConfig?.enableDnsMxCheck === false
      ? Promise.resolve(false)
      : checkDomainMx(base.domain),
  ]);

  const existingEmail = (base.email || "").trim().toLowerCase();
  const shouldKeepExisting =
    existingEmail &&
    base.emailStatus === "verified" &&
    (!isGenericEmail(existingEmail) || !crawl.hasPersonalEmail);

  // Honest email status:
  //  - personal email found on site (+ MX ok when checked) -> "verified"
  //  - generic company inbox found on site (info@, hello@, support@) -> "inferred"
  //  - no email found on site -> "" / "pending" (never fabricate hello@domain.com)
  const email = shouldKeepExisting ? existingEmail : crawl.bestEmail || existingEmail || "";
  const emailIsPersonal = Boolean(email) && !isGenericEmail(email);

  let emailStatus: LeadEmailStatus = "pending";
  if (shouldKeepExisting) {
    emailStatus = "verified";
  } else if (crawl.bestEmail) {
    emailStatus = crawl.hasPersonalEmail && hasMx ? "verified" : "inferred";
  } else if (base.emailStatus === "verified" || base.emailStatus === "inferred") {
    emailStatus = base.emailStatus;
  }

  const isPlaceholderName =
    base.name.startsWith("Hiring Lead (") || base.name.startsWith("Team (");
  const resolvedName =
    isPlaceholderName && crawl.decisionMaker?.name
      ? crawl.decisionMaker.name
      : base.name;
  const resolvedRole =
    isPlaceholderName && crawl.decisionMaker?.role
      ? crawl.decisionMaker.role
      : base.role;

  const signalParts: string[] = [];
  if (crawl.adPixels.length) {
    signalParts.push(`Active ads: ${crawl.adPixels.join(", ")}.`);
  }
  if (crawl.techStack.length) {
    signalParts.push(`Stack: ${crawl.techStack.join(", ")}.`);
  }
  if (crawl.uxGaps.length) {
    signalParts.push(`UX gaps: ${crawl.uxGaps.slice(0, 2).join(", ")}.`);
  }
  if (crawl.decisionMaker?.name) {
    const srcLabel =
      crawl.authorSource === "rss_feed"
        ? " via RSS feed"
        : crawl.authorSource === "sitemap"
        ? " via sitemap"
        : crawl.authorSource === "team_html"
        ? " via team page"
        : "";
    signalParts.push(
      `Decision maker found${srcLabel}: ${crawl.decisionMaker.name} (${crawl.decisionMaker.role}).`
    );
  } else if (crawl.title) {
    signalParts.push(`Site title: "${crawl.title.slice(0, 60)}".`);
  }
  if (crawl.emailOrigin === "pattern_inferred" && email) {
    signalParts.push(`Email inferred from domain pattern.`);
  }

  const cleanBaseNote = stripAutoSignalNotes(base.signalNote);
  const webSignalNote = [cleanBaseNote, ...signalParts]
    .filter(Boolean)
    .join(" ")
    .trim();

  const mergedKeywords = Array.from(
    new Set([...base.keywords, ...crawl.adPixels, ...crawl.techStack])
  ).slice(0, 6);

  const fit = computeAdaptifFit(
    {
      name: resolvedName,
      role: resolvedRole,
      company: base.company,
      domain: base.domain,
      email,
      employees: base.employees || 30,
      keywords: mergedKeywords,
      signalNote: cleanBaseNote || webSignalNote,
    },
    settings,
    {
      adPixels: crawl.adPixels,
      techStack: crawl.techStack,
      uxGaps: crawl.uxGaps,
      hasPersonalEmail: crawl.hasPersonalEmail || emailIsPersonal,
    }
  );

  const enrichedReasons = Array.from(
    new Set([
      ...(crawl.adPixels.length ? [`${crawl.adPixels[0]} Active`] : []),
      ...(crawl.uxGaps.length ? ["UX / Conversion Gap"] : []),
      ...(crawl.decisionMaker ? ["Named Decision Maker"] : []),
      ...base.reasons,
    ])
  ).slice(0, 3);

  const linkedinUrl =
    crawl.decisionMaker?.linkedinUrl ||
    crawl.linkedinUrl ||
    base.linkedinUrl ||
    `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(
      `${resolvedName !== base.name ? resolvedName : base.company} ${base.company}`
    )}`;

  return {
    name: resolvedName,
    role: resolvedRole,
    domain: base.domain,
    fitScore: fit.fitScore,
    fitCompany: fit.companyFit,
    fitSignal: fit.painSignal,
    fitReachability: fit.reachability,
    reasons: enrichedReasons,
    email,
    emailStatus,
    linkedinUrl,
    keywords: mergedKeywords,
    webSignalNote,
  };
}

export async function scanLeadWebsite(lead: LeadItem) {
  const rawDomain =
    lead.domain ||
    (lead.email && lead.email.includes("@") ? lead.email.split("@")[1] : "");
  const domain = extractDomain(rawDomain);
  if (!domain) {
    throw new Error("Lead has no domain to scan.");
  }
  const settings = await getScrapeSettings();
  return enrichLeadWithCrawl(
    {
      name: lead.name,
      role: lead.role,
      company: lead.company,
      domain,
      email: lead.email,
      emailStatus: lead.emailStatus,
      linkedinUrl: lead.linkedinUrl,
      employees: lead.employees,
      reasons: lead.reasons || [],
      keywords: lead.keywords || [],
      signalNote: lead.webSignalNote || "",
    },
    settings
  );
}

export async function runLiveScrape(params: {
  technique: ScrapeTechnique;
  query: string;
  signal?: AbortSignal;
  onProgress?: (event: ScrapeProgressEvent) => void;
}): Promise<ScrapeExecutionResult> {
  const startedAt = Date.now();
  const emit = params.onProgress;
  const signal = params.signal;

  emit?.({
    type: "stage",
    stage: "discovering",
    message:
      params.technique === "domains"
        ? "Preparing domain list..."
        : params.technique === "dorks"
        ? "Searching public launch index..."
        : "Scanning active job boards...",
  });

  const [settings, existingLeads] = await Promise.all([
    getScrapeSettings(),
    listLeads().catch(() => [] as LeadItem[]),
  ]);

  const knownDomains = new Set<string>(
    existingLeads
      .map((l) => extractDomain(l.domain || ""))
      .filter(Boolean)
  );
  const knownCompanies = new Set<string>(
    existingLeads
      .map((l) => String(l.company || "").trim().toLowerCase())
      .filter(Boolean)
  );

  const batchLimit = Math.min(
    MAX_BATCH_PER_RUN,
    Math.max(1, settings.leadsPerRun || SCRAPER_LIMITS.defaultBatchSize)
  );
  const effectiveQuery =
    params.query.trim() ||
    settings.includeKeywords[0] ||
    settings.industries[0] ||
    "design";

  const ctx = {
    knownDomains,
    knownCompanies,
    engineConfig: settings.engineConfig,
  };

  let candidates: RawCandidate[] = [];
  if (params.technique === "domains") {
    candidates = discoverFromDomainList(effectiveQuery, batchLimit);
  } else if (params.technique === "dorks") {
    candidates = await discoverFromPublicLaunches(effectiveQuery, batchLimit, ctx);
  } else {
    candidates = await discoverFromJobBoards(effectiveQuery, batchLimit, ctx);
  }

  emit?.({
    type: "stage",
    stage: "enriching",
    total: candidates.length,
    completed: 0,
    message:
      candidates.length > 0
        ? `Found ${candidates.length} candidates. Crawling websites & MX records...`
        : "No new candidates matched this query.",
  });

  const enriched: Array<Record<string, any>> = [];
  let filteredNoise = 0;
  let completed = 0;
  const minFit = settings.minFitScore || MIN_SCRAPED_FIT_SCORE;
  const excludeList = (settings.excludeKeywords || [])
    .map((k) => k.toLowerCase())
    .filter(Boolean);

  await runWithConcurrency(
    candidates,
    SCRAPER_LIMITS.enrichmentConcurrency,
    async (c, idx) => {
      if (signal?.aborted) return;
      const candidateHay = `${c.name} ${c.role} ${c.company} ${c.signalNote}`.toLowerCase();
      const hitsNegative = excludeList.some((kw) => candidateHay.includes(kw));

      if (isBlockedNoiseDomain(c.domain, settings.engineConfig) || hitsNegative) {
        filteredNoise += 1;
        completed += 1;
        emit?.({
          type: "progress",
          stage: "enriching",
          completed,
          total: candidates.length,
          company: c.company,
          domain: c.domain,
          kept: false,
          message: `Skipped ${c.company} (${completed}/${candidates.length})`,
        });
        return;
      }

      if (idx >= SCRAPER_LIMITS.enrichmentConcurrency) {
        await sleep(getHumanDelayMs(settings.pace, settings.engineConfig));
      }
      if (signal?.aborted) return;

      const result = await enrichLeadWithCrawl(
        {
          name: c.name,
          role: c.role,
          company: c.company,
          domain: c.domain,
          reasons: c.reasons,
          keywords: c.keywords,
          signalNote: c.signalNote,
          employees: 30,
        },
        settings
      );

      completed += 1;
      if (result.fitScore < minFit) {
        filteredNoise += 1;
        emit?.({
          type: "progress",
          stage: "enriching",
          completed,
          total: candidates.length,
          company: c.company,
          domain: c.domain,
          kept: false,
          message: `Checked ${c.company} (${completed}/${candidates.length})`,
        });
        return;
      }

      enriched.push({
        name: result.name,
        role: result.role,
        company: c.company,
        domain: result.domain,
        fitScore: result.fitScore,
        fitCompany: result.fitCompany,
        fitSignal: result.fitSignal,
        fitReachability: result.fitReachability,
        reasons: result.reasons,
        email: result.email,
        emailStatus: result.emailStatus,
        phone: "",
        linkedinUrl: result.linkedinUrl,
        location: c.location,
        department: "Marketing",
        employees: 30,
        keywords: result.keywords,
        source: c.source,
        webSignalNote: result.webSignalNote,
      });

      emit?.({
        type: "progress",
        stage: "enriching",
        completed,
        total: candidates.length,
        company: c.company,
        domain: c.domain,
        kept: true,
        message: `Qualified ${c.company} (${completed}/${candidates.length})`,
      });
    }
  );

  if (signal?.aborted) {
    return {
      inserted: 0,
      skipped: filteredNoise,
      insertedIds: [],
      candidatesChecked: completed,
      sourceUsed: params.technique,
      durationMs: Date.now() - startedAt,
    };
  }

  emit?.({
    type: "stage",
    stage: "saving",
    completed: candidates.length,
    total: candidates.length,
    message:
      enriched.length > 0
        ? `Saving ${enriched.length} qualified lead${enriched.length === 1 ? "" : "s"}...`
        : "Finalizing run...",
  });

  const { inserted, skipped, insertedIds } = await saveScrapedLeads(enriched as any);
  return {
    inserted,
    skipped: skipped + filteredNoise,
    insertedIds,
    candidatesChecked: candidates.length,
    sourceUsed: params.technique,
    durationMs: Date.now() - startedAt,
  };
}

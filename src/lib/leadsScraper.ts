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

export type ScrapeTechnique = "jobs" | "dorks" | "domains";

export interface ScrapeExecutionResult {
  inserted: number;
  skipped: number;
  candidatesChecked: number;
  sourceUsed: string;
}

const MIN_SCRAPED_FIT_SCORE = 70;
const MAX_BATCH_PER_RUN = 15;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getHumanDelayMs(
  pace: ScrapeSettings["pace"],
  engineConfig?: ScrapeSettings["engineConfig"]
): number {
  const min =
    pace === "safe"
      ? engineConfig?.safeDelayMinMs ?? 1800
      : engineConfig?.humanDelayMinMs ?? 800;
  const max =
    pace === "safe"
      ? engineConfig?.safeDelayMaxMs ?? 3200
      : engineConfig?.humanDelayMaxMs ?? 1600;
  return Math.floor(min + Math.random() * Math.max(0, max - min));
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
}): Promise<ScrapeExecutionResult> {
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
    Math.max(1, settings.leadsPerRun || 8)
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

  const enriched = [];
  let filteredNoise = 0;
  const minFit = settings.minFitScore || MIN_SCRAPED_FIT_SCORE;
  const excludeList = (settings.excludeKeywords || [])
    .map((k) => k.toLowerCase())
    .filter(Boolean);

  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    const candidateHay = `${c.name} ${c.role} ${c.company} ${c.signalNote}`.toLowerCase();
    const hitsNegative = excludeList.some((kw) => candidateHay.includes(kw));

    if (isBlockedNoiseDomain(c.domain, settings.engineConfig) || hitsNegative) {
      filteredNoise += 1;
      continue;
    }
    if (i > 0) {
      await sleep(getHumanDelayMs(settings.pace, settings.engineConfig));
    }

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

    if (result.fitScore < minFit) {
      filteredNoise += 1;
      continue;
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
  }

  const { inserted, skipped } = await saveScrapedLeads(enriched);
  return {
    inserted,
    skipped: skipped + filteredNoise,
    candidatesChecked: candidates.length,
    sourceUsed: params.technique,
  };
}

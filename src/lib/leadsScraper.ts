import { resolveMx } from "node:dns/promises";
import type { LeadEmailStatus, LeadSource } from "../data/leadsSample";
import {
  computeAdaptifFit,
  getScrapeSettings,
  saveScrapedLeads,
  type ScrapeSettings,
} from "./leadsDb";

export type ScrapeTechnique = "jobs" | "dorks" | "domains";

export interface ScrapeExecutionResult {
  inserted: number;
  skipped: number;
  candidatesChecked: number;
  sourceUsed: string;
}

const USER_AGENT =
  "Mozilla/5.0 (compatible; AdaptifProspectingBot/1.0; +https://adaptif.co)";

const MIN_SCRAPED_FIT_SCORE = 70;

const BLOCKED_NOISE_DOMAINS = [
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

function isBlockedNoiseDomain(domain: string): boolean {
  if (!domain || !domain.includes(".")) return true;
  const d = domain.toLowerCase();
  return BLOCKED_NOISE_DOMAINS.some((blocked) => d === blocked || d.endsWith(`.${blocked}`));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getHumanDelayMs(pace: ScrapeSettings["pace"]): number {
  const min = pace === "safe" ? 1800 : 800;
  const max = pace === "safe" ? 3200 : 1600;
  return Math.floor(min + Math.random() * (max - min));
}

function extractDomain(rawUrl: string): string {
  try {
    const withProto = rawUrl.startsWith("http") ? rawUrl : `https://${rawUrl}`;
    const host = new URL(withProto).hostname.toLowerCase();
    return host.replace(/^www\./, "");
  } catch {
    return "";
  }
}

async function checkDomainMx(domain: string): Promise<boolean> {
  if (!domain) return false;
  try {
    const records = await resolveMx(domain);
    return Array.isArray(records) && records.length > 0;
  } catch {
    return false;
  }
}

async function fetchTextWithTimeout(url: string, timeoutMs = 6000): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/json" },
    });
    if (!res.ok) return "";
    return await res.text();
  } catch {
    return "";
  } finally {
    clearTimeout(timer);
  }
}

async function crawlCompanyWebsite(domain: string): Promise<{
  emails: string[];
  title: string;
  hasViewport: boolean;
  linkedinUrl: string;
}> {
  if (!domain) {
    return { emails: [], title: "", hasViewport: true, linkedinUrl: "" };
  }

  const html = await fetchTextWithTimeout(`https://${domain}`, 5500);
  if (!html) {
    return { emails: [], title: "", hasViewport: true, linkedinUrl: "" };
  }

  const titleMatch = html.match(/<title[^>]*>([^<]{1,160})<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, " ").trim() : "";
  const hasViewport = /<meta[^>]+name=["']viewport["']/i.test(html);

  const emailMatches =
    html.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  const filteredEmails = Array.from(
    new Set(
      emailMatches
        .map((e) => e.toLowerCase())
        .filter(
          (e) =>
            !e.endsWith(".png") &&
            !e.endsWith(".jpg") &&
            !e.endsWith(".svg") &&
            !e.includes("example.com") &&
            !e.includes("company.com") &&
            !e.includes("domain.com") &&
            !e.includes("sentry.io")
        )
    )
  );

  const liMatch = html.match(/https?:\/\/(?:www\.)?linkedin\.com\/company\/[a-zA-Z0-9_-]+/i);
  const linkedinUrl = liMatch ? liMatch[0] : "";

  return { emails: filteredEmails, title, hasViewport, linkedinUrl };
}

interface RawCandidate {
  name: string;
  role: string;
  company: string;
  domain: string;
  location: string;
  source: LeadSource;
  reasons: string[];
  signalNote: string;
  keywords: string[];
}

async function discoverFromJobBoards(query: string, limit: number): Promise<RawCandidate[]> {
  const candidates: RawCandidate[] = [];
  const qLower = query.trim().toLowerCase();
  const seenCompanies = new Set<string>();

  const extractCompanyDomain = (company: string, rawUrls: string[]): string => {
    for (const u of rawUrls) {
      const d = extractDomain(u);
      if (
        d &&
        !d.includes("remotive") &&
        !d.includes("arbeitnow") &&
        !d.includes("greenhouse") &&
        !d.includes("lever.co") &&
        !d.includes("ashbyhq") &&
        !d.includes("workable") &&
        !d.includes("linkedin.com")
      ) {
        return d;
      }
    }
    const slug = company.toLowerCase().replace(/[^a-z0-9]/g, "");
    return slug ? `${slug}.com` : "";
  };

  try {
    const remotiveUrl = qLower
      ? `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(qLower)}`
      : `https://remotive.com/api/remote-jobs?category=design`;
    const res = await fetch(remotiveUrl);
    if (res.ok) {
      const data = (await res.json()) as { jobs?: Array<Record<string, any>> };
      const jobs = Array.isArray(data?.jobs) ? data.jobs : [];

      for (const job of jobs) {
        if (candidates.length >= limit) break;
        const company = String(job.company_name || "").trim();
        if (!company || seenCompanies.has(company.toLowerCase())) continue;

        const title = String(job.title || "");
        const category = String(job.category || "Design");
        const jobUrl = String(job.url || "");
        const cleanDomain = extractCompanyDomain(company, [
          String(job.company_logo_url || ""),
        ]);
        if (!cleanDomain) continue;

        seenCompanies.add(company.toLowerCase());
        candidates.push({
          name: `Hiring Lead (${company})`,
          role: `Hiring: ${title.slice(0, 48)}`,
          company,
          domain: cleanDomain,
          location: String(job.candidate_required_location || "Remote").slice(0, 36),
          source: "Job Board Signal",
          reasons: [`Hiring ${category}`, "Remote Team"],
          signalNote: `Active Remotive job posting for "${title}" — strong indicator of budget & immediate need (${jobUrl}).`,
          keywords: [category, "Hiring Signal"],
        });
      }
    }
  } catch (err) {
    console.warn("[leadsScraper] Remotive fetch warning:", err);
  }

  if (candidates.length < limit) {
    try {
      const res = await fetch("https://www.arbeitnow.com/api/job-board-api");
      if (res.ok) {
        const data = (await res.json()) as { data?: Array<Record<string, any>> };
        const jobs = Array.isArray(data?.data) ? data.data : [];
        for (const job of jobs) {
          if (candidates.length >= limit) break;
          const company = String(job.company_name || "").trim();
          const title = String(job.title || "");
          const haystack = `${title} ${company}`.toLowerCase();
          const matches = qLower
            ? haystack.includes(qLower)
            : /design|marketing|brand|creative|product|growth|ui|ux|web/.test(haystack);

          if (!matches || !company || seenCompanies.has(company.toLowerCase())) continue;

          const cleanDomain = extractCompanyDomain(company, []);
          if (!cleanDomain) continue;

          seenCompanies.add(company.toLowerCase());
          candidates.push({
            name: `Hiring Lead (${company})`,
            role: `Hiring: ${title.slice(0, 48)}`,
            company,
            domain: cleanDomain,
            location: String(job.location || "Remote").slice(0, 36),
            source: "Job Board Signal",
            reasons: ["Hiring Talent", "Active Job Post"],
            signalNote: `Active Arbeitnow job posting for "${title}" (${String(job.url || "")}).`,
            keywords: ["Hiring Signal"],
          });
        }
      }
    } catch (err) {
      console.warn("[leadsScraper] Arbeitnow fetch warning:", err);
    }
  }

  return candidates;
}

async function discoverFromSearchApi(query: string, limit: number): Promise<RawCandidate[]> {
  const apiKey = process.env.SERPER_API_KEY || import.meta.env.SERPER_API_KEY;
  if (!apiKey) return [];

  const candidates: RawCandidate[] = [];
  const searchQuery = query.trim()
    ? `${query.trim()} ("Founder" OR "CEO" OR "Head of Marketing" OR "VP Marketing")`
    : `site:linkedin.com/in/ ("Head of Marketing" OR "VP of Marketing" OR "Founder") "SaaS"`;

  try {
    const res = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: {
        "X-API-KEY": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ q: searchQuery, num: Math.min(10, limit * 2) }),
    });
    if (!res.ok) return [];

    const data = (await res.json()) as { organic?: Array<Record<string, any>> };
    const results = Array.isArray(data?.organic) ? data.organic : [];

    for (const item of results) {
      if (candidates.length >= limit) break;
      const link = String(item.link || "");
      const title = String(item.title || "");
      const snippet = String(item.snippet || "");
      const isLinkedIn = link.includes("linkedin.com/in/");

      let name = title.split(/[-|–]/)[0]?.trim() || "Decision Maker";
      let role = title.split(/[-|–]/)[1]?.trim() || "Marketing / Founder";
      let company = title.split(/[-|–]/)[2]?.trim() || "";
      let domain = isLinkedIn ? "" : extractDomain(link);

      if (!company && domain) {
        company = domain.split(".")[0].replace(/^./, (c) => c.toUpperCase());
      }
      if (!domain && company) {
        domain = `${company.toLowerCase().replace(/[^a-z0-9]/g, "")}.com`;
      }
      if (!company || !domain || isBlockedNoiseDomain(domain)) continue;

      candidates.push({
        name: name.slice(0, 60),
        role: role.slice(0, 60),
        company: company.slice(0, 60),
        domain,
        location: "Global",
        source: "Web Scrape",
        reasons: ["Google Search API", isLinkedIn ? "LinkedIn Index" : "Web Result"],
        signalNote: `Discovered via Google Search API: "${snippet.slice(0, 140)}".`,
        keywords: ["Search Index", "B2B"],
      });
    }
  } catch (err) {
    console.warn("[leadsScraper] Serper search warning:", err);
  }

  return candidates;
}

async function discoverFromPublicLaunches(query: string, limit: number): Promise<RawCandidate[]> {
  const serperResults = await discoverFromSearchApi(query, limit);
  if (serperResults.length > 0) {
    return serperResults;
  }

  const candidates: RawCandidate[] = [];
  const searchTerms = query.trim() || "Show HN SaaS";

  try {
    const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(
      searchTerms
    )}&tags=story&hitsPerPage=15`;
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
    if (res.ok) {
      const data = (await res.json()) as { hits?: Array<Record<string, any>> };
      const hits = Array.isArray(data?.hits) ? data.hits : [];

      for (const hit of hits) {
        if (candidates.length >= limit) break;
        const storyUrl = String(hit.url || "");
        const domain = extractDomain(storyUrl);
        if (!domain || domain.includes("github.com") || domain.includes("ycombinator.com")) {
          continue;
        }
        const author = String(hit.author || "Founder");
        const title = String(hit.title || domain).replace(/^Show HN:\s*/i, "");
        const company = domain.split(".")[0].replace(/^./, (c) => c.toUpperCase());

        candidates.push({
          name: author,
          role: "Founder / Maker",
          company,
          domain,
          location: "Global / Remote",
          source: "Web Scrape",
          reasons: ["Public Launch", "Founder-Led"],
          signalNote: `Discovered via public launch index: "${title.slice(0, 110)}".`,
          keywords: ["Launch Signal", "Tech"],
        });
      }
    }
  } catch (err) {
    console.warn("[leadsScraper] Public launch fetch warning:", err);
  }

  return candidates;
}

function discoverFromDomainList(query: string, limit: number): RawCandidate[] {
  const parts = query
    .split(/[\s,;]+/)
    .map((p) => extractDomain(p))
    .filter((d) => d.includes("."));

  const uniqueDomains = Array.from(new Set(parts)).slice(0, limit);
  return uniqueDomains.map((domain) => {
    const company = domain.split(".")[0].replace(/^./, (c) => c.toUpperCase());
    return {
      name: `Team (${company})`,
      role: "Decision Maker",
      company,
      domain,
      location: "Unknown",
      source: "Web Scrape" as LeadSource,
      reasons: ["Domain Crawl"],
      signalNote: `Direct website crawl and MX verification queued for ${domain}.`,
      keywords: ["Direct Crawl"],
    };
  });
}

export async function runLiveScrape(params: {
  technique: ScrapeTechnique;
  query: string;
}): Promise<ScrapeExecutionResult> {
  const settings = await getScrapeSettings();
  const batchLimit = Math.min(5, Math.max(1, settings.leadsPerRun || 5));
  const effectiveQuery =
    params.query.trim() ||
    settings.includeKeywords[0] ||
    settings.industries[0] ||
    "design";

  let candidates: RawCandidate[] = [];
  if (params.technique === "domains") {
    candidates = discoverFromDomainList(effectiveQuery, batchLimit);
  } else if (params.technique === "dorks") {
    candidates = await discoverFromPublicLaunches(effectiveQuery, batchLimit);
  } else {
    candidates = await discoverFromJobBoards(effectiveQuery, batchLimit);
  }

  const enriched = [];
  let filteredNoise = 0;
  const minFit = settings.minFitScore || MIN_SCRAPED_FIT_SCORE;
  const excludeList = (settings.excludeKeywords || []).map((k) => k.toLowerCase()).filter(Boolean);

  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    const candidateHay = `${c.name} ${c.role} ${c.company} ${c.signalNote}`.toLowerCase();
    const hitsNegative = excludeList.some((kw) => candidateHay.includes(kw));

    if (isBlockedNoiseDomain(c.domain) || hitsNegative) {
      filteredNoise += 1;
      continue;
    }
    if (i > 0) {
      await sleep(getHumanDelayMs(settings.pace));
    }

    const [crawl, hasMx] = await Promise.all([
      crawlCompanyWebsite(c.domain),
      checkDomainMx(c.domain),
    ]);

    const email = crawl.emails[0] || (hasMx ? `hello@${c.domain}` : "");
    const emailStatus: LeadEmailStatus = crawl.emails[0]
      ? "verified"
      : hasMx
      ? "inferred"
      : "pending";

    const extraNote = !crawl.hasViewport
      ? " Missing mobile viewport meta tag."
      : crawl.title
      ? ` Site title: "${crawl.title.slice(0, 60)}".`
      : "";

    const fit = computeAdaptifFit(
      {
        name: c.name,
        role: c.role,
        company: c.company,
        domain: c.domain,
        email,
        employees: 30,
        keywords: c.keywords,
        signalNote: c.signalNote,
      },
      settings
    );

    if (fit.fitScore < minFit) {
      filteredNoise += 1;
      continue;
    }

    enriched.push({
      name: c.name,
      role: c.role,
      company: c.company,
      domain: c.domain,
      fitScore: fit.fitScore,
      fitCompany: fit.companyFit,
      fitSignal: fit.painSignal,
      fitReachability: fit.reachability,
      reasons: c.reasons,
      email,
      emailStatus,
      phone: "",
      linkedinUrl:
        crawl.linkedinUrl ||
        `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(
          `${c.company} Marketing`
        )}`,
      location: c.location,
      department: "Marketing",
      employees: 30,
      keywords: c.keywords,
      source: c.source,
      webSignalNote: `${c.signalNote}${extraNote}`,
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

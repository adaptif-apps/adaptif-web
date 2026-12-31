import type { LeadSource } from "../../data/leadsSample";
import type { ScrapeSettings } from "../leadsDb";
import {
  extractDomain,
  fetchJsonWithTimeout,
  isBlockedNoiseDomain,
} from "./emailAndSignals";
import {
  DEFAULT_REMOTIVE_CATEGORIES,
  DEFAULT_TARGET_ROLE_KEYWORDS,
  SCRAPER_LIMITS,
} from "./engineDefaults";

export interface RawCandidate {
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

export interface DiscoveryContext {
  knownDomains?: Set<string>;
  knownCompanies?: Set<string>;
  engineConfig?: ScrapeSettings["engineConfig"];
}

function buildTargetRoleRegex(engineConfig?: ScrapeSettings["engineConfig"]): RegExp {
  const raw =
    Array.isArray(engineConfig?.targetRoleKeywords) &&
    engineConfig.targetRoleKeywords.length > 0
      ? engineConfig.targetRoleKeywords
      : DEFAULT_TARGET_ROLE_KEYWORDS;
  const escaped = raw
    .map((k) => String(k || "").trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .filter(Boolean);
  if (!escaped.length) return /.*/i;
  return new RegExp(`\\b(${escaped.join("|")})\\b`, "i");
}

function extractCompanyUrlFromText(text: string): string {
  if (!text) return "";
  const matches = text.match(/https?:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:\/[^\s"'<>)]*)?/g) || [];
  for (const raw of matches) {
    const d = extractDomain(raw);
    if (d && !isBlockedNoiseDomain(d)) return d;
  }
  return "";
}

function resolveCompanyDomain(
  company: string,
  urls: string[],
  descriptionHtml: string
): string {
  for (const u of urls) {
    const d = extractDomain(u);
    if (d && !isBlockedNoiseDomain(d)) return d;
  }
  const fromDesc = extractCompanyUrlFromText(descriptionHtml);
  if (fromDesc) return fromDesc;

  const slug = company.toLowerCase().replace(/[^a-z0-9]/g, "");
  return slug ? `${slug}.com` : "";
}

export async function discoverFromJobBoards(
  query: string,
  limit: number,
  ctx: DiscoveryContext = {}
): Promise<RawCandidate[]> {
  const candidates: RawCandidate[] = [];
  const queryTerms = query
    .split(/[,;\n]+/)
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  const qLower = queryTerms[0] || "";
  const seenCompanies = new Set<string>(ctx.knownCompanies || []);
  const seenDomains = new Set<string>(ctx.knownDomains || []);
  const engineConfig = ctx.engineConfig;
  const targetRoleRe = buildTargetRoleRegex(engineConfig);

  const remotiveEnabled = engineConfig?.enableRemotive !== false;
  const arbeitnowEnabled = engineConfig?.enableArbeitnow !== false;

  const remotivePromise = remotiveEnabled
    ? (async (): Promise<Array<Record<string, any>>> => {
        const configuredCats =
          Array.isArray(engineConfig?.remotiveCategories) &&
          engineConfig.remotiveCategories.length > 0
            ? engineConfig.remotiveCategories
            : DEFAULT_REMOTIVE_CATEGORIES;
        const uniqueCats = Array.from(
          new Set(configuredCats.map((c) => String(c || "").trim().toLowerCase()).filter(Boolean))
        );
        const searchTerms = Array.from(new Set(queryTerms)).slice(0, 4);
        const urls =
          searchTerms.length > 0
            ? searchTerms.map(
                (term) => `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(term)}`
              )
            : uniqueCats.map(
                (cat) => `https://remotive.com/api/remote-jobs?category=${encodeURIComponent(cat)}`
              );
        const responses = await Promise.all(
          urls.map((u) =>
            fetchJsonWithTimeout<{ jobs?: Array<Record<string, any>> }>(
              u,
              SCRAPER_LIMITS.discoveryTimeoutMs
            )
          )
        );
        const jobs: Array<Record<string, any>> = [];
        for (const data of responses) {
          if (data && Array.isArray(data.jobs)) {
            jobs.push(...data.jobs);
          }
        }
        return jobs;
      })()
    : Promise.resolve([] as Array<Record<string, any>>);

  const arbeitnowPromise = arbeitnowEnabled
    ? fetchJsonWithTimeout<{ data?: Array<Record<string, any>> }>(
        "https://www.arbeitnow.com/api/job-board-api",
        SCRAPER_LIMITS.discoveryTimeoutMs
      ).then((data) => (Array.isArray(data?.data) ? data.data : []))
    : Promise.resolve([] as Array<Record<string, any>>);

  const [remotiveJobs, arbeitnowJobs] = await Promise.all([remotivePromise, arbeitnowPromise]);

  if (remotiveJobs.length > 0) {
    for (const job of remotiveJobs) {
      if (candidates.length >= limit) break;
      const company = String(job.company_name || "").trim();
      const title = String(job.title || "");
      const category = String(job.category || "Design");
      const haystack = `${title} ${category}`;

      // Prioritize roles matching configured target keywords
      if (!targetRoleRe.test(haystack)) continue;
      if (!company || seenCompanies.has(company.toLowerCase())) continue;

      const jobUrl = String(job.url || "");
      const cleanDomain = resolveCompanyDomain(
        company,
        [String(job.company_url || ""), String(job.company_logo_url || "")],
        String(job.description || "")
      );
      if (!cleanDomain || seenDomains.has(cleanDomain)) continue;

      seenCompanies.add(company.toLowerCase());
      seenDomains.add(cleanDomain);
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

  if (arbeitnowJobs.length > 0 && candidates.length < limit) {
    for (const job of arbeitnowJobs) {
      if (candidates.length >= limit) break;
      const company = String(job.company_name || "").trim();
      const title = String(job.title || "");
      const haystack = `${title} ${company}`.toLowerCase();
      const matchesQuery =
        queryTerms.length === 0 ||
        queryTerms.some((term) => haystack.includes(term));

      if (!matchesQuery || !targetRoleRe.test(title)) continue;
      if (!company || seenCompanies.has(company.toLowerCase())) continue;

      const cleanDomain = resolveCompanyDomain(
        company,
        [],
        String(job.description || "")
      );
      if (!cleanDomain || seenDomains.has(cleanDomain)) continue;

      seenCompanies.add(company.toLowerCase());
      seenDomains.add(cleanDomain);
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

  return candidates;
}

export async function discoverFromSearchApi(
  query: string,
  limit: number,
  ctx: DiscoveryContext = {}
): Promise<RawCandidate[]> {
  const apiKey = process.env.SERPER_API_KEY || import.meta.env.SERPER_API_KEY;
  if (!apiKey) return [];

  const candidates: RawCandidate[] = [];
  const seenDomains = new Set<string>(ctx.knownDomains || []);
  const searchQuery = query.trim()
    ? `${query.trim()} ("Founder" OR "CEO" OR "Head of Marketing" OR "VP Marketing")`
    : `site:linkedin.com/in/ ("Head of Marketing" OR "VP of Marketing" OR "Founder") "SaaS"`;

  try {
    const data = await fetchJsonWithTimeout<{ organic?: Array<Record<string, any>> }>(
      "https://google.serper.dev/search",
      SCRAPER_LIMITS.discoveryTimeoutMs,
      {
        method: "POST",
        headers: {
          "X-API-KEY": apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ q: searchQuery, num: Math.min(20, limit * 2) }),
      }
    );
    if (!data) return [];
    const results = Array.isArray(data?.organic) ? data.organic : [];

    for (const item of results) {
      if (candidates.length >= limit) break;
      const link = String(item.link || "");
      const title = String(item.title || "");
      const snippet = String(item.snippet || "");
      const isLinkedIn = link.includes("linkedin.com/in/");

      const name = title.split(/[-|–]/)[0]?.trim() || "Decision Maker";
      const role = title.split(/[-|–]/)[1]?.trim() || "Marketing / Founder";
      let company = title.split(/[-|–]/)[2]?.trim() || "";
      let domain = isLinkedIn ? "" : extractDomain(link);

      if (!company && domain) {
        company = domain.split(".")[0].replace(/^./, (c) => c.toUpperCase());
      }
      if (!domain && company) {
        domain = `${company.toLowerCase().replace(/[^a-z0-9]/g, "")}.com`;
      }
      if (
        !company ||
        !domain ||
        seenDomains.has(domain) ||
        isBlockedNoiseDomain(domain, ctx.engineConfig)
      ) {
        continue;
      }

      seenDomains.add(domain);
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

export async function discoverFromPublicLaunches(
  query: string,
  limit: number,
  ctx: DiscoveryContext = {}
): Promise<RawCandidate[]> {
  const serperResults = await discoverFromSearchApi(query, limit, ctx);
  if (serperResults.length > 0) {
    return serperResults;
  }

  const candidates: RawCandidate[] = [];
  const seenDomains = new Set<string>(ctx.knownDomains || []);
  const searchTerms = query.trim() || "Show HN SaaS";

  try {
    const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(
      searchTerms
    )}&tags=story&hitsPerPage=25`;
    const data = await fetchJsonWithTimeout<{ hits?: Array<Record<string, any>> }>(
      url,
      SCRAPER_LIMITS.discoveryTimeoutMs
    );
    if (data) {
      const hits = Array.isArray(data?.hits) ? data.hits : [];

      for (const hit of hits) {
        if (candidates.length >= limit) break;
        const storyUrl = String(hit.url || "");
        const domain = extractDomain(storyUrl);
        if (
          !domain ||
          seenDomains.has(domain) ||
          isBlockedNoiseDomain(domain, ctx.engineConfig)
        ) {
          continue;
        }
        seenDomains.add(domain);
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

export function discoverFromDomainList(
  query: string,
  limit: number
): RawCandidate[] {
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

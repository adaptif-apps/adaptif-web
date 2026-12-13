import { resolveMx } from "node:dns/promises";
import type { LeadEmailStatus, LeadItem, LeadSource } from "../data/leadsSample";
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

function isBlockedNoiseDomain(domain: string, engineConfig?: ScrapeSettings["engineConfig"]): boolean {
  if (!domain || !domain.includes(".")) return true;
  const d = domain.toLowerCase();
  const list =
    Array.isArray(engineConfig?.blockedNoiseDomains) && engineConfig.blockedNoiseDomains.length > 0
      ? engineConfig.blockedNoiseDomains
      : BLOCKED_NOISE_DOMAINS;
  return list.some((blocked) => d === blocked || d.endsWith(`.${blocked}`));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getHumanDelayMs(pace: ScrapeSettings["pace"], engineConfig?: ScrapeSettings["engineConfig"]): number {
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

const GENERIC_EMAIL_PREFIXES = new Set([
  "hello",
  "hi",
  "info",
  "contact",
  "support",
  "help",
  "sales",
  "team",
  "jobs",
  "careers",
  "hr",
  "privacy",
  "legal",
  "noreply",
  "no-reply",
  "admin",
  "office",
  "press",
  "media",
]);

function isGenericEmail(email: string): boolean {
  const local = email.split("@")[0]?.toLowerCase() || "";
  return GENERIC_EMAIL_PREFIXES.has(local);
}

function extractEmailsFromHtml(html: string): string[] {
  const emailMatches =
    html.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  return Array.from(
    new Set(
      emailMatches
        .map((e) => e.toLowerCase())
        .filter(
          (e) =>
            !e.endsWith(".png") &&
            !e.endsWith(".jpg") &&
            !e.endsWith(".jpeg") &&
            !e.endsWith(".webp") &&
            !e.endsWith(".svg") &&
            !e.includes("example.com") &&
            !e.includes("company.com") &&
            !e.includes("domain.com") &&
            !e.includes("sentry.io") &&
            !e.includes("wixpress.com")
        )
    )
  );
}

function pickBestEmail(emails: string[]): { email: string; isPersonal: boolean } {
  if (!emails.length) return { email: "", isPersonal: false };
  const personal = emails.find((e) => !isGenericEmail(e));
  if (personal) return { email: personal, isPersonal: true };
  return { email: emails[0], isPersonal: false };
}

interface ExtractedDecisionMaker {
  name: string;
  role: string;
  email: string;
  linkedinUrl: string;
}

const DECISION_MAKER_TITLE_RE =
  /founder|co-founder|ceo|cmo|vp|head|director|chief|growth|marketing|brand|product/i;

function extractJsonLdDecisionMaker(html: string): ExtractedDecisionMaker | null {
  const blocks = html.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
  const candidates: ExtractedDecisionMaker[] = [];

  const inspectNode = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      node.forEach(inspectNode);
      return;
    }
    const obj = node as Record<string, unknown>;
    const typeVal = String(obj["@type"] || "").toLowerCase();
    if (typeVal === "person" && typeof obj.name === "string" && obj.name.trim().length > 2) {
      const sameAsList = Array.isArray(obj.sameAs) ? obj.sameAs : [obj.sameAs];
      const linkedin = sameAsList
        .map((v) => String(v || ""))
        .find((v) => /linkedin\.com\/in\//i.test(v)) || "";
      candidates.push({
        name: obj.name.trim().slice(0, 60),
        role: typeof obj.jobTitle === "string" ? obj.jobTitle.trim().slice(0, 60) : "Decision Maker",
        email: typeof obj.email === "string" ? obj.email.replace(/^mailto:/i, "").trim().toLowerCase() : "",
        linkedinUrl: linkedin,
      });
    }
    for (const key of ["founder", "founders", "author", "member", "employees", "@graph"]) {
      if (obj[key]) inspectNode(obj[key]);
    }
  };

  for (const block of blocks) {
    const inner = block.replace(/^<script[^>]*>/i, "").replace(/<\/script>$/i, "").trim();
    if (!inner) continue;
    try {
      inspectNode(JSON.parse(inner));
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }

  if (!candidates.length) return null;
  return (
    candidates.find((c) => DECISION_MAKER_TITLE_RE.test(c.role)) || candidates[0]
  );
}

function extractPainSignals(html: string): {
  adPixels: string[];
  techStack: string[];
  uxGaps: string[];
} {
  const adPixels: string[] = [];
  if (/connect\.facebook\.net|fbq\s*\(/i.test(html)) adPixels.push("Meta Ads");
  if (/googletagmanager\.com\/gtag|googleadservices\.com|AW-[0-9]{6,}/i.test(html)) adPixels.push("Google Ads");
  if (/snap\.licdn\.com|_linkedin_partner_id/i.test(html)) adPixels.push("LinkedIn Ads");
  if (/analytics\.tiktok\.com|ttq\.load/i.test(html)) adPixels.push("TikTok Ads");

  const techStack: string[] = [];
  if (/webflow\.com|w-mod-js|data-wf-site/i.test(html)) techStack.push("Webflow");
  else if (/framer\.com|framerusercontent\.com|__framer/i.test(html)) techStack.push("Framer");
  else if (/cdn\.shopify\.com|Shopify\.theme/i.test(html)) techStack.push("Shopify");
  else if (/wp-content\/|wp-includes\//i.test(html)) techStack.push("WordPress");
  else if (/_next\/static|__NEXT_DATA__/i.test(html)) techStack.push("Next.js");
  if (/js\.hs-scripts\.com|hsforms\.net/i.test(html)) techStack.push("HubSpot");

  const uxGaps: string[] = [];
  if (!/<meta[^>]+name=["']viewport["']/i.test(html)) uxGaps.push("Missing mobile viewport");
  if (!/<meta[^>]+property=["']og:image["']/i.test(html)) uxGaps.push("Missing og:image");
  if (
    !/<meta[^>]+name=["']twitter:card["']/i.test(html) ||
    !/<meta[^>]+property=["']og:title["']/i.test(html)
  ) {
    uxGaps.push("Incomplete social preview tags");
  }
  if (!/<meta[^>]+name=["']description["']/i.test(html)) uxGaps.push("Missing meta description");
  if (!/\/pricing|book\s+a\s+demo|schedule\s+a\s+call|get\s+started/i.test(html)) {
    uxGaps.push("No clear pricing/demo CTA");
  }
  if (!/case[\s_-]*stud|portfolio|testimonials|trusted\s+by|customers|our\s+work/i.test(html)) {
    uxGaps.push("No visible case studies or social proof");
  }

  const legacyImgs = html.match(/<img[^>]+src=["'][^"']+\.(?:png|jpe?g)(?:\?[^"']*)?["']/gi) || [];
  const modernImgs = html.match(/\.(?:webp|avif)(?:\?|"|')|<picture/i) || [];
  if (legacyImgs.length >= 3 && modernImgs.length === 0) {
    uxGaps.push("Unoptimized raster images (no WebP/AVIF)");
  }

  return { adPixels, techStack, uxGaps };
}

async function checkHeroImageWeight(html: string, domain: string): Promise<string> {
  const imgMatches = Array.from(
    html.matchAll(/<img[^>]+src=["']([^"']+)["'][^>]*>/gi)
  ).map((m) => m[1]);
  const ogImgMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i);
  const candidateSrc =
    imgMatches.find((src) => !/favicon|logo|icon|\.svg/i.test(src) && !src.startsWith("data:")) ||
    ogImgMatch?.[1] ||
    "";

  if (!candidateSrc) return "";
  let targetUrl = "";
  try {
    targetUrl = new URL(candidateSrc, `https://${domain}`).toString();
  } catch {
    return "";
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  try {
    const res = await fetch(targetUrl, {
      method: "HEAD",
      signal: controller.signal,
      headers: { "User-Agent": USER_AGENT },
    });
    if (!res.ok) return "";
    const len = Number(res.headers.get("content-length") || 0);
    if (len >= 500_000) {
      const label = len >= 1_000_000 ? `${(len / 1_000_000).toFixed(1)} MB` : `${Math.round(len / 1000)} KB`;
      return `Heavy hero image (${label})`;
    }
    return "";
  } catch {
    return "";
  } finally {
    clearTimeout(timer);
  }
}

interface CompanyCrawlResult {
  emails: string[];
  bestEmail: string;
  hasPersonalEmail: boolean;
  title: string;
  hasViewport: boolean;
  linkedinUrl: string;
  decisionMaker: ExtractedDecisionMaker | null;
  adPixels: string[];
  techStack: string[];
  uxGaps: string[];
}

async function crawlCompanyWebsite(
  domain: string,
  engineConfig?: ScrapeSettings["engineConfig"]
): Promise<CompanyCrawlResult> {
  const empty: CompanyCrawlResult = {
    emails: [],
    bestEmail: "",
    hasPersonalEmail: false,
    title: "",
    hasViewport: true,
    linkedinUrl: "",
    decisionMaker: null,
    adPixels: [],
    techStack: [],
    uxGaps: [],
  };
  if (!domain) return empty;

  const timeoutMs = engineConfig?.crawlTimeoutMs ?? 3500;
  const html = await fetchTextWithTimeout(`https://${domain}`, Math.max(timeoutMs, 4500));
  if (!html) return empty;

  const titleMatch = html.match(/<title[^>]*>([^<]{1,160})<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, " ").trim() : "";
  const hasViewport = /<meta[^>]+name=["']viewport["']/i.test(html);
  const signals = extractPainSignals(html);

  let allEmails = extractEmailsFromHtml(html);
  let decisionMaker = extractJsonLdDecisionMaker(html);
  const companyLiMatch = html.match(/https?:\/\/(?:www\.)?linkedin\.com\/company\/[a-zA-Z0-9_-]+/i);
  const personLiMatch = html.match(/https?:\/\/(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+/i);
  let linkedinUrl = decisionMaker?.linkedinUrl || personLiMatch?.[0] || companyLiMatch?.[0] || "";

  // Multi-page discovery + hero image weight check in parallel
  const initialBest = pickBestEmail(allEmails);
  const needsSubPages = !initialBest.isPersonal || !decisionMaker;
  const [heroWeightGap, subPages] = await Promise.all([
    checkHeroImageWeight(html, domain),
    needsSubPages
      ? Promise.all(
          (engineConfig?.crawlPaths?.length ? engineConfig.crawlPaths : ["/about", "/team", "/contact"]).map((p) =>
            fetchTextWithTimeout(`https://${domain}${p.startsWith("/") ? p : `/${p}`}`, timeoutMs)
          )
        )
      : Promise.resolve([] as string[]),
  ]);

  if (heroWeightGap) {
    signals.uxGaps.unshift(heroWeightGap);
  }

  for (const subHtml of subPages) {
    if (!subHtml) continue;
    allEmails = Array.from(new Set([...allEmails, ...extractEmailsFromHtml(subHtml)]));
    if (!decisionMaker) {
      decisionMaker = extractJsonLdDecisionMaker(subHtml);
    }
    if (!linkedinUrl) {
      const subPersonLi = subHtml.match(/https?:\/\/(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+/i);
      if (subPersonLi) linkedinUrl = subPersonLi[0];
    }
  }

  if (decisionMaker?.email && !allEmails.includes(decisionMaker.email)) {
    allEmails.unshift(decisionMaker.email);
  }
  const best = pickBestEmail(allEmails);

  return {
    emails: allEmails,
    bestEmail: best.email,
    hasPersonalEmail: best.isPersonal,
    title,
    hasViewport,
    linkedinUrl,
    decisionMaker,
    adPixels: signals.adPixels,
    techStack: signals.techStack,
    uxGaps: signals.uxGaps,
  };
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

async function discoverFromJobBoards(
  query: string,
  limit: number,
  engineConfig?: ScrapeSettings["engineConfig"]
): Promise<RawCandidate[]> {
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

  if (engineConfig?.enableRemotive !== false) {
  try {
    const remCat = encodeURIComponent(engineConfig?.remotiveCategory || "design");
    const remotiveUrl = qLower
      ? `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(qLower)}`
      : `https://remotive.com/api/remote-jobs?category=${remCat}`;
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
  }

  if (engineConfig?.enableArbeitnow !== false && candidates.length < limit) {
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
    settings.engineConfig?.enableDnsMxCheck === false ? Promise.resolve(false) : checkDomainMx(base.domain),
  ]);

  const existingEmail = (base.email || "").trim().toLowerCase();
  const shouldKeepExisting =
    existingEmail &&
    base.emailStatus === "verified" &&
    (!isGenericEmail(existingEmail) || !crawl.hasPersonalEmail);

  const email = shouldKeepExisting
    ? existingEmail
    : crawl.bestEmail || existingEmail || (hasMx ? `hello@${base.domain}` : "");
  const emailStatus: LeadEmailStatus = shouldKeepExisting
    ? "verified"
    : crawl.bestEmail
    ? "verified"
    : base.emailStatus === "verified" || base.emailStatus === "inferred"
    ? base.emailStatus
    : hasMx
    ? "inferred"
    : "pending";

  const isPlaceholderName =
    base.name.startsWith("Hiring Lead (") || base.name.startsWith("Team (");
  const resolvedName =
    isPlaceholderName && crawl.decisionMaker?.name ? crawl.decisionMaker.name : base.name;
  const resolvedRole =
    isPlaceholderName && crawl.decisionMaker?.role ? crawl.decisionMaker.role : base.role;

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
    signalParts.push(`Decision maker found: ${crawl.decisionMaker.name} (${crawl.decisionMaker.role}).`);
  } else if (crawl.title) {
    signalParts.push(`Site title: "${crawl.title.slice(0, 60)}".`);
  }

  const cleanBaseNote = stripAutoSignalNotes(base.signalNote);
  const webSignalNote = [cleanBaseNote, ...signalParts].filter(Boolean).join(" ").trim();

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
      hasPersonalEmail: crawl.hasPersonalEmail || (Boolean(email) && !isGenericEmail(email)),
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
    lead.domain || (lead.email && lead.email.includes("@") ? lead.email.split("@")[1] : "");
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
    candidates = await discoverFromJobBoards(effectiveQuery, batchLimit, settings.engineConfig);
  }

  const enriched = [];
  let filteredNoise = 0;
  const minFit = settings.minFitScore || MIN_SCRAPED_FIT_SCORE;
  const excludeList = (settings.excludeKeywords || []).map((k) => k.toLowerCase()).filter(Boolean);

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

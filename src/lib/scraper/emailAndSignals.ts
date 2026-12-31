import { resolveMx } from "node:dns/promises";
import type { ScrapeSettings } from "../leadsDb";
import { GENERIC_EMAIL_PREFIXES, isGenericEmail } from "../emailClassifier";
import { SCRAPER_LIMITS } from "./engineDefaults";
import {
  extractAuthorFromFeed,
  extractAuthorFromSitemap,
  extractAuxEmails,
  inferEmailFromDomainPattern,
} from "./auxSignals";

export { GENERIC_EMAIL_PREFIXES, isGenericEmail };

export const USER_AGENT =
  "Mozilla/5.0 (compatible; AdaptifProspectingBot/1.0; +https://adaptif.co)";

export const BLOCKED_NOISE_DOMAINS = [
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
  "cloudinary.com",
  "imgix.net",
  "cloudfront.net",
  "amazonaws.com",
  "greenhouse.io",
  "lever.co",
  "ashbyhq.com",
  "workable.com",
  "breezy.hr",
  "smartrecruiters.com",
  "bamboohr.com",
  "linkedin.com",
];

export function isBlockedNoiseDomain(
  domain: string,
  engineConfig?: ScrapeSettings["engineConfig"]
): boolean {
  if (!domain || !domain.includes(".")) return true;
  const d = domain.toLowerCase();
  const list =
    Array.isArray(engineConfig?.blockedNoiseDomains) &&
    engineConfig.blockedNoiseDomains.length > 0
      ? [...engineConfig.blockedNoiseDomains, ...BLOCKED_NOISE_DOMAINS]
      : BLOCKED_NOISE_DOMAINS;
  return list.some((blocked) => d === blocked || d.endsWith(`.${blocked}`));
}

export function extractDomain(rawUrl: string): string {
  try {
    const withProto = rawUrl.startsWith("http") ? rawUrl : `https://${rawUrl}`;
    const host = new URL(withProto).hostname.toLowerCase();
    return host.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export async function checkDomainMx(domain: string): Promise<boolean> {
  if (!domain) return false;
  try {
    const records = await resolveMx(domain);
    return Array.isArray(records) && records.length > 0;
  } catch {
    return false;
  }
}

export async function fetchTextWithTimeout(
  url: string,
  timeoutMs: number = SCRAPER_LIMITS.crawlHomeTimeoutMs
): Promise<string> {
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

export async function fetchJsonWithTimeout<T = Record<string, any>>(
  url: string,
  timeoutMs: number = SCRAPER_LIMITS.discoveryTimeoutMs,
  init: RequestInit = {}
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers = {
      "User-Agent": USER_AGENT,
      Accept: "application/json",
      ...(init.headers || {}),
    };
    const res = await fetch(url, {
      ...init,
      headers,
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function extractEmailsFromHtml(html: string): string[] {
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
            !e.endsWith(".gif") &&
            !e.includes("example.com") &&
            !e.includes("company.com") &&
            !e.includes("domain.com") &&
            !e.includes("sentry.io") &&
            !e.includes("wixpress.com") &&
            !e.includes("cloudflare")
        )
    )
  );
}

export function pickBestEmail(
  emails: string[],
  preferredDomain?: string
): { email: string; isPersonal: boolean } {
  if (!emails.length) return { email: "", isPersonal: false };
  const dom = (preferredDomain || "").toLowerCase();
  const onDomain = dom ? emails.filter((e) => e.endsWith(`@${dom}`)) : emails;
  const pool = onDomain.length > 0 ? onDomain : emails;
  const personal = pool.find((e) => !isGenericEmail(e));
  if (personal) return { email: personal, isPersonal: true };
  return { email: pool[0], isPersonal: false };
}

export interface ExtractedDecisionMaker {
  name: string;
  role: string;
  email: string;
  linkedinUrl: string;
}

const DECISION_MAKER_TITLE_RE =
  /founder|co-founder|ceo|cmo|vp|head|director|chief|growth|marketing|brand|product|creative/i;

export function extractJsonLdDecisionMaker(
  html: string
): ExtractedDecisionMaker | null {
  const blocks =
    html.match(
      /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
    ) || [];
  const candidates: ExtractedDecisionMaker[] = [];

  const inspectNode = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      node.forEach(inspectNode);
      return;
    }
    const obj = node as Record<string, unknown>;
    const typeVal = String(obj["@type"] || "").toLowerCase();
    if (
      typeVal === "person" &&
      typeof obj.name === "string" &&
      obj.name.trim().length > 2
    ) {
      const sameAsList = Array.isArray(obj.sameAs) ? obj.sameAs : [obj.sameAs];
      const linkedin =
        sameAsList
          .map((v) => String(v || ""))
          .find((v) => /linkedin\.com\/in\//i.test(v)) || "";
      candidates.push({
        name: obj.name.trim().slice(0, 60),
        role:
          typeof obj.jobTitle === "string"
            ? obj.jobTitle.trim().slice(0, 60)
            : "Decision Maker",
        email:
          typeof obj.email === "string"
            ? obj.email.replace(/^mailto:/i, "").trim().toLowerCase()
            : "",
        linkedinUrl: linkedin,
      });
    }
    for (const key of [
      "founder",
      "founders",
      "author",
      "member",
      "employees",
      "@graph",
    ]) {
      if (obj[key]) inspectNode(obj[key]);
    }
  };

  for (const block of blocks) {
    const inner = block
      .replace(/^<script[^>]*>/i, "")
      .replace(/<\/script>$/i, "")
      .trim();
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

/**
 * Fallback decision-maker extraction for /team and /about pages lacking JSON-LD.
 * Looks for clean two-word personal names paired with leadership titles.
 */
export function extractHtmlDecisionMaker(
  html: string
): ExtractedDecisionMaker | null {
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " \n ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ");

  const re =
    /\b([A-Z][a-z]{1,18}\s+[A-Z][a-z]{1,20})\b\s{0,4}[-,·|–•]?\s{0,4}((?:Co-)?Founder|CEO|CMO|Head of (?:Marketing|Growth|Brand|Design|Product)|VP (?:of )?(?:Marketing|Growth|Brand|Design|Product)|Creative Director|Marketing Director)\b/g;

  const denyFirst = new Set([
    "Privacy",
    "Terms",
    "Cookie",
    "Our",
    "Meet",
    "About",
    "Read",
    "Learn",
    "Book",
    "Contact",
    "Join",
    "View",
  ]);

  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const fullName = m[1].trim();
    const first = fullName.split(/\s+/)[0];
    if (denyFirst.has(first)) continue;
    const liMatch = html.match(
      /https?:\/\/(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+/i
    );
    return {
      name: fullName.slice(0, 60),
      role: m[2].trim().slice(0, 60),
      email: "",
      linkedinUrl: liMatch?.[0] || "",
    };
  }
  return null;
}

export function extractPainSignals(html: string): {
  adPixels: string[];
  techStack: string[];
  uxGaps: string[];
} {
  const adPixels: string[] = [];
  if (/connect\.facebook\.net|fbq\s*\(/i.test(html)) adPixels.push("Meta Ads");
  if (/googletagmanager\.com\/gtag|googleadservices\.com|AW-[0-9]{6,}/i.test(html))
    adPixels.push("Google Ads");
  if (/snap\.licdn\.com|_linkedin_partner_id/i.test(html))
    adPixels.push("LinkedIn Ads");
  if (/analytics\.tiktok\.com|ttq\.load/i.test(html)) adPixels.push("TikTok Ads");

  const techStack: string[] = [];
  if (/webflow\.com|w-mod-js|data-wf-site/i.test(html))
    techStack.push("Webflow");
  else if (/framer\.com|framerusercontent\.com|__framer/i.test(html))
    techStack.push("Framer");
  else if (/cdn\.shopify\.com|Shopify\.theme/i.test(html))
    techStack.push("Shopify");
  else if (/wp-content\/|wp-includes\//i.test(html))
    techStack.push("WordPress");
  else if (/_next\/static|__NEXT_DATA__/i.test(html))
    techStack.push("Next.js");
  if (/js\.hs-scripts\.com|hsforms\.net/i.test(html)) techStack.push("HubSpot");

  const uxGaps: string[] = [];
  if (!/<meta[^>]+name=["']viewport["']/i.test(html))
    uxGaps.push("Missing mobile viewport");
  if (!/<meta[^>]+property=["']og:image["']/i.test(html))
    uxGaps.push("Missing og:image");
  if (
    !/<meta[^>]+name=["']twitter:card["']/i.test(html) ||
    !/<meta[^>]+property=["']og:title["']/i.test(html)
  ) {
    uxGaps.push("Incomplete social preview tags");
  }
  if (!/<meta[^>]+name=["']description["']/i.test(html))
    uxGaps.push("Missing meta description");
  if (!/\/pricing|book\s+a\s+demo|schedule\s+a\s+call|get\s+started/i.test(html)) {
    uxGaps.push("No clear pricing/demo CTA");
  }
  if (
    !/case[\s_-]*stud|portfolio|testimonials|trusted\s+by|customers|our\s+work/i.test(
      html
    )
  ) {
    uxGaps.push("No visible case studies or social proof");
  }

  const legacyImgs =
    html.match(/<img[^>]+src=["'][^"']+\.(?:png|jpe?g)(?:\?[^"']*)?["']/gi) ||
    [];
  const modernImgs = html.match(/\.(?:webp|avif)(?:\?|"|')|<picture/i) || [];
  if (legacyImgs.length >= 3 && modernImgs.length === 0) {
    uxGaps.push("Unoptimized raster images (no WebP/AVIF)");
  }

  return { adPixels, techStack, uxGaps };
}

export async function checkHeroImageWeight(
  html: string,
  domain: string
): Promise<string> {
  const imgMatches = Array.from(
    html.matchAll(/<img[^>]+src=["']([^"']+)["'][^>]*>/gi)
  ).map((m) => m[1]);
  const ogImgMatch = html.match(
    /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i
  );
  const candidateSrc =
    imgMatches.find(
      (src) => !/favicon|logo|icon|\.svg/i.test(src) && !src.startsWith("data:")
    ) ||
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
  const timer = setTimeout(() => controller.abort(), SCRAPER_LIMITS.heroHeadTimeoutMs);
  try {
    const res = await fetch(targetUrl, {
      method: "HEAD",
      signal: controller.signal,
      headers: { "User-Agent": USER_AGENT },
    });
    if (!res.ok) return "";
    const len = Number(res.headers.get("content-length") || 0);
    if (len >= 500_000) {
      const label =
        len >= 1_000_000
          ? `${(len / 1_000_000).toFixed(1)} MB`
          : `${Math.round(len / 1000)} KB`;
      return `Heavy hero image (${label})`;
    }
    return "";
  } catch {
    return "";
  } finally {
    clearTimeout(timer);
  }
}

export interface CompanyCrawlResult {
  emails: string[];
  bestEmail: string;
  hasPersonalEmail: boolean;
  emailOrigin: "personal_site" | "pattern_inferred" | "generic_site" | "none";
  authorSource: "json_ld" | "team_html" | "rss_feed" | "sitemap" | "none";
  title: string;
  hasViewport: boolean;
  linkedinUrl: string;
  decisionMaker: ExtractedDecisionMaker | null;
  adPixels: string[];
  techStack: string[];
  uxGaps: string[];
}

export async function crawlCompanyWebsite(
  domain: string,
  engineConfig?: ScrapeSettings["engineConfig"]
): Promise<CompanyCrawlResult> {
  const empty: CompanyCrawlResult = {
    emails: [],
    bestEmail: "",
    hasPersonalEmail: false,
    emailOrigin: "none",
    authorSource: "none",
    title: "",
    hasViewport: true,
    linkedinUrl: "",
    decisionMaker: null,
    adPixels: [],
    techStack: [],
    uxGaps: [],
  };
  if (!domain) return empty;

  const timeoutMs = engineConfig?.crawlTimeoutMs ?? SCRAPER_LIMITS.crawlSubpageTimeoutMs;
  const html = await fetchTextWithTimeout(
    `https://${domain}`,
    Math.min(Math.max(timeoutMs, SCRAPER_LIMITS.crawlSubpageTimeoutMs), SCRAPER_LIMITS.crawlHomeTimeoutMs)
  );
  if (!html) return empty;

  const titleMatch = html.match(/<title[^>]*>([^<]{1,160})<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, " ").trim() : "";
  const hasViewport = /<meta[^>]+name=["']viewport["']/i.test(html);
  const signals = extractPainSignals(html);

  let allEmails = extractEmailsFromHtml(html);
  let authorSource: CompanyCrawlResult["authorSource"] = "none";
  let decisionMaker = extractJsonLdDecisionMaker(html);
  if (decisionMaker) {
    authorSource = "json_ld";
  } else {
    decisionMaker = extractHtmlDecisionMaker(html);
    if (decisionMaker) authorSource = "team_html";
  }
  const companyLiMatch = html.match(
    /https?:\/\/(?:www\.)?linkedin\.com\/company\/[a-zA-Z0-9_-]+/i
  );
  const personLiMatch = html.match(
    /https?:\/\/(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+/i
  );
  let linkedinUrl =
    decisionMaker?.linkedinUrl ||
    personLiMatch?.[0] ||
    companyLiMatch?.[0] ||
    "";

  const initialBest = pickBestEmail(allEmails, domain);
  const needsSubPages = !initialBest.isPersonal || !decisionMaker;
  const auxTimeout = Math.min(timeoutMs, SCRAPER_LIMITS.crawlAuxTimeoutMs);
  const [heroWeightGap, subPages, auxEmails, feedAuthor, sitemapAuthor] =
    await Promise.all([
      checkHeroImageWeight(html, domain),
      needsSubPages
        ? Promise.all(
            (engineConfig?.crawlPaths?.length
              ? engineConfig.crawlPaths
              : ["/about", "/team", "/contact"]
            ).map((p) =>
              fetchTextWithTimeout(
                `https://${domain}${p.startsWith("/") ? p : `/${p}`}`,
                timeoutMs
              )
            )
          )
        : Promise.resolve([] as string[]),
      needsSubPages
        ? extractAuxEmails(domain, auxTimeout)
        : Promise.resolve([] as string[]),
      !decisionMaker
        ? extractAuthorFromFeed(domain, auxTimeout)
        : Promise.resolve(null),
      !decisionMaker
        ? extractAuthorFromSitemap(domain, auxTimeout)
        : Promise.resolve(null),
    ]);

  if (heroWeightGap) {
    signals.uxGaps.unshift(heroWeightGap);
  }

  for (const subHtml of subPages) {
    if (!subHtml) continue;
    allEmails = Array.from(
      new Set([...allEmails, ...extractEmailsFromHtml(subHtml)])
    );
    if (!decisionMaker) {
      const ld = extractJsonLdDecisionMaker(subHtml);
      if (ld) {
        decisionMaker = ld;
        authorSource = "json_ld";
      } else {
        const tm = extractHtmlDecisionMaker(subHtml);
        if (tm) {
          decisionMaker = tm;
          authorSource = "team_html";
        }
      }
    }
    if (!linkedinUrl) {
      const subPersonLi = subHtml.match(
        /https?:\/\/(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+/i
      );
      if (subPersonLi) linkedinUrl = subPersonLi[0];
    }
  }

  if (auxEmails.length) {
    allEmails = Array.from(new Set([...allEmails, ...auxEmails]));
  }
  if (!decisionMaker && feedAuthor) {
    decisionMaker = feedAuthor;
    authorSource = "rss_feed";
  } else if (!decisionMaker && sitemapAuthor) {
    decisionMaker = sitemapAuthor;
    authorSource = "sitemap";
  }

  if (decisionMaker?.email && !allEmails.includes(decisionMaker.email)) {
    allEmails.unshift(decisionMaker.email);
  }

  let best = pickBestEmail(allEmails, domain);
  let emailOrigin: CompanyCrawlResult["emailOrigin"] = best.email
    ? best.isPersonal
      ? "personal_site"
      : "generic_site"
    : "none";

  // Experiment: infer decision maker email ONLY when domain pattern is proven by an existing personal email
  if (!best.isPersonal && decisionMaker?.name) {
    const inferred = inferEmailFromDomainPattern(
      decisionMaker.name,
      domain,
      allEmails
    );
    if (inferred) {
      allEmails.unshift(inferred.email);
      best = { email: inferred.email, isPersonal: false };
      emailOrigin = "pattern_inferred";
    }
  }

  return {
    emails: allEmails,
    bestEmail: best.email,
    hasPersonalEmail: best.isPersonal,
    emailOrigin,
    authorSource,
    title,
    hasViewport,
    linkedinUrl,
    decisionMaker,
    adPixels: signals.adPixels,
    techStack: signals.techStack,
    uxGaps: signals.uxGaps,
  };
}

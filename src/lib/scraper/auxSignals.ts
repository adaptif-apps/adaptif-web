// Auxiliary discovery signals: RSS/Atom author harvesting, sitemap author slugs,
// security.txt / legal page emails, and domain email-pattern inference.
import { isGenericEmail } from "../emailClassifier";
import {
  extractEmailsFromHtml,
  fetchTextWithTimeout,
  type ExtractedDecisionMaker,
} from "./emailAndSignals";

const GENERIC_AUTHOR_WORDS = new Set([
  "admin",
  "administrator",
  "editor",
  "editorial",
  "team",
  "staff",
  "marketing",
  "growth",
  "content",
  "company",
  "support",
  "info",
  "hello",
  "news",
  "press",
  "guest",
  "author",
  "writer",
  "blog",
  "noreply",
]);

function isValidFullName(raw: string): boolean {
  const clean = String(raw || "").trim();
  if (!clean || clean.length < 5 || clean.length > 48) return false;
  const parts = clean.split(/\s+/);
  if (parts.length < 2 || parts.length > 3) return false;
  if (parts.some((p) => !/^[A-Z][a-zA-Z'-]{1,20}$/.test(p))) return false;
  const lower = clean.toLowerCase();
  return !parts.some((p) => GENERIC_AUTHOR_WORDS.has(p.toLowerCase())) && !lower.includes("team");
}

function titleCaseSlug(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

/**
 * Checks common RSS/Atom feed endpoints for real human author names.
 */
export async function extractAuthorFromFeed(
  domain: string,
  timeoutMs = 2500
): Promise<ExtractedDecisionMaker | null> {
  const paths = ["/feed.xml", "/rss.xml", "/feed"];
  const results = await Promise.all(
    paths.map((p) => fetchTextWithTimeout(`https://${domain}${p}`, timeoutMs))
  );
  for (const xml of results) {
    if (!xml || !/<(rss|feed|channel)\b/i.test(xml)) continue;
    const authorMatches = [
      ...xml.matchAll(/<dc:creator>(?:<!\[CDATA\[)?([^<\]]{3,50})(?:\]\]>)?<\/dc:creator>/gi),
      ...xml.matchAll(/<author>\s*(?:<name>)?(?:<!\[CDATA\[)?([^<\]]{3,50})(?:\]\]>)?/gi),
    ];
    for (const m of authorMatches) {
      const candidate = String(m[1] || "").replace(/.*\(([^)]+)\).*/, "$1").trim();
      if (isValidFullName(candidate)) {
        return {
          name: candidate,
          role: "Author / Team Lead",
          email: "",
          linkedinUrl: "",
        };
      }
    }
  }
  return null;
}

/**
 * Checks /sitemap.xml for /author/first-last URL slugs.
 */
export async function extractAuthorFromSitemap(
  domain: string,
  timeoutMs = 2500
): Promise<ExtractedDecisionMaker | null> {
  const xml = await fetchTextWithTimeout(`https://${domain}/sitemap.xml`, timeoutMs);
  if (!xml || !/<loc>/i.test(xml)) return null;
  const matches = xml.matchAll(/\/author\/([a-z]{2,18}-[a-z]{2,22})\/?</gi);
  for (const m of matches) {
    const fullName = titleCaseSlug(m[1]);
    if (isValidFullName(fullName)) {
      return {
        name: fullName,
        role: "Author / Team Lead",
        email: "",
        linkedinUrl: "",
      };
    }
  }
  return null;
}

/**
 * Checks /.well-known/security.txt, /privacy, and /terms for direct contact emails.
 */
export async function extractAuxEmails(
  domain: string,
  timeoutMs = 2500
): Promise<string[]> {
  const paths = ["/.well-known/security.txt", "/privacy", "/terms"];
  const pages = await Promise.all(
    paths.map((p) => fetchTextWithTimeout(`https://${domain}${p}`, timeoutMs))
  );
  const found = new Set<string>();
  for (const body of pages) {
    if (!body) continue;
    for (const email of extractEmailsFromHtml(body)) {
      found.add(email);
    }
  }
  return Array.from(found);
}

/**
 * Infers a decision maker's email ONLY when another real personal email on the
 * same domain reveals the company's naming convention.
 * Always marked as inferred (never verified).
 */
export function inferEmailFromDomainPattern(
  fullName: string,
  domain: string,
  knownEmails: string[]
): { email: string; pattern: string } | null {
  if (!isValidFullName(fullName) || !domain) return null;
  const parts = fullName.trim().toLowerCase().split(/\s+/);
  const first = parts[0].replace(/[^a-z]/g, "");
  const last = parts[parts.length - 1].replace(/[^a-z]/g, "");
  if (!first || !last) return null;

  const dom = domain.toLowerCase();
  const samplePersonal = (knownEmails || []).find(
    (e) => e.toLowerCase().endsWith(`@${dom}`) && !isGenericEmail(e)
  );
  if (!samplePersonal) return null;

  const local = samplePersonal.split("@")[0].toLowerCase();
  let pattern = "";
  let email = "";

  if (local.includes(".")) {
    const [a, b] = local.split(".");
    if (a.length === 1 && b.length >= 2) {
      pattern = "f.last@";
      email = `${first[0]}.${last}@${dom}`;
    } else if (a.length >= 2 && b.length >= 2) {
      pattern = "first.last@";
      email = `${first}.${last}@${dom}`;
    }
  } else if (local.includes("_")) {
    pattern = "first_last@";
    email = `${first}_${last}@${dom}`;
  } else if (local.length >= 2 && local.length <= 12) {
    pattern = "first@";
    email = `${first}@${dom}`;
  }

  if (!email) return null;
  if (knownEmails.map((e) => e.toLowerCase()).includes(email)) return null;
  return { email, pattern };
}

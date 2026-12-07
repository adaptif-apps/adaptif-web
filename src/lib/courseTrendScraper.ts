export interface ScrapedTrendSignal {
  title: string;
  url: string;
  snippet: string;
  platform: string;
  metricBadge: string;
}

const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function unwrapDuckDuckGoUrl(rawHref: string): string {
  try {
    const clean = rawHref.startsWith("//") ? `https:${rawHref}` : rawHref;
    const u = new URL(clean);
    const uddg = u.searchParams.get("uddg");
    if (uddg) return decodeURIComponent(uddg);
    return clean;
  } catch {
    return rawHref;
  }
}

export async function scrapeDuckDuckGo(
  query: string,
  defaultPlatform: string,
  limit = 6
): Promise<ScrapedTrendSignal[]> {
  try {
    const res = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
      headers: {
        "User-Agent": BROWSER_UA,
        "Accept-Language": "en-US,en;q=0.9"
      },
      signal: AbortSignal.timeout(9000)
    });
    if (!res.ok) return [];
    const html = await res.text();

    const results: ScrapedTrendSignal[] = [];
    const blockRegex =
      /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>|<div[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/div>)?/gi;

    let match: RegExpExecArray | null;
    while ((match = blockRegex.exec(html)) !== null && results.length < limit) {
      const url = unwrapDuckDuckGoUrl(decodeHtmlEntities(match[1] || ""));
      const title = decodeHtmlEntities((match[2] || "").replace(/<[^>]+>/g, ""));
      const snippet = decodeHtmlEntities(((match[3] || match[4] || "")).replace(/<[^>]+>/g, ""));

      if (!url.startsWith("http") || !title) continue;

      let platform = defaultPlatform;
      try {
        const host = new URL(url).hostname.replace(/^www\./, "");
        if (host.includes("udemy.com")) platform = "Udemy";
        else if (host.includes("coursera.org")) platform = "Coursera";
        else if (host.includes("domestika.org")) platform = "Domestika";
        else if (host.includes("gumroad.com")) platform = "Gumroad";
        else if (host.includes("producthunt.com")) platform = "Product Hunt";
        else if (host.includes("youtube.com") || host.includes("youtu.be")) platform = "YouTube";
        else if (host.includes("maven.com")) platform = "Maven";
      } catch {}

      const isBestseller = /bestseller|best[\s-]?seller|top[\s-]?rated|most popular/i.test(
        `${title} ${snippet}`
      );

      results.push({
        title,
        url,
        snippet,
        platform,
        metricBadge: isBestseller ? `${platform} Bestseller Signal` : `${platform} Search Signal`
      });
    }
    return results;
  } catch {
    return [];
  }
}

function collectYoutubeVideoRenderers(node: any, out: any[]) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) collectYoutubeVideoRenderers(item, out);
    return;
  }
  if (node.videoRenderer && node.videoRenderer.videoId) {
    out.push(node.videoRenderer);
    return;
  }
  for (const key of Object.keys(node)) {
    collectYoutubeVideoRenderers(node[key], out);
  }
}

export async function scrapeYoutubeSearch(niche: string, limit = 6): Promise<ScrapedTrendSignal[]> {
  try {
    const query = `${niche} course tutorial`;
    const res = await fetch(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
      {
        headers: {
          "User-Agent": BROWSER_UA,
          "Accept-Language": "en-US,en;q=0.9"
        },
        signal: AbortSignal.timeout(9000)
      }
    );
    if (!res.ok) return [];
    const html = await res.text();

    const marker = "var ytInitialData = ";
    const startIdx = html.indexOf(marker);
    if (startIdx === -1) return [];
    const jsonStart = startIdx + marker.length;
    const jsonEnd = html.indexOf(";</script>", jsonStart);
    if (jsonEnd === -1) return [];

    const data = JSON.parse(html.slice(jsonStart, jsonEnd));
    const renderers: any[] = [];
    collectYoutubeVideoRenderers(data, renderers);

    const results: ScrapedTrendSignal[] = [];
    for (const v of renderers) {
      if (results.length >= limit) break;
      const videoId = v.videoId;
      const title =
        v.title?.runs?.map((r: any) => r.text).join("") ||
        v.title?.simpleText ||
        "";
      if (!videoId || !title) continue;

      const views =
        v.shortViewCountText?.simpleText ||
        v.viewCountText?.simpleText ||
        "";
      const published = v.publishedTimeText?.simpleText || "";
      const channel =
        v.ownerText?.runs?.[0]?.text ||
        v.longBylineText?.runs?.[0]?.text ||
        "YouTube Creator";
      const snippetDesc =
        v.detailedMetadataSnippets?.[0]?.snippetText?.runs
          ?.map((r: any) => r.text)
          .join("") || "";

      const metaParts = [channel, views, published].filter(Boolean).join(" | ");
      results.push({
        title,
        url: `https://www.youtube.com/watch?v=${videoId}`,
        snippet: snippetDesc ? `${metaParts}: ${snippetDesc}` : metaParts,
        platform: "YouTube",
        metricBadge: views ? `YouTube ${views}` : "YouTube Trending"
      });
    }
    return results;
  } catch {
    return [];
  }
}

export async function scrapeCourseMarketTrends(params: {
  niche: string;
  platform: string;
}): Promise<ScrapedTrendSignal[]> {
  const { niche, platform } = params;
  const tasks: Promise<ScrapedTrendSignal[]>[] = [];

  if (platform === "udemy") {
    tasks.push(scrapeDuckDuckGo(`site:udemy.com/course ${niche} bestseller`, "Udemy", 6));
    tasks.push(scrapeDuckDuckGo(`site:coursera.org ${niche} course`, "Coursera", 4));
  } else if (platform === "creator") {
    tasks.push(scrapeDuckDuckGo(`site:gumroad.com ${niche} course OR guide OR playbook`, "Gumroad", 5));
    tasks.push(scrapeDuckDuckGo(`site:producthunt.com ${niche}`, "Product Hunt", 4));
    tasks.push(scrapeDuckDuckGo(`${niche} digital product OR cohort course`, "Creator Web", 4));
  } else if (platform === "youtube") {
    tasks.push(scrapeYoutubeSearch(niche, 8));
  } else {
    tasks.push(scrapeYoutubeSearch(niche, 5));
    tasks.push(scrapeDuckDuckGo(`site:udemy.com/course ${niche}`, "Udemy", 4));
    tasks.push(scrapeDuckDuckGo(`site:gumroad.com ${niche} guide OR course`, "Gumroad", 3));
    tasks.push(scrapeDuckDuckGo(`${niche} best selling online course`, "Web", 4));
  }

  const settled = await Promise.allSettled(tasks);
  const combined: ScrapedTrendSignal[] = [];
  const seenUrls = new Set<string>();

  for (const res of settled) {
    if (res.status !== "fulfilled") continue;
    for (const item of res.value) {
      if (!seenUrls.has(item.url)) {
        seenUrls.add(item.url);
        combined.push(item);
      }
    }
  }

  return combined;
}

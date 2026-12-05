import fs from "node:fs";
import puppeteer from "puppeteer-core";
import sharp from "sharp";
import { put } from "@vercel/blob";

export interface DeepScrapeResult {
  url: string;
  title: string;
  description: string;
  structuredText: string;
  engine: "puppeteer" | "fetch";
  screenshotUrl?: string;
  screenshotError?: string;
}

const CHROMIUM_CANDIDATES = [
  process.env.PUPPETEER_EXECUTABLE_PATH,
  process.env.CHROME_EXECUTABLE_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/usr/bin/google-chrome",
].filter((p): p is string => Boolean(p && p.trim()));

export function findChromiumExecutable(): string | null {
  for (const candidate of CHROMIUM_CANDIDATES) {
    try {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    } catch {
      // Ignore permission errors
    }
  }
  return null;
}

function stripHtmlToStructuredText(html: string): { title: string; description: string; text: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = (titleMatch?.[1] || "").replace(/\s+/g, " ").trim();

  const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i);
  const description = (descMatch?.[1] || "").trim();

  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<(h[1-6]|p|li|tr|section|article|div|br)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return { title, description, text: cleaned.slice(0, 16000) };
}

async function storeScreenshotBuffer(pngBuffer: Buffer, slugHint = "ui-capture"): Promise<string> {
  const webpBuffer = await sharp(pngBuffer)
    .webp({ quality: 88, effort: 4 })
    .toBuffer();

  const token = process.env.BLOB_READ_WRITE_TOKEN || import.meta.env.BLOB_READ_WRITE_TOKEN;
  if (token) {
    const safeSlug = slugHint.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 48) || "ui-capture";
    const pathname = `academy/captures/${Date.now()}-${safeSlug}.webp`;
    const blob = await put(pathname, webpBuffer, {
      access: "public",
      token,
      contentType: "image/webp",
    });
    return blob.url;
  }

  return `data:image/webp;base64,${webpBuffer.toString("base64")}`;
}

export async function scrapeAndCaptureUrl(options: {
  url: string;
  captureScreenshot?: boolean;
  selector?: string;
  fullPage?: boolean;
  viewport?: "desktop" | "mobile";
}): Promise<DeepScrapeResult> {
  const { url, captureScreenshot = false, selector, fullPage = false, viewport = "desktop" } = options;
  const executablePath = findChromiumExecutable();

  if (executablePath) {
    let browser: Awaited<ReturnType<typeof puppeteer.launch>> | null = null;
    try {
      browser = await puppeteer.launch({
        executablePath,
        headless: true,
        args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
      });

      const page = await browser.newPage();
      await page.setViewport(
        viewport === "mobile"
          ? { width: 390, height: 844, deviceScaleFactor: 2 }
          : { width: 1440, height: 900, deviceScaleFactor: 2 }
      );
      await page.setUserAgent(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
      );

      await page.goto(url, { waitUntil: "networkidle2", timeout: 22000 }).catch(async () => {
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15000 });
      });

      await new Promise((r) => setTimeout(r, 700));

      const extracted = await page.evaluate(() => {
        const title = document.title || "";
        const desc =
          document.querySelector('meta[name="description"]')?.getAttribute("content") || "";

        const blocks: string[] = [];
        const nodes = document.querySelectorAll("h1, h2, h3, h4, p, li, pre, code, blockquote");
        const seen = new Set<string>();
        nodes.forEach((el) => {
          const tag = el.tagName.toLowerCase();
          const txt = (el.textContent || "").replace(/\s+/g, " ").trim();
          if (!txt || txt.length < 3 || seen.has(txt)) return;
          seen.add(txt);
          if (tag.startsWith("h")) {
            blocks.push(`\n[${tag.toUpperCase()}] ${txt}`);
          } else if (tag === "li") {
            blocks.push(`- ${txt}`);
          } else if (tag === "pre" || tag === "code") {
            blocks.push(`\`${txt.slice(0, 400)}\``);
          } else {
            blocks.push(txt);
          }
        });

        return {
          title,
          description: desc,
          text: blocks.join("\n").slice(0, 16000),
        };
      });

      let screenshotUrl: string | undefined;
      let screenshotError: string | undefined;

      if (captureScreenshot) {
        try {
          let pngRaw: Uint8Array | Buffer;
          if (selector && selector.trim()) {
            const target = await page.$(selector.trim());
            if (target) {
              pngRaw = await target.screenshot({ type: "png" });
            } else {
              pngRaw = await page.screenshot({ type: "png", fullPage });
            }
          } else {
            pngRaw = await page.screenshot({ type: "png", fullPage });
          }

          const hostname = new URL(url).hostname;
          screenshotUrl = await storeScreenshotBuffer(Buffer.from(pngRaw), hostname);
        } catch (err: any) {
          screenshotError = err?.message || "Screenshot capture failed";
        }
      }

      return {
        url,
        title: extracted.title,
        description: extracted.description,
        structuredText: extracted.text,
        engine: "puppeteer",
        ...(screenshotUrl ? { screenshotUrl } : {}),
        ...(screenshotError ? { screenshotError } : {}),
      };
    } catch (err: any) {
      // Fall through to HTTP fetch fallback below
      console.warn("[courseScraper] Puppeteer scrape failed, falling back to fetch:", err?.message);
    } finally {
      if (browser) {
        await browser.close().catch(() => {});
      }
    }
  }

  // Fallback: enhanced HTTP fetch
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; AdaptifCourseBot/2.0)" },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`);
  }
  const html = await res.text();
  const parsed = stripHtmlToStructuredText(html);

  return {
    url,
    title: parsed.title,
    description: parsed.description,
    structuredText: parsed.text,
    engine: "fetch",
    ...(captureScreenshot
      ? { screenshotError: "Chromium executable not found in this runtime; text scraping succeeded via HTTP fetch." }
      : {}),
  };
}

import type { APIRoute } from "astro";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { createStudioSessionToken, hasValidStudioSession } from "../../../lib/studioAuth";

export const prerender = false;

const CACHE_DIR = path.resolve(process.cwd(), ".cache/hero-previews");
const ALLOWED_PREFIXES = ["/academy/courses/", "/academy/guides/", "/blog/"];

// Deduplicate concurrent captures for the same key+version
const inFlight = new Map<string, Promise<Buffer>>();

function isSafePath(p: string): boolean {
  if (!p || !p.startsWith("/")) return false;
  if (p.includes("..") || p.includes("://") || p.includes("\\")) return false;
  return ALLOWED_PREFIXES.some((prefix) => p.startsWith(prefix));
}

function getCachePaths(cleanPath: string) {
  const hash = crypto.createHash("sha1").update(cleanPath).digest("hex").slice(0, 12);
  const safe = cleanPath.replace(/[^a-zA-Z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
  const base = path.join(CACHE_DIR, `${safe}-${hash}`);
  return { imgPath: `${base}.jpg`, metaPath: `${base}.json` };
}

async function captureHeroJpeg(targetUrl: string): Promise<Buffer> {
  const pw = await import("playwright");
  const browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
  try {
    const parsedUrl = new URL(targetUrl);
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1,
    });
    // Authorize internal preview capture of draft Course Landings, Guides, and Blog Posts
    await context.addCookies([
      {
        name: "adaptif_studio_session",
        value: createStudioSessionToken(),
        url: parsedUrl.origin,
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);
    const page = await context.newPage();
    const sep = targetUrl.includes("?") ? "&" : "?";
    const previewUrl = `${targetUrl}${sep}preview=1&embed=1`;
    await page.goto(previewUrl, { waitUntil: "networkidle", timeout: 20000 });
    await page.addStyleTag({
      content: `
        #adaptif-whatsapp-fab, .wa-fab,
        #adaptif-chat-widget, .whatsapp-float, .wa-float, [data-floating-widget],
        .academy-draft-badge, #academy-edit-bar, .astro-dev-toolbar,
        .cf-edit-bar, #cf-edit-bar, #cf-preview-bar, .cf-preview-bar,
        .gd-preview-bar, #gd-edit-bar, .guide-preview-bar,
        .slide-edit-bar {
          display: none !important;
          visibility: hidden !important;
        }
      `,
    });
    await page.waitForTimeout(350);
    const buf = await page.screenshot({ type: "jpeg", quality: 84, fullPage: false });
    return Buffer.from(buf);
  } finally {
    await browser.close();
  }
}

export const GET: APIRoute = async ({ url, cookies }) => {
  if (!hasValidStudioSession(cookies)) {
    return new Response("Unauthorized", { status: 401 });
  }

  const rawPath = (url.searchParams.get("path") || "").trim();
  const cleanPath = rawPath.split("?")[0].split("#")[0];
  const version = (url.searchParams.get("v") || "1").trim().slice(0, 80);

  if (!isSafePath(cleanPath)) {
    return new Response("Invalid preview path", { status: 400 });
  }

  const { imgPath, metaPath } = getCachePaths(cleanPath);

  try {
    const [metaRaw, imgBuf] = await Promise.all([
      fs.readFile(metaPath, "utf8"),
      fs.readFile(imgPath),
    ]);
    const meta = JSON.parse(metaRaw);
    if (meta && meta.version === version && imgBuf.length > 0) {
      return new Response(new Uint8Array(imgBuf), {
        status: 200,
        headers: {
          "Content-Type": "image/jpeg",
          "Cache-Control": "public, max-age=31536000, immutable",
          "X-Preview-Cache": "HIT",
        },
      });
    }
  } catch {
    // Cache miss or stale version; fall through to capture
  }

  const flightKey = `${cleanPath}::${version}`;
  let capturePromise = inFlight.get(flightKey);
  if (!capturePromise) {
    const origin = url.origin;
    const targetUrl = `${origin}${cleanPath}`;
    capturePromise = captureHeroJpeg(targetUrl).then(async (buf) => {
      await fs.mkdir(CACHE_DIR, { recursive: true });
      await Promise.all([
        fs.writeFile(imgPath, buf),
        fs.writeFile(
          metaPath,
          JSON.stringify({ version, path: cleanPath, capturedAt: new Date().toISOString() }),
          "utf8"
        ),
      ]);
      return buf;
    });
    inFlight.set(flightKey, capturePromise);
    capturePromise.finally(() => inFlight.delete(flightKey));
  }

  try {
    const freshBuf = await capturePromise;
    return new Response(new Uint8Array(freshBuf), {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Preview-Cache": "MISS",
      },
    });
  } catch (err) {
    console.warn("[preview-snapshot] capture failed:", err);
    // If a stale image exists, serve it rather than failing completely
    try {
      const stale = await fs.readFile(imgPath);
      if (stale.length > 0) {
        return new Response(new Uint8Array(stale), {
          status: 200,
          headers: {
            "Content-Type": "image/jpeg",
            "Cache-Control": "no-store",
            "X-Preview-Cache": "STALE",
          },
        });
      }
    } catch {
      // No stale cache either
    }
    return new Response("Preview unavailable", { status: 404 });
  }
};

// Single source of truth for Adaptif Leads scrape engine defaults
// (shared by leadsDb.ts, scraper/discovery.ts, EngineModal.astro, and leadsApp.js).

export const DEFAULT_REMOTIVE_CATEGORIES: string[] = [
  "design",
  "marketing",
  "product",
];

export const SCRAPER_LIMITS = {
  maxBatchPerRun: 15,
  defaultBatchSize: 8,
  enrichmentConcurrency: 4,
  bulkScanConcurrency: 3,
  discoveryTimeoutMs: 7000,
  crawlHomeTimeoutMs: 4000,
  crawlSubpageTimeoutMs: 3000,
  crawlAuxTimeoutMs: 2200,
  heroHeadTimeoutMs: 1500,
  humanDelayMinMs: 250,
  humanDelayMaxMs: 600,
  safeDelayMinMs: 600,
  safeDelayMaxMs: 1200,
} as const;

export const DEFAULT_TARGET_ROLE_KEYWORDS: string[] = [
  "design",
  "designer",
  "ui/ux",
  "ux",
  "ui",
  "brand",
  "creative",
  "marketing",
  "growth",
  "conversion",
  "cro",
  "webflow",
  "framer",
  "art director",
  "visual",
  "product design",
  "content",
  "demand gen",
];

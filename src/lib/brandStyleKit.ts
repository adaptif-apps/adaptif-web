import tokensCssRaw from "../styles/tokens.css?raw";
import globalCssRaw from "../styles/global.css?raw";
import styleRegistryRaw from "../styles/STYLE_REGISTRY.md?raw";

const GOOGLE_FONTS_IMPORT = [
  '@import url("https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Roboto:wght@400;500;700&display=swap");',
].join("\n");

function computeShortHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function stripLocalImports(css: string): string {
  return css
    .split("\n")
    .filter((line) => {
      const trimmed = line.trim();
      return !(
        trimmed.startsWith('@import "@fontsource/') ||
        trimmed.startsWith("@import '@fontsource/") ||
        trimmed === '@import "./tokens.css";' ||
        trimmed === "@import './tokens.css';"
      );
    })
    .join("\n")
    .trimStart();
}

function parseRootVariables(css: string): Record<string, string> {
  const vars: Record<string, string> = {};
  const rootMatch = css.match(/:root\s*\{([\s\S]*?)\}/);
  if (!rootMatch) return vars;
  const body = rootMatch[1].replace(/\/\*[\s\S]*?\*\//g, "");
  const declRegex = /(--[a-zA-Z0-9_-]+)\s*:\s*([^;]+);/g;
  let match: RegExpExecArray | null;
  while ((match = declRegex.exec(body)) !== null) {
    const key = match[1].trim();
    const val = match[2].replace(/\s+/g, " ").trim();
    vars[key] = val;
  }
  return vars;
}

function groupTokens(vars: Record<string, string>): Record<string, Record<string, string>> {
  const groups: Record<string, Record<string, string>> = {
    colors: {},
    glass: {},
    borders: {},
    shadows: {},
    typography: {},
    layout: {},
    radii: {},
    motion: {},
    effects: {},
    other: {},
  };

  for (const [key, value] of Object.entries(vars)) {
    if (key.startsWith("--color-")) groups.colors[key] = value;
    else if (key.startsWith("--glass-")) groups.glass[key] = value;
    else if (key.startsWith("--border-")) groups.borders[key] = value;
    else if (key.startsWith("--shadow-")) groups.shadows[key] = value;
    else if (key.startsWith("--font-")) groups.typography[key] = value;
    else if (key.startsWith("--container-") || key.startsWith("--header-")) groups.layout[key] = value;
    else if (key.startsWith("--radius-")) groups.radii[key] = value;
    else if (key.startsWith("--ease-") || key.startsWith("--duration-")) groups.motion[key] = value;
    else if (
      key.startsWith("--surface-") ||
      key.startsWith("--ink-") ||
      key.startsWith("--line-") ||
      key.endsWith("-surface")
    ) {
      groups.semantic = groups.semantic || {};
      groups.semantic[key] = value;
    } else if (key.startsWith("--beam-") || key.startsWith("--flare-") || key.startsWith("--field-glow-")) {
      groups.effects[key] = value;
    } else {
      groups.other[key] = value;
    }
  }

  return Object.fromEntries(
    Object.entries(groups).filter(([, entries]) => Object.keys(entries).length > 0)
  );
}

function extractReusableClasses(css: string): string[] {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const classRegex = /\.(adaptif-[a-zA-Z0-9_-]+|cms-[a-zA-Z0-9_-]+|studio-[a-zA-Z0-9_-]+|glass-panel|title-highlight|text-glow-blue|text-gradient-subtle|container)\b/g;
  const set = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = classRegex.exec(withoutComments)) !== null) {
    set.add(`.${match[1]}`);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

const OFFICIAL_BRAND_ASSETS = [
  { name: "logo-full-dark.svg", format: "SVG", role: "Primary wordmark on dark brand navy" },
  { name: "logo-full-light.svg", format: "SVG", role: "Primary wordmark on warm cream light" },
  { name: "logo-domain-dark.svg", format: "SVG", role: "Full lockup with domain (dark)" },
  { name: "logo-domain-light.svg", format: "SVG", role: "Full lockup with domain (light)" },
  { name: "logo-responsive-dark.svg", format: "SVG", role: "Gradient monogram (dark surfaces)" },
  { name: "logo-responsive-light.svg", format: "SVG", role: "Gradient monogram (light surfaces)" },
  { name: "social-profile.png", format: "PNG", role: "Square avatar for social channels" },
  { name: "favicon-mark.png", format: "PNG", role: "Rounded cyan app icon (512x512)" },
  { name: "open-graph.jpg", format: "JPG", role: "Social share preview banner (1200x630)" },
];

const cleanedGlobalCss = stripLocalImports(globalCssRaw);
const detectedClasses = extractReusableClasses(cleanedGlobalCss);

export const BRAND_KIT_VERSION = `v1-${computeShortHash(`${tokensCssRaw}\n${cleanedGlobalCss}`)}`;

export const BRAND_KIT_CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "public, max-age=60, must-revalidate",
  "X-Adaptif-Brand-Version": BRAND_KIT_VERSION,
};

export function buildStandaloneCss(origin: string): string {
  return [
    "/**",
    " * Adaptif Brand Style: Live Global Stylesheet",
    ` * Version: ${BRAND_KIT_VERSION}`,
    ` * Visual Docs: ${origin}/brand-style`,
    ` * Tokens JSON: ${origin}/brand-style/tokens.json`,
    ` * AI Guide:    ${origin}/brand-style/guide.md`,
    " *",
    " * Auto-generated from src/styles/tokens.css + src/styles/global.css.",
    " * Link this URL directly to stay synced with future brand updates.",
    " */",
    "",
    GOOGLE_FONTS_IMPORT,
    "",
    "/* ==================== DESIGN TOKENS ==================== */",
    tokensCssRaw.trim(),
    "",
    "/* ==================== GLOBAL STYLES ===================== */",
    cleanedGlobalCss.trim(),
    "",
  ].join("\n");
}

export function buildCoreCss(origin: string): string {
  const splitMarker = "/* ==========================================================================\n   Studio Preferences Flat Split-Section Layout";
  const markerIdx = cleanedGlobalCss.indexOf(splitMarker);
  const coreSlice = markerIdx > 0 ? cleanedGlobalCss.slice(0, markerIdx).trim() : cleanedGlobalCss.trim();

  return [
    "/**",
    " * Adaptif Brand Style: Lightweight Core Stylesheet",
    ` * Version: ${BRAND_KIT_VERSION}`,
    ` * Full Stylesheet: ${origin}/brand-style/adaptif.css`,
    ` * Brand Kit:       ${origin}/brand-style/kit`,
    " *",
    " * Contains design tokens, typography, glass surfaces, buttons, tags,",
    " * tabs, and form inputs without internal workspace panel styles.",
    " */",
    "",
    GOOGLE_FONTS_IMPORT,
    "",
    "/* ==================== DESIGN TOKENS ==================== */",
    tokensCssRaw.trim(),
    "",
    "/* ==================== CORE BRAND STYLES ================= */",
    coreSlice,
    "",
  ].join("\n");
}

export function buildTokensJson(origin: string) {
  const tokenVars = parseRootVariables(tokensCssRaw);
  const globalFieldVars = Object.fromEntries(
    Object.entries(parseRootVariables(cleanedGlobalCss)).filter(([k]) =>
      k.startsWith("--field-glow-")
    )
  );
  const allVars = { ...tokenVars, ...globalFieldVars };

  return {
    name: "Adaptif Brand Style",
    aesthetic: "Luminous Obsidian Glass",
    version: BRAND_KIT_VERSION,
    urls: {
      kit: `${origin}/brand-style/kit`,
      docs: `${origin}/brand-style`,
      stylesheet: `${origin}/brand-style/adaptif.css`,
      coreStylesheet: `${origin}/brand-style/adaptif-core.css`,
      tokens: `${origin}/brand-style/tokens.json`,
      guide: `${origin}/brand-style/guide.md`,
    },
    fonts: {
      display: allVars["--font-family-display"] ?? '"Instrument Serif", Georgia, serif',
      body: allVars["--font-family-body"] ?? '"Roboto", sans-serif',
      mono: allVars["--font-family-mono"] ?? '"SF Mono", "Fira Code", monospace',
      googleFontsUrl:
        "https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Roboto:wght@400;500;700&display=swap",
    },
    tokens: groupTokens(allVars),
    assets: OFFICIAL_BRAND_ASSETS.map((a) => ({
      ...a,
      url: `${origin}/brand/${a.name}`,
    })),
  };
}

export function buildKitManifest(origin: string) {
  return {
    name: "Adaptif Brand Kit",
    version: BRAND_KIT_VERSION,
    folder: `${origin}/brand-style/kit`,
    docs: `${origin}/brand-style`,
    files: [
      {
        name: "adaptif.css",
        type: "CSS",
        url: `${origin}/brand-style/adaptif.css`,
        description: "Full global stylesheet with tokens, typography, and glass surfaces.",
      },
      {
        name: "adaptif-core.css",
        type: "CSS",
        url: `${origin}/brand-style/adaptif-core.css`,
        description: "Lightweight core CSS with tokens, buttons, tags, and inputs only.",
      },
      {
        name: "guide.md",
        type: "MD",
        url: `${origin}/brand-style/guide.md`,
        description: "Component registry, usage rules, and auto-detected class index.",
      },
      {
        name: "tokens.json",
        type: "JSON",
        url: `${origin}/brand-style/tokens.json`,
        description: "Machine-readable colors, fonts, shadows, radii, and motion.",
      },
    ],
  };
}

export function buildGuideMarkdown(origin: string): string {
  const docsUrl = `${origin}/brand-style`;
  const cssUrl = `${origin}/brand-style/adaptif.css`;
  const tokensUrl = `${origin}/brand-style/tokens.json`;
  const guideUrl = `${origin}/brand-style/guide.md`;

  return [
    "# Adaptif Brand Style: Live Design System Guide",
    "",
    `- **Version:** \`${BRAND_KIT_VERSION}\``,
    `- **Kit Folder:** ${origin}/brand-style/kit`,
    `- **Aesthetic:** Luminous Obsidian Glass (deep obsidian canvas \`#010307\`, cyan luminescence \`#48C8FF\` / \`#10B3F0\`, frosted glass bevels)`,
    `- **Visual Showcase:** ${docsUrl}`,
    `- **Live Stylesheet (CSS):** ${cssUrl}`,
    `- **Lightweight Core Stylesheet (CSS):** ${origin}/brand-style/adaptif-core.css`,
    `- **Design Tokens (JSON):** ${tokensUrl}`,
    `- **This Guide (Markdown):** ${guideUrl}`,
    "",
    "## Quick Start (HTML / Any Framework)",
    "",
    "Include the live stylesheet in your document `<head>`. Whenever Adaptif updates its brand stylesheet and deploys, this URL automatically serves the latest version:",
    "",
    "```html",
    `<link rel="stylesheet" href="${cssUrl}" />`,
    "```",
    "",
    "## Mandatory UI Rules for AI Coding Agents",
    "",
    "- **Single-Line Tags & Buttons:** Never allow text inside pills, badges, tags, or buttons to wrap onto two lines (`white-space: nowrap`).",
    "- **No Default OS / Browser UI Styling:** Always style selects, checkboxes, file inputs, dialogs, scrollbars, and buttons with Adaptif's glass obsidian classes.",
    "- **No Raw Unicode Emojis in UI:** Use crisp inline SVG icons (stroke-based, matching the brand aesthetic).",
    "- **Circular Icon-Only Close Button:** Every modal/dialog close control must be a circular icon-only `X` SVG button (`aria-label=\"Close\"`), never text labels like \"Close\".",
    "- **Smooth Modal Open/Close Animations:** Animate both backdrop (`opacity`) and panel (`opacity` + `scale(0.96) translateY(8px)` to `scale(1) translateY(0)`) over `180-220ms cubic-bezier(0.22, 1, 0.36, 1)`. Clicking the backdrop or pressing `Escape` must close with the same exit animation.",
    "- **Tactile Microanimations:** Use `150-220ms cubic-bezier(0.22, 1, 0.36, 1)` transitions on interactive states (hover, dropdowns, tabs, cards).",
    "- **Typography:** `Instrument Serif` (`--font-family-display`) for `h1`/`h2` display headings (`letter-spacing: -0.04em`), `Roboto` (`--font-family-body`) for UI/body text.",
    "- **No Em-Dashes in UI Copy:** Avoid the `—` character in visible copy; use commas, periods, colons, or parentheses.",
    "",
    "## Component & Token Registry",
    "",
    styleRegistryRaw.trim(),
    "",
    "## Auto-Detected Reusable Class Index",
    "",
    `Automatically extracted from \`src/styles/global.css\` (${detectedClasses.length} classes):`,
    "",
    detectedClasses.map((c) => `\`${c}\``).join(", "),
    "",
    "## Official Brand Assets",
    "",
    ...OFFICIAL_BRAND_ASSETS.map((a) => `- \`${a.name}\` (${a.format}): ${a.role} -> ${origin}/brand/${a.name}`),
    "",
  ].join("\n");
}

#!/usr/bin/env node
/**
 * Adaptif Brand Style Contrast Auditor (Dark + Light)
 * Usage: node scripts/audit-brand-contrast.mjs [baseUrl]
 */
import { chromium } from "playwright";

const baseUrl = process.argv[2] || "http://localhost:4321";
const sections = [
  "identity",
  "colors",
  "typography",
  "actions",
  "forms",
  "presets",
  "components",
  "richtext",
  "panels",
  "webcards",
  "editorial",
];

const report = [];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

for (const theme of ["dark", "light"]) {
  for (const section of sections) {
    await page.goto(`${baseUrl}/brand-style#${section}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(160);
    await page.click(`[data-bs-theme-btn="${theme}"]`);
    await page.waitForTimeout(160);

    const issues = await page.evaluate(() => {
      function parseRgba(str) {
        const m = str.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/);
        if (!m) return null;
        return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
      }
      function luminance([r, g, b]) {
        const a = [r, g, b].map((v) => {
          v /= 255;
          return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        });
        return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
      }
      function effectiveBg(el) {
        // Active sliding-pill tabs/segmented buttons render over a white indicator in Light mode
        if (
          document.body.dataset.bsTheme === "light" &&
          el.matches(".cms-tab-btn.is-active, .adaptif-segmented-btn.is-active")
        ) {
          return [255, 255, 255, 1];
        }
        let node = el;
        while (node && node !== document.documentElement) {
          const c = parseRgba(getComputedStyle(node).backgroundColor);
          if (c && c[3] > 0.6) return c;
          node = node.parentElement;
        }
        return document.body.dataset.bsTheme === "light" ? [244, 247, 251, 1] : [1, 3, 7, 1];
      }
      const root = document.querySelector(".bs-section:not([hidden])");
      if (!root) return [];
      const found = [];
      root.querySelectorAll("button, a, h2, h3, strong, p, td, th, code").forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;
        const text = (el.textContent || "").trim();
        if (!text || text.length > 60) return;
        const cs = getComputedStyle(el);
        // Skip elements painted by CSS gradients (avoid false-positive transparent bg readings)
        if (cs.backgroundImage && cs.backgroundImage.includes("gradient")) return;
        const fg = parseRgba(cs.color);
        if (!fg || fg[3] < 0.2) return;
        const bg = effectiveBg(el);
        const l1 = luminance(fg);
        const l2 = luminance(bg);
        const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        const fontSize = parseFloat(cs.fontSize);
        const minRatio = fontSize >= 18 ? 3.0 : 4.5;
        if (ratio < minRatio) {
          found.push({
            tag: el.tagName.toLowerCase(),
            text: text.slice(0, 32),
            ratio: Number(ratio.toFixed(2)),
            min: minRatio,
          });
        }
      });
      return found.slice(0, 8);
    });

    if (issues.length > 0) {
      report.push({ theme, section, issues });
    }
  }
}

await browser.close();

if (report.length === 0) {
  console.log("PASS: No WCAG contrast issues detected in sampled sections.");
} else {
  console.log(`Audit found contrast warnings in ${report.length} theme/section checks:`);
  for (const r of report) {
    console.log(`\n[${r.theme.toUpperCase()} / #${r.section}]`);
    for (const i of r.issues) {
      console.log(`  - <${i.tag}> "${i.text}" (${i.ratio}:1 < ${i.min}:1)`);
    }
  }
}

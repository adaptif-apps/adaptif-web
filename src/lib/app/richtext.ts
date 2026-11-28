/**
 * Server-safe HTML sanitizer & renderer for Adaptif App rich-text fields
 * (ticket descriptions, comments, and chat messages).
 * Preserves backward compatibility with plain-text records.
 */

import { escapeHtml } from "./html";

const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "div",
  "span",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "strike",
  "del",
  "code",
  "pre",
  "blockquote",
  "h1",
  "h2",
  "h3",
  "h4",
  "ul",
  "ol",
  "li",
  "a",
  "details",
  "summary",
  "label",
  "input",
]);

function sanitizeStyle(rawStyle: string): string {
  const allowed: string[] = [];
  const parts = rawStyle.split(";");
  for (const part of parts) {
    const idx = part.indexOf(":");
    if (idx === -1) continue;
    const prop = part.slice(0, idx).trim().toLowerCase();
    const val = part.slice(idx + 1).trim();
    if (!val || /url\s*\(|expression\s*\(|javascript:/i.test(val)) continue;
    if (prop === "color" || prop === "background-color") {
      if (/^(#[0-9a-fA-F]{3,8}|rgba?\([0-9.,\s%]+\)|[a-zA-Z-]+)$/.test(val)) {
        allowed.push(`${prop}:${val}`);
      }
    } else if (prop === "text-align") {
      if (/^(left|center|right|justify)$/.test(val)) {
        allowed.push(`${prop}:${val}`);
      }
    }
  }
  return allowed.join(";");
}

function sanitizeHref(rawHref: string): string | null {
  const trimmed = rawHref.trim();
  if (!trimmed) return null;
  if (/^(https?:\/\/|mailto:|\/)/i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

/**
 * Sanitizes rich-text HTML using a strict tag & attribute allowlist.
 * If the input has no HTML tags, converts newlines to <br> safely.
 */
export function sanitizeRichHtml(input: string | null | undefined): string {
  const raw = String(input || "");
  if (!raw.trim()) return "";

  const hasTags = /<\/?[a-z][\s\S]*>/i.test(raw);
  if (!hasTags) {
    return escapeHtml(raw).replace(/\n/g, "<br>");
  }

  // Strip dangerous blocks completely
  let cleaned = raw
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");

  // Filter tags and attributes
  cleaned = cleaned.replace(/<(\/?)([a-zA-Z0-9-]+)([^>]*)>/g, (full, slash, tagRaw, attrsRaw) => {
    const tag = tagRaw.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      return "";
    }
    if (slash) {
      return `</${tag}>`;
    }

    const attrs: string[] = [];

    // Extract class
    const classMatch = attrsRaw.match(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    if (classMatch) {
      const cls = (classMatch[1] ?? classMatch[2] ?? "")
        .split(/\s+/)
        .filter((c: string) => /^[a-zA-Z0-9_-]+$/.test(c))
        .join(" ");
      if (cls) attrs.push(`class="${cls}"`);
    }

    // Extract style
    const styleMatch = attrsRaw.match(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    if (styleMatch) {
      const safeStyle = sanitizeStyle(styleMatch[1] ?? styleMatch[2] ?? "");
      if (safeStyle) attrs.push(`style="${escapeHtml(safeStyle)}"`);
    }

    if (tag === "span") {
      const mId = attrsRaw.match(/\bdata-mention-id\s*=\s*(?:"(\d+)"|'(\d+)')/i);
      const val = mId ? (mId[1] ?? mId[2]) : "";
      if (val && /^\d+$/.test(val)) {
        attrs.push(`data-mention-id="${val}"`);
      }
    }

    if (tag === "a") {
      const hrefMatch = attrsRaw.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const safeHref = hrefMatch ? sanitizeHref(hrefMatch[1] ?? hrefMatch[2] ?? "") : null;
      if (safeHref) {
        attrs.push(`href="${escapeHtml(safeHref)}"`);
        attrs.push(`target="_blank"`);
        attrs.push(`rel="noopener noreferrer"`);
      }
    }

    if (tag === "input") {
      attrs.push(`type="checkbox"`);
      if (/\bchecked\b/i.test(attrsRaw)) {
        attrs.push("checked");
      }
    }

    if (tag === "details" && /\bopen\b/i.test(attrsRaw)) {
      attrs.push("open");
    }

    const attrStr = attrs.length ? " " + attrs.join(" ") : "";
    return `<${tag}${attrStr}>`;
  });

  return cleaned;
}

import fs from "node:fs";
import path from "node:path";
import opentype from "opentype.js";
import sharp from "sharp";

let cachedItalicFont: opentype.Font | null = null;
let cachedNormalFont: opentype.Font | null = null;

function loadFonts(): { italic: opentype.Font; normal: opentype.Font } | null {
  try {
    if (!cachedItalicFont) {
      const p = path.join(
        process.cwd(),
        "node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff"
      );
      const buf = fs.readFileSync(p);
      cachedItalicFont = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
    }
    if (!cachedNormalFont) {
      const p = path.join(
        process.cwd(),
        "node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff"
      );
      const buf = fs.readFileSync(p);
      cachedNormalFont = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
    }
    return { italic: cachedItalicFont, normal: cachedNormalFont };
  } catch {
    return null;
  }
}

function textToSvgPath(font: opentype.Font, text: string, startX: number, baselineY: number, fontSize: number) {
  let cursorX = startX;
  let d = "";
  const glyphs = Array.from(text).map((ch) => font.charToGlyph(ch));
  const scale = fontSize / font.unitsPerEm;
  for (let i = 0; i < glyphs.length; i++) {
    const g = glyphs[i];
    if (i > 0) {
      cursorX += font.getKerningValue(glyphs[i - 1], g) * scale;
    }
    d += g.getPath(cursorX, baselineY, fontSize).toPathData(2);
    cursorX += (g.advanceWidth || 0) * scale;
  }
  return { d, endX: cursorX };
}

/**
 * Renders the signature name in Instrument Serif (first word cyan italic with glow,
 * remaining words crisp off-white) as a transparent @2x PNG buffer for Gmail/email CID embedding.
 */
export async function renderSignatureNamePng(
  fullName: string
): Promise<{ buffer: Buffer; displayWidth: number } | null> {
  const fonts = loadFonts();
  if (!fonts) return null;

  const clean = String(fullName || "Valentina Lugo").replace(/\s+/g, " ").trim() || "Valentina Lugo";
  const parts = clean.split(" ");
  const first = parts[0] || "Valentina";
  const rest = parts.slice(1).join(" ");

  const fontSize = 54; // @2x retina -> displays at ~27px
  const baselineY = 52;
  const padX = 6;

  const p1 = textToSvgPath(fonts.italic, first, padX, baselineY, fontSize);
  let totalW = p1.endX + padX + 4;
  let p2Path = "";

  if (rest) {
    const spaceW = fonts.normal.charToGlyph(" ").advanceWidth * (fontSize / fonts.normal.unitsPerEm) * 1.1;
    const p2 = textToSvgPath(fonts.normal, rest, p1.endX + spaceW, baselineY, fontSize);
    p2Path = p2.d;
    totalW = p2.endX + padX + 6;
  }

  const svgWidth = Math.max(80, Math.ceil(totalW));
  const svgHeight = 68;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${svgWidth}" height="${svgHeight}" viewBox="0 0 ${svgWidth} ${svgHeight}">
  <defs>
    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="2.6" result="blur"/>
      <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <path d="${p1.d}" fill="#48C8FF" filter="url(#glow)"/>
  ${p2Path ? `<path d="${p2Path}" fill="#f8fafc"/>` : ""}
</svg>`;

  const buffer = await sharp(Buffer.from(svg)).png().toBuffer();
  return {
    buffer,
    displayWidth: Math.round(svgWidth / 2),
  };
}

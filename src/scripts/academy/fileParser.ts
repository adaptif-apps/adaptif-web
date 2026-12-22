export interface AttachedFilePayload {
  name: string;
  mimeType: string;
  textContent?: string;
  base64Data?: string;
}

export interface ParsedFilesResult {
  attachments: AttachedFilePayload[];
  imageFiles: File[];
}

const MAX_TEXT_CHARS = 15000;
const MAX_EMBEDDED_IMAGES = 6;

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function readFileRawBase64(file: File): Promise<{ mimeType: string; base64Data: string }> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || "");
      resolve({ mimeType: file.type || "image/jpeg", base64Data: res.split(",")[1] || "" });
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Keep small images untouched; resize/compress larger photos so JSON payloads
 * stay safely under Vercel's 4.5 MB request body limit.
 */
export async function compressImageToBase64(
  file: File
): Promise<{ mimeType: string; base64Data: string }> {
  if (file.size <= 900 * 1024) {
    return readFileRawBase64(file);
  }

  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
      const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        readFileRawBase64(file).then(resolve);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      let dataUrl = canvas.toDataURL("image/jpeg", 0.82);
      if (dataUrl.length > 1_600_000) {
        dataUrl = canvas.toDataURL("image/jpeg", 0.7);
      }
      resolve({ mimeType: "image/jpeg", base64Data: dataUrl.split(",")[1] || "" });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      readFileRawBase64(file).then(resolve);
    };
    img.src = url;
  });
}

/**
 * Extract embedded JPEG streams from PDF binary bytes.
 */
export function extractPdfJpegs(bytes: Uint8Array, baseName: string): File[] {
  const found: File[] = [];
  let i = 0;
  while (i < bytes.length - 4 && found.length < MAX_EMBEDDED_IMAGES) {
    if (bytes[i] === 0xff && bytes[i + 1] === 0xd8 && bytes[i + 2] === 0xff) {
      let j = i + 3;
      while (j < bytes.length - 1) {
        if (bytes[j] === 0xff && bytes[j + 1] === 0xd9) {
          const slice = bytes.slice(i, j + 2);
          if (slice.length > 4096) {
            found.push(
              new File([slice], `${baseName}-img-${found.length + 1}.jpg`, { type: "image/jpeg" })
            );
          }
          i = j + 2;
          break;
        }
        j++;
      }
      if (j >= bytes.length - 1) break;
    } else {
      i++;
    }
  }
  return found;
}

/**
 * Lightweight client-side text extraction for uncompressed PDF text operators.
 * Falls back to readable ASCII segments if few operators are found.
 */
export function extractPdfText(bytes: Uint8Array): string {
  const raw = new TextDecoder("latin1").decode(bytes);
  const chunks: string[] = [];
  const tjRe = /\(([^()\\]{3,160})\)\s*(?:Tj|'|")/g;
  let m: RegExpExecArray | null;
  while ((m = tjRe.exec(raw)) !== null && chunks.length < 500) {
    const cleaned = m[1].replace(/[^\x20-\x7EÀ-ÿ]/g, " ").trim();
    if (cleaned.length > 2) chunks.push(cleaned);
  }
  if (chunks.length > 10) return chunks.join(" ").slice(0, MAX_TEXT_CHARS);

  // Extract readable words while avoiding binary stream noise
  const readable = raw
    .replace(/stream[\s\S]*?endstream/g, " ")
    .replace(/[^\x20-\x7E\n\r]/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
  return readable.slice(0, MAX_TEXT_CHARS);
}

function stripXmlTags(xml: string): string {
  return xml
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

async function parseXlsxFile(file: File): Promise<string> {
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(file);

  const sharedStrings: string[] = [];
  const ssFile = zip.files["xl/sharedStrings.xml"];
  if (ssFile) {
    const ssXml = await ssFile.async("string");
    const siMatches = ssXml.match(/<si[\s\S]*?<\/si>/gi) || [];
    for (const si of siMatches) {
      const txt = stripXmlTags(si);
      if (txt) sharedStrings.push(txt);
    }
  }

  const sheetPaths = Object.keys(zip.files)
    .filter((p) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(p))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  const lines: string[] = [];
  for (const sp of sheetPaths) {
    const xml = await zip.files[sp].async("string");
    const sheetLabel = sp.split("/").pop()?.replace(/\.xml$/i, "") || "sheet";
    lines.push(`[${sheetLabel}]`);
    const rowMatches = xml.match(/<row[\s\S]*?<\/row>/gi) || [];
    for (const row of rowMatches.slice(0, 200)) {
      const cellMatches = row.match(/<c\b[\s\S]*?(?:\/>|<\/c>)/gi) || [];
      const rowVals: string[] = [];
      for (const cell of cellMatches) {
        const isShared = /\bt="s"/.test(cell);
        const valMatch = cell.match(/<v>([^<]*)<\/v>/i);
        const inlineMatch = cell.match(/<is[\s\S]*?<\/is>/i);
        if (valMatch) {
          const rawVal = valMatch[1];
          const resolved = isShared ? sharedStrings[Number(rawVal)] ?? rawVal : rawVal;
          if (resolved) rowVals.push(resolved);
        } else if (inlineMatch) {
          const resolved = stripXmlTags(inlineMatch[0]);
          if (resolved) rowVals.push(resolved);
        }
      }
      if (rowVals.length > 0) lines.push(rowVals.join(" | "));
    }
  }
  return lines.join("\n").slice(0, MAX_TEXT_CHARS);
}

export async function parseUploadedFiles(fileList: FileList | null): Promise<ParsedFilesResult> {
  const attachments: AttachedFilePayload[] = [];
  const imageFiles: File[] = [];
  if (!fileList) return { attachments, imageFiles };

  for (const file of Array.from(fileList)) {
    const lower = file.name.toLowerCase();

    if (file.type.startsWith("image/")) {
      const { mimeType, base64Data } = await compressImageToBase64(file);
      attachments.push({ name: file.name, mimeType, base64Data });
      imageFiles.push(file);
    } else if (lower.endsWith(".xlsx")) {
      try {
        const textContent = await parseXlsxFile(file);
        attachments.push({
          name: file.name,
          mimeType: file.type || "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          textContent: textContent || `[Spreadsheet ${file.name} contained no readable text cells]`
        });
      } catch {
        attachments.push({
          name: file.name,
          mimeType: file.type || "application/octet-stream",
          textContent: `[Could not parse spreadsheet ${file.name}. Try exporting as CSV.]`
        });
      }
    } else if (lower.endsWith(".docx") || lower.endsWith(".pptx")) {
      try {
        const { default: JSZip } = await import("jszip");
        const zip = await JSZip.loadAsync(file);
        const xmlPaths = Object.keys(zip.files)
          .filter((p) =>
            lower.endsWith(".docx")
              ? p === "word/document.xml"
              : /^ppt\/slides\/slide\d+\.xml$/i.test(p)
          )
          .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

        const textParts: string[] = [];
        for (const p of xmlPaths) {
          const xml = await zip.files[p].async("string");
          const plain = stripXmlTags(xml);
          if (plain) textParts.push(plain);
        }
        attachments.push({
          name: file.name,
          mimeType: file.type || "application/octet-stream",
          textContent: textParts.join("\n\n").slice(0, MAX_TEXT_CHARS)
        });

        const mediaPaths = Object.keys(zip.files).filter((p) =>
          /^(word|ppt)\/media\/.+\.(png|jpe?g|webp|gif)$/i.test(p)
        );
        let count = 0;
        for (const mp of mediaPaths) {
          if (count >= MAX_EMBEDDED_IMAGES) break;
          const blob = await zip.files[mp].async("blob");
          if (blob.size < 3072) continue;
          const ext = mp.split(".").pop()?.toLowerCase() || "png";
          const mime = ext === "jpg" || ext === "jpeg" ? "image/jpeg" : `image/${ext}`;
          const imgFile = new File([blob], `${file.name}-${mp.split("/").pop()}`, { type: mime });
          imageFiles.push(imgFile);
          const { mimeType, base64Data } = await compressImageToBase64(imgFile);
          attachments.push({ name: imgFile.name, mimeType, base64Data });
          count++;
        }
      } catch {
        const textContent = await file.text().catch(() => "");
        attachments.push({
          name: file.name,
          mimeType: file.type || "text/plain",
          textContent: textContent.slice(0, MAX_TEXT_CHARS)
        });
      }
    } else if (lower.endsWith(".pdf") || file.type === "application/pdf") {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      const extractedText = extractPdfText(bytes);
      attachments.push({
        name: file.name,
        mimeType: "application/pdf",
        textContent:
          extractedText ||
          `[PDF ${file.name} appears to use compressed streams. Copy/paste key text or export as .txt/.docx for best results.]`
      });

      const pdfImages = extractPdfJpegs(bytes, file.name.replace(/\.pdf$/i, ""));
      for (const imgFile of pdfImages) {
        imageFiles.push(imgFile);
        const { mimeType, base64Data } = await compressImageToBase64(imgFile);
        attachments.push({ name: imgFile.name, mimeType, base64Data });
      }
    } else {
      const textContent = await file.text().catch(() => "");
      attachments.push({
        name: file.name,
        mimeType: file.type || "text/plain",
        textContent: textContent.slice(0, MAX_TEXT_CHARS)
      });
    }
  }

  return { attachments, imageFiles };
}

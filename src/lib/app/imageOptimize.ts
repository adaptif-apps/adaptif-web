import sharp from "sharp";

const RASTER_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/bmp",
  "image/tiff",
  "image/avif",
]);

/**
 * Converts raster image uploads (PNG, JPEG, BMP, TIFF, AVIF, WebP) to optimized WebP
 * while leaving animated GIFs, SVGs, and non-image files untouched.
 */
export async function optimizeUploadedFile(file: File): Promise<{
  body: Buffer | File;
  name: string;
  type: string;
  size: number;
}> {
  const outType = file.type || "application/octet-stream";
  const mimeLower = outType.toLowerCase();
  const isRasterByExt = /\.(png|jpe?g|webp|bmp|tiff?|avif)$/i.test(file.name);

  if (
    RASTER_IMAGE_TYPES.has(mimeLower) ||
    (isRasterByExt && mimeLower !== "image/gif" && mimeLower !== "image/svg+xml")
  ) {
    const inputBuf = Buffer.from(await file.arrayBuffer());
    const webpBuf = await sharp(inputBuf).rotate().webp({ quality: 84 }).toBuffer();
    const outName = file.name.replace(/\.[^.]+$/, "") + ".webp";
    return {
      body: webpBuf,
      name: outName,
      type: "image/webp",
      size: webpBuf.byteLength,
    };
  }

  return {
    body: file,
    name: file.name,
    type: outType,
    size: file.size,
  };
}

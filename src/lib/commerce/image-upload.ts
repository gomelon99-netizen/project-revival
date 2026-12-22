export const ALLOWED_SERVICE_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export type AllowedServiceImageMime = (typeof ALLOWED_SERVICE_IMAGE_TYPES)[number];

export const MAX_SERVICE_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_DIMENSION = 1200;
const BROWSER_CACHE_NAME = "relay-catalog-images-v1";

function isAllowedMime(type: string): type is AllowedServiceImageMime {
  return (ALLOWED_SERVICE_IMAGE_TYPES as readonly string[]).includes(type);
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const comma = result.indexOf(",");
      if (comma < 0) reject(new Error("Could not read image."));
      else resolve(result.slice(comma + 1));
    };
    reader.onerror = () => reject(new Error("Could not read image."));
    reader.readAsDataURL(blob);
  });
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not decode image."));
    };
    img.src = url;
  });
}

/**
 * Validates and optionally downscales a selected image file before uploading to Supabase Storage.
 * Keeps GIFs intact to preserve animation; converts large static images to WebP (or JPEG).
 */
export async function prepareServiceImageFile(
  file: File,
): Promise<{ data: string; mimeType: AllowedServiceImageMime; blob: Blob }> {
  if (!isAllowedMime(file.type)) {
    throw new Error("Please select a JPG, PNG, WebP, or GIF image.");
  }
  if (file.size > MAX_SERVICE_IMAGE_BYTES) {
    throw new Error("Image must be 5 MB or smaller.");
  }

  // Keep GIFs untouched so animations survive.
  if (file.type === "image/gif" || typeof document === "undefined") {
    return { data: await blobToBase64(file), mimeType: file.type, blob: file };
  }

  try {
    const img = await loadImage(file);
    const largest = Math.max(img.naturalWidth, img.naturalHeight);
    if (largest <= MAX_DIMENSION && file.size <= 350 * 1024) {
      return { data: await blobToBase64(file), mimeType: file.type, blob: file };
    }

    const scale = largest > MAX_DIMENSION ? MAX_DIMENSION / largest : 1;
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { data: await blobToBase64(file), mimeType: file.type, blob: file };

    ctx.drawImage(img, 0, 0, width, height);
    const targetMime: AllowedServiceImageMime =
      file.type === "image/png" ? "image/png" : "image/webp";
    const compressed = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(
        (out) => resolve(out),
        targetMime,
        targetMime === "image/png" ? undefined : 0.82,
      ),
    );
    if (!compressed || compressed.size >= file.size) {
      return { data: await blobToBase64(file), mimeType: file.type, blob: file };
    }
    const finalMime = isAllowedMime(compressed.type) ? compressed.type : targetMime;
    return { data: await blobToBase64(compressed), mimeType: finalMime, blob: compressed };
  } catch {
    return { data: await blobToBase64(file), mimeType: file.type, blob: file };
  }
}

/**
 * Seeds the browser Cache API with an uploaded image blob so the immediate preview renders
 * from local cache without even hitting the server proxy.
 */
export async function warmBrowserImageCache(
  imageUrl: string,
  blob: Blob,
  mimeType: string,
): Promise<void> {
  if (typeof window === "undefined" || !("caches" in window)) return;
  try {
    const cache = await window.caches.open(BROWSER_CACHE_NAME);
    const response = new Response(blob, {
      headers: {
        "Content-Type": mimeType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
    await cache.put(imageUrl, response);
  } catch {
    // Non-critical optimization; HTTP caching still applies.
  }
}

/** Removes a service image entry from the browser Cache API. */
export async function evictBrowserImageCache(imageUrl: string): Promise<void> {
  if (typeof window === "undefined" || !("caches" in window)) return;
  try {
    const cache = await window.caches.open(BROWSER_CACHE_NAME);
    await cache.delete(imageUrl);
  } catch {
    // Ignore cache errors.
  }
}

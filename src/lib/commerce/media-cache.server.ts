import { createHash } from "node:crypto";

export const CATALOG_MEDIA_BUCKET = "catalog-media";
const MAX_CACHE_ENTRIES = 60;
const MAX_CACHE_BYTES = 24 * 1024 * 1024; // 24 MB

const CATALOG_PATH_RE = /^[0-9a-f-]{36}\/services\/[0-9a-f-]{36}\.(jpg|jpeg|png|webp|gif)$/i;

const EXT_TO_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

export interface CachedMediaEntry {
  bytes: Uint8Array;
  contentType: string;
  etag: string;
}

const cache = new Map<string, CachedMediaEntry>();
let totalBytes = 0;

export function isValidCatalogPath(path: string): boolean {
  return CATALOG_PATH_RE.test(path) && !path.includes("..");
}

export function mimeTypeForCatalogPath(path: string): string {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  return EXT_TO_MIME[ext] ?? "application/octet-stream";
}

export function catalogImageUrl(path: string): string {
  return `/api/media/catalog?path=${encodeURIComponent(path)}`;
}

export function extractCatalogPath(url: string | undefined | null): string | null {
  if (!url) return null;
  if (!url.startsWith("/api/media/catalog?")) return null;
  try {
    const parsed = new URL(url, "http://localhost");
    const path = parsed.searchParams.get("path");
    return path && isValidCatalogPath(path) ? path : null;
  } catch {
    return null;
  }
}

export function computeEtag(bytes: Uint8Array): string {
  return `"${createHash("sha256").update(bytes).digest("hex").slice(0, 24)}"`;
}

export function getCachedMedia(path: string): CachedMediaEntry | null {
  const hit = cache.get(path);
  if (!hit) return null;
  // Refresh LRU recency.
  cache.delete(path);
  cache.set(path, hit);
  return hit;
}

export function setCachedMedia(
  path: string,
  bytes: Uint8Array,
  contentType: string,
): CachedMediaEntry {
  const etag = computeEtag(bytes);
  const existing = cache.get(path);
  if (existing) {
    totalBytes -= existing.bytes.byteLength;
    cache.delete(path);
  }
  const entry: CachedMediaEntry = { bytes, contentType, etag };
  if (bytes.byteLength > MAX_CACHE_BYTES / 2) return entry;

  while (cache.size >= MAX_CACHE_ENTRIES || totalBytes + bytes.byteLength > MAX_CACHE_BYTES) {
    const oldestKey = cache.keys().next().value;
    if (!oldestKey) break;
    const oldest = cache.get(oldestKey);
    if (oldest) totalBytes -= oldest.bytes.byteLength;
    cache.delete(oldestKey);
  }

  cache.set(path, entry);
  totalBytes += bytes.byteLength;
  return entry;
}

export function deleteCachedMedia(path: string): void {
  const existing = cache.get(path);
  if (!existing) return;
  totalBytes -= existing.bytes.byteLength;
  cache.delete(path);
}

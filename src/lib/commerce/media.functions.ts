import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

const uploadInput = z.object({
  data: z
    .string()
    .min(1)
    .max(Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 64),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"]),
});

const deleteInput = z.object({
  imageUrl: z.string().max(500),
});

export const uploadServiceImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => uploadInput.parse(data))
  .handler(
    async ({
      data,
      context,
    }): Promise<{ ok: true; imageUrl: string; path: string } | { ok: false; error: string }> => {
      const { randomUUID } = await import("node:crypto");
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { CATALOG_MEDIA_BUCKET, catalogImageUrl, setCachedMedia } =
        await import("./media-cache.server");

      const ext = ALLOWED_IMAGE_TYPES[data.mimeType];
      if (!ext) return { ok: false, error: "Unsupported image format." };

      const bytes = Buffer.from(data.data, "base64");
      if (bytes.byteLength === 0) {
        return { ok: false, error: "Image file appears to be empty." };
      }
      if (bytes.byteLength > MAX_IMAGE_BYTES) {
        return { ok: false, error: "Image must be 5 MB or smaller." };
      }

      const { error: bucketError } = await supabaseAdmin.storage.createBucket(
        CATALOG_MEDIA_BUCKET,
        {
          public: false,
          fileSizeLimit: MAX_IMAGE_BYTES,
          allowedMimeTypes: Object.keys(ALLOWED_IMAGE_TYPES),
        },
      );
      if (bucketError && !bucketError.message.toLowerCase().includes("already exists")) {
        return { ok: false, error: bucketError.message || "Could not prepare image storage." };
      }

      const path = `${context.userId}/services/${randomUUID()}.${ext}`;
      const upload = await supabaseAdmin.storage.from(CATALOG_MEDIA_BUCKET).upload(path, bytes, {
        contentType: data.mimeType,
        cacheControl: "31536000",
        upsert: false,
      });

      if (upload.error) {
        return { ok: false, error: upload.error.message || "Could not upload image." };
      }

      // Warm the server-side LRU cache immediately so the first view doesn't hit Supabase.
      setCachedMedia(path, new Uint8Array(bytes), data.mimeType);

      return { ok: true, imageUrl: catalogImageUrl(path), path };
    },
  );

export const deleteServiceImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => deleteInput.parse(data))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { CATALOG_MEDIA_BUCKET, deleteCachedMedia, extractCatalogPath, isValidCatalogPath } =
      await import("./media-cache.server");

    const path = extractCatalogPath(data.imageUrl);
    if (!path || !isValidCatalogPath(path)) return { ok: false };
    // Ensure a user can only delete their own catalog images.
    if (!path.startsWith(`${context.userId}/services/`)) return { ok: false };

    deleteCachedMedia(path);
    await supabaseAdmin.storage.from(CATALOG_MEDIA_BUCKET).remove([path]);
    return { ok: true };
  });

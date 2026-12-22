import { createFileRoute } from "@tanstack/react-router";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  CATALOG_MEDIA_BUCKET,
  getCachedMedia,
  isValidCatalogPath,
  mimeTypeForCatalogPath,
  setCachedMedia,
} from "@/lib/commerce/media-cache.server";

function mediaHeaders(contentType: string, etag: string): Headers {
  const headers = new Headers();
  headers.set("Content-Type", contentType);
  headers.set("Content-Disposition", "inline");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("ETag", etag);
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  return headers;
}

export const Route = createFileRoute("/api/media/catalog")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const path = new URL(request.url).searchParams.get("path");
        if (!path || !isValidCatalogPath(path)) {
          return new Response("Invalid catalog image path", { status: 400 });
        }

        const cached = getCachedMedia(path);
        const ifNoneMatch = request.headers.get("if-none-match");
        if (cached) {
          if (ifNoneMatch && ifNoneMatch === cached.etag) {
            return new Response(null, {
              status: 304,
              headers: mediaHeaders(cached.contentType, cached.etag),
            });
          }
          return new Response(new Uint8Array(cached.bytes), {
            status: 200,
            headers: mediaHeaders(cached.contentType, cached.etag),
          });
        }

        const { data, error } = await supabaseAdmin.storage
          .from(CATALOG_MEDIA_BUCKET)
          .download(path);
        if (error || !data) {
          return new Response("Image not found", { status: 404 });
        }

        const bytes = new Uint8Array(await data.arrayBuffer());
        const contentType = mimeTypeForCatalogPath(path);
        const entry = setCachedMedia(path, bytes, contentType);

        if (ifNoneMatch && ifNoneMatch === entry.etag) {
          return new Response(null, {
            status: 304,
            headers: mediaHeaders(entry.contentType, entry.etag),
          });
        }

        return new Response(new Uint8Array(entry.bytes), {
          status: 200,
          headers: mediaHeaders(entry.contentType, entry.etag),
        });
      },
    },
  },
});

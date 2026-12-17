import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/media/proxy")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const source = new URL(request.url).searchParams.get("url");
        if (!source) return new Response("Missing media URL", { status: 400 });
        let url: URL;
        try {
          url = new URL(source);
        } catch {
          return new Response("Invalid media URL", { status: 400 });
        }
        const configured = process.env["SUPABASE_URL"];
        const allowedHost = configured ? new URL(configured).host : null;
        if (!allowedHost || url.host !== allowedHost || url.pathname.includes(".."))
          return new Response("Media URL not allowed", { status: 403 });
        const upstream = await fetch(url);
        if (!upstream.ok || !upstream.body)
          return new Response("Media unavailable", { status: 404 });
        const headers = new Headers();
        headers.set(
          "Content-Type",
          upstream.headers.get("content-type") || "application/octet-stream",
        );
        headers.set("Content-Disposition", "inline");
        headers.set("Cache-Control", "private, max-age=3600");
        return new Response(upstream.body, { status: 200, headers });
      },
    },
  },
});

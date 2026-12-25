import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useRef, type ReactNode } from "react";

import { Toaster } from "@/components/ui/sonner";
import { supabase } from "@/integrations/supabase/client";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="paper flex min-h-screen items-center justify-center bg-background px-4">
      <div className="rise max-w-md text-center">
        <p className="font-display text-6xl text-primary-ink">404</p>
        <h1 className="mt-3 text-2xl text-foreground">We couldn't find that page</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          It may have been moved, or the link might have a typo.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Take me home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="paper flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-2xl text-foreground">Something slipped</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          This page didn't load properly. A refresh usually sorts it out.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-lg border border-input bg-card px-5 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "relay — AI agent & shared inbox for WhatsApp" },
      {
        name: "description",
        content:
          "Put an AI customer agent on your existing WhatsApp number. Answer questions from your business catalog, draft replies, follow up automatically, and escalate sensitive chats to your team.",
      },
      { property: "og:title", content: "relay — AI agent & shared inbox for WhatsApp" },
      {
        property: "og:description",
        content:
          "An AI customer agent and shared inbox for your existing WhatsApp number—trained on your business details with strict human guardrails.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@1,500;1,600&family=DM+Sans:ital,opsz,wght@0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&family=IBM+Plex+Sans:wght@400;500;600&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&family=Plus+Jakarta+Sans:wght@500;600;700&family=Satisfy&family=Space+Grotesk:wght@500;600&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body className="antialiased">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const activeUserIdRef = useRef<string | null | undefined>(undefined);

  // The one place that reacts to signing in or out; pages must not add their own listeners.
  useEffect(() => {
    let mounted = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (mounted && activeUserIdRef.current === undefined) {
        activeUserIdRef.current = data.session?.user?.id ?? null;
      }
    });

    const enforceNotDeleted = (
      session: { user?: { email?: string; app_metadata?: Record<string, unknown> } } | null,
    ) => {
      const status = session?.user?.app_metadata?.["deletion_status"];
      if (status !== "pending" && status !== "restoration_requested") return false;
      activeUserIdRef.current = null;
      queryClient.clear();
      void supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
      const email = session?.user?.email?.trim() ?? "";
      if (router.state.location.pathname !== "/auth") {
        void router.navigate({
          to: "/auth",
          search: { scheduled: "1", ...(email ? { email } : {}) },
          replace: true,
        });
      }
      return true;
    };

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      const nextUserId = session?.user?.id ?? null;
      if (event === "INITIAL_SESSION") {
        if (enforceNotDeleted(session)) return;
        activeUserIdRef.current = nextUserId;
        return;
      }
      if (event === "SIGNED_IN") {
        if (enforceNotDeleted(session)) return;
        // Supabase re-emits SIGNED_IN on tab refocus/token recovery/initial hydration for the same user;
        // only invalidate when transitioning from signed-out (or switching to a different user).
        const prevUserId = activeUserIdRef.current;
        activeUserIdRef.current = nextUserId;
        if (prevUserId === nextUserId || (prevUserId === undefined && nextUserId !== null)) {
          return;
        }
        void router.invalidate();
        void queryClient.invalidateQueries();
        return;
      }
      if (event === "SIGNED_OUT") {
        activeUserIdRef.current = null;
        void router.invalidate();
        queryClient.clear();
        return;
      }
      if (event === "USER_UPDATED") {
        if (enforceNotDeleted(session)) return;
        activeUserIdRef.current = nextUserId;
        void router.invalidate();
        void queryClient.invalidateQueries();
      }
    });
    return () => {
      mounted = false;
      data.subscription.unsubscribe();
    };
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
      <Toaster position="top-center" />
    </QueryClientProvider>
  );
}

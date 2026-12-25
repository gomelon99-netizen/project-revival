import {
  createFileRoute,
  Outlet,
  redirect,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";

import { AppShell } from "@/components/app-shell";
import { OnboardingProvider } from "@/components/onboarding/onboarding-host";
import { Skeleton } from "@/components/ui/skeleton";
import { WhatsAppProvider } from "@/hooks/use-whatsapp";
import { supabase } from "@/integrations/supabase/client";
import { checkMyDeletionStatus } from "@/lib/account.functions";
import { sanitizeRedirectTarget, saveLastWorkspace } from "@/lib/workspace-route";

const AUTH_RECHECK_TTL_MS = 60_000;
const verifiedAuthCache: {
  current: {
    accessToken: string;
    user: { id: string; email: string };
    checkedAt: number;
  } | null;
} = { current: null };

function DashboardLoadingShell() {
  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-background md:flex-row">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-border bg-sidebar px-4 md:hidden">
        <Skeleton className="h-5 w-20" />
        <Skeleton className="size-8 rounded-full" />
      </div>
      <aside className="hidden w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-3 py-5 md:flex">
        <Skeleton className="mx-2 h-6 w-24" />
        <div className="mt-6 space-y-2 border-b border-sidebar-border pb-4 px-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-24" />
        </div>
        <div className="mt-4 space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-full rounded-full" />
          ))}
        </div>
      </aside>
      <main className="flex min-h-0 min-w-0 flex-1 flex-col p-3 sm:p-4">
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-[17rem_minmax(0,1fr)] lg:grid-cols-[20rem_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-card p-4">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-9 w-full rounded-lg" />
            <div className="space-y-3 pt-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="size-10 shrink-0 rounded-full" />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-28" />
                    <Skeleton className="h-3 w-full" />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="hidden min-w-0 flex-col rounded-2xl border border-border bg-chat p-4 md:flex">
            <div className="flex items-center gap-3 border-b border-border pb-3">
              <Skeleton className="size-10 rounded-full" />
              <div className="space-y-1.5">
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-3 w-20" />
              </div>
            </div>
            <div className="flex-1 space-y-3 py-5">
              <Skeleton className="h-10 w-52 rounded-2xl" />
              <Skeleton className="ml-auto h-10 w-60 rounded-2xl" />
              <Skeleton className="h-12 w-64 rounded-2xl" />
            </div>
            <Skeleton className="h-11 w-full rounded-full" />
          </div>
        </div>
      </main>
    </div>
  );
}

// Everything under this layout needs a signed-in user. It renders in the browser only,
// because the session lives in browser storage the server cannot read.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  pendingMs: 0,
  pendingComponent: DashboardLoadingShell,
  beforeLoad: async ({ location }) => {
    const { data: sessionData } = await supabase.auth.getSession();
    const session = sessionData.session;
    const now = Date.now();

    if (!session?.user) {
      verifiedAuthCache.current = null;
      const target = sanitizeRedirectTarget(location.pathname);
      throw redirect({
        to: "/auth",
        search: target !== "/inbox" ? { redirect: target } : {},
      });
    }

    const sessionMetaStatus = session.user.app_metadata?.["deletion_status"];
    if (sessionMetaStatus === "pending" || sessionMetaStatus === "restoration_requested") {
      verifiedAuthCache.current = null;
      await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
      throw redirect({
        to: "/auth",
        search: {
          scheduled: "1",
          ...(session.user.email ? { email: session.user.email } : {}),
        },
      });
    }

    if (
      verifiedAuthCache.current &&
      verifiedAuthCache.current.accessToken === session.access_token &&
      now - verifiedAuthCache.current.checkedAt < AUTH_RECHECK_TTL_MS
    ) {
      return { user: verifiedAuthCache.current.user };
    }

    const sessionExpired =
      typeof session.expires_at === "number" && session.expires_at * 1000 <= now;
    if (sessionExpired) {
      verifiedAuthCache.current = null;
      const { data, error } = await supabase.auth.getUser();
      if (!data.user && error) {
        await supabase.auth.signOut({ scope: "local" });
        const target = sanitizeRedirectTarget(location.pathname);
        throw redirect({
          to: "/auth",
          search: target !== "/inbox" ? { redirect: target } : {},
        });
      }
      const user = data.user ?? session.user;
      const resolved = { id: user.id, email: user.email ?? "" };
      verifiedAuthCache.current = {
        accessToken: session.access_token,
        user: resolved,
        checkedAt: now,
      };
      return { user: resolved };
    }

    // Return immediately from the active local session so clicking Dashboard opens the
    // workspace right away; AuthenticatedLayout verifies the token with Supabase Auth in the background.
    return {
      user: {
        id: session.user.id,
        email: session.user.email ?? "",
      },
    };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const checkDeletionFn = useServerFn(checkMyDeletionStatus);
  // Read resolvedLocation so the shell only swaps once the destination route actually commits,
  // preventing the previous route (e.g. Conversations) from flashing without its sidebar.
  const pathname = useRouterState({
    select: (state) => state.resolvedLocation?.pathname ?? state.location.pathname,
  });

  useEffect(() => {
    saveLastWorkspace(pathname);
  }, [pathname]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      const session = sessionData.session;
      const now = Date.now();
      if (
        session?.access_token &&
        verifiedAuthCache.current &&
        verifiedAuthCache.current.accessToken === session.access_token &&
        now - verifiedAuthCache.current.checkedAt < AUTH_RECHECK_TTL_MS
      ) {
        return;
      }

      const { data, error } = await supabase.auth.getUser();
      if (cancelled) return;
      if (data.user) {
        const userMetaStatus = data.user.app_metadata?.["deletion_status"];
        const serverDeletion = await checkDeletionFn().catch(() => null);
        if (cancelled) return;
        if (
          userMetaStatus === "pending" ||
          userMetaStatus === "restoration_requested" ||
          serverDeletion?.scheduledForDeletion
        ) {
          verifiedAuthCache.current = null;
          await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
          if (!cancelled) {
            void navigate({
              to: "/auth",
              search: {
                scheduled: "1",
                ...(data.user.email ? { email: data.user.email } : {}),
              },
              replace: true,
            });
          }
          return;
        }
        if (session?.access_token && data.user.id === session.user.id) {
          verifiedAuthCache.current = {
            accessToken: session.access_token,
            user: { id: data.user.id, email: data.user.email ?? "" },
            checkedAt: Date.now(),
          };
        }
        return;
      }

      const status =
        error && "status" in error && typeof error.status === "number" ? error.status : undefined;
      const isRetryable =
        error?.name === "AuthRetryableFetchError" ||
        status === 0 ||
        (status !== undefined && status >= 500);
      if (isRetryable) return;

      verifiedAuthCache.current = null;
      await supabase.auth.signOut({ scope: "local" });
      if (!cancelled) {
        const target = sanitizeRedirectTarget(pathname);
        void navigate({
          to: "/auth",
          search: target !== "/inbox" ? { redirect: target } : {},
          replace: true,
        });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [checkDeletionFn, navigate, pathname]);

  const isStandaloneDashboard =
    pathname === "/agent" ||
    pathname.startsWith("/agent/") ||
    pathname === "/commerce" ||
    pathname.startsWith("/commerce/") ||
    pathname === "/developers" ||
    pathname.startsWith("/developers/") ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/sys-ops-console-9m2p7x" ||
    pathname.startsWith("/sys-ops-console-9m2p7x/");

  return (
    <WhatsAppProvider>
      <OnboardingProvider userId={user.id}>
        {isStandaloneDashboard ? (
          <Outlet />
        ) : (
          <AppShell email={user.email}>
            <Outlet />
          </AppShell>
        )}
      </OnboardingProvider>
    </WhatsAppProvider>
  );
}

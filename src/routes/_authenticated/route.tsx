import { createFileRoute, Outlet, redirect, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";

import { AppShell } from "@/components/app-shell";
import { OnboardingProvider } from "@/components/onboarding/onboarding-host";
import { WhatsAppProvider } from "@/hooks/use-whatsapp";
import { supabase } from "@/integrations/supabase/client";
import { sanitizeRedirectTarget, saveLastWorkspace } from "@/lib/workspace-route";

// Everything under this layout needs a signed-in user. It renders in the browser only,
// because the session lives in browser storage the server cannot read.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    let user = data.user;
    if (!user && error) {
      const status =
        "status" in error && typeof error.status === "number" ? error.status : undefined;
      const isRetryable =
        error.name === "AuthRetryableFetchError" ||
        status === 0 ||
        (status !== undefined && status >= 500);
      if (isRetryable) {
        const { data: sessionData } = await supabase.auth.getSession();
        user = sessionData.session?.user ?? null;
      }
    }
    if (!user) {
      const target = sanitizeRedirectTarget(location.pathname);
      throw redirect({
        to: "/auth",
        search: target !== "/inbox" ? { redirect: target } : {},
      });
    }
    return { user: { id: user.id, email: user.email ?? "" } };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const { user } = Route.useRouteContext();
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });

  useEffect(() => {
    saveLastWorkspace(pathname);
  }, [pathname]);

  const isStandaloneDashboard =
    pathname === "/commerce" ||
    pathname.startsWith("/commerce/") ||
    pathname === "/developers" ||
    pathname.startsWith("/developers/");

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

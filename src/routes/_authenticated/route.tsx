import { createFileRoute, Outlet, redirect, useRouterState } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { WhatsAppProvider } from "@/hooks/use-whatsapp";
import { supabase } from "@/integrations/supabase/client";

// Everything under this layout needs a signed-in user. It renders in the browser only,
// because the session lives in browser storage the server cannot read.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    return { user: { id: data.user.id, email: data.user.email ?? "" } };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const { user } = Route.useRouteContext();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const isCommerceDashboard = pathname === "/commerce" || pathname.startsWith("/commerce/");

  return (
    <WhatsAppProvider>
      {isCommerceDashboard ? (
        <Outlet />
      ) : (
        <AppShell email={user.email}>
          <Outlet />
        </AppShell>
      )}
    </WhatsAppProvider>
  );
}

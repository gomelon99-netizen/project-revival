import { createFileRoute, redirect } from "@tanstack/react-router";

// The standalone /business page has been merged into the unified Business dashboard (/commerce?menu=profile).
export const Route = createFileRoute("/_authenticated/business")({
  beforeLoad: () => {
    throw redirect({ to: "/commerce", search: { menu: "profile" }, replace: true });
  },
  component: () => null,
});

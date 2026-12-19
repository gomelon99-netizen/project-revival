import { createFileRoute } from "@tanstack/react-router";

import { LegalPage } from "@/components/marketing/legal-page";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { termsDoc } from "@/content/legal";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of service — relay" },
      {
        name: "description",
        content:
          "The terms for using relay: linking your WhatsApp, acceptable use, AI-generated replies, your responsibility for what is sent, fees, liability and disputes.",
      },
      { property: "og:title", content: "Terms of service — relay" },
      {
        property: "og:description",
        content:
          "The terms for using relay: linking your WhatsApp, acceptable use, AI-generated replies and your responsibility for what is sent.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Terms,
});

function Terms() {
  return (
    <div className="site-violet flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1">
        <LegalPage doc={termsDoc} other={{ href: "/privacy", label: "Read the privacy policy" }} />
      </main>
      <SiteFooter />
    </div>
  );
}

import { createFileRoute } from "@tanstack/react-router";

import { LegalPage } from "@/components/marketing/legal-page";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { privacyDoc } from "@/content/legal";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy policy — relay" },
      {
        name: "description",
        content:
          "What relay collects, how WhatsApp messages and media are stored, how the AI agent uses your conversations, who we share data with, how long we keep it and your rights.",
      },
      { property: "og:title", content: "Privacy policy — relay" },
      {
        property: "og:description",
        content:
          "What relay collects, how WhatsApp messages and media are stored, how the AI agent uses your conversations, and your rights.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Privacy,
});

function Privacy() {
  return (
    <div className="site-violet flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1">
        <LegalPage doc={privacyDoc} other={{ href: "/terms", label: "Read the terms" }} />
      </main>
      <SiteFooter />
    </div>
  );
}
